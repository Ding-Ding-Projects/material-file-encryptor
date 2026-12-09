using System.Text.RegularExpressions;

namespace MaterialFileEncryptor.Core;

public sealed partial class VaultEngine
{
    public IReadOnlyList<string> GetEncryptedActivitySnapshotPaths()
    {
        lock (gate)
        {
            Check();
            return ReadAllActivityObjects().Select(item => "activity/" + item.Id + ".mfe").ToArray();
        }
    }

    private VaultActivity[] ReadAllActivityObjects()
    {
        var items = new Dictionary<string, VaultActivity>(StringComparer.Ordinal);
        foreach (var root in new[] { cache, source })
        {
            var folder = Path.Combine(root, "activity"); VaultCrypto.ValidatePhysicalPath(folder);
            if (!Directory.Exists(folder)) continue;
            foreach (var file in Directory.EnumerateFiles(folder, "*.mfe"))
            {
                var id = ValidateId(Path.GetFileNameWithoutExtension(file));
                var item = ReadActivity(file, id);
                if (items.TryGetValue(id, out var previous) && previous != item) throw new InvalidDataException("Conflicting activity object.");
                items[id] = item;
            }
        }
        return items.Values.OrderBy(item => item.Id, StringComparer.Ordinal).ToArray();
    }

    private void CopyActivityTo(VaultEngine target)
    {
        // The caller already owns both newly created engine state and this engine's lock.
        // Deserialize before writing, then re-encrypt under the destination vault domain.
        var items = ReadAllActivityObjects();
        if (items.Length == 0) return;
        foreach (var root in new[] { target.cache, target.source })
        {
            var folder = Path.Combine(root, "activity"); VaultCrypto.ValidatePhysicalPath(folder); Directory.CreateDirectory(folder);
            foreach (var item in items) target.WriteMetadata(target.ObjectPath(root, "activity", item.Id), item, "activity", item.Id);
        }
        foreach (var root in new[] { target.cache, target.source })
        foreach (var item in items)
            if (target.ReadActivity(target.ObjectPath(root, "activity", item.Id), item.Id) != item) throw new InvalidDataException("Upgraded activity verification failed.");
    }

    public VaultVersionPreview PreviewVersion(string versionId)
    {
        lock (gate)
        {
            Check(); ValidateId(versionId);
            var version = AllVersions().SingleOrDefault(v => v.Id == versionId) ?? throw new FileNotFoundException("Version not found.");
            if (version.Value.Directory || version.Value.Length > 262144) throw new IOException("Preview supports text files up to 256 KiB. Export this version instead.");
            var bytes = new byte[(int)version.Value.Length];
            try
            {
                Read(version.Value, 0, bytes);
                var text = new System.Text.UTF8Encoding(false, true).GetString(bytes);
                if (text.Any(c => char.IsControl(c) && c is not ('\r' or '\n' or '\t'))) throw new IOException("Binary content cannot be previewed. Export this version instead.");
                return new(versionId, text, version.Value.Length);
            }
            finally { System.Security.Cryptography.CryptographicOperations.ZeroMemory(bytes); }
        }
    }

    public void LabelVersion(string versionId, string label)
    {
        lock (gate)
        {
            Check(); ValidateId(versionId);
            if (label.Length > 120 || label.Any(char.IsControl)) throw new ArgumentException("Labels must contain at most 120 printable characters.");
            var version = AllVersions().SingleOrDefault(v => v.Id == versionId) ?? throw new FileNotFoundException("Version not found.");
            RecordActivity(version.Value.Id, "label", version.Path, versionId, label);
        }
    }

    public IReadOnlyDictionary<string, string> ListVersionLabels(string entryId)
    {
        lock (gate)
        {
            var labels = new Dictionary<string, string>(StringComparer.Ordinal);
            string? cursor = null;
            do
            {
                var page = ListActivity(new(EntryId: entryId, Action: "label", Cursor: cursor, Limit: 500));
                foreach (var item in page.Items) if (item.VersionId != null) labels.TryAdd(item.VersionId, item.Detail ?? "");
                cursor = page.NextCursor;
            } while (cursor != null);
            return labels;
        }
    }

    private static readonly HashSet<string> ActivityActions = ["import", "edit", "rename", "restore", "cancel", "sync", "delete", "create", "export", "label"];
    public VaultActivity RecordActivity(string entryId, string action, string? path = null, string? versionId = null, string? detail = null)
    {
        lock (gate)
        {
            Check(); ValidateId(entryId);
            if (!ActivityActions.Contains(action)) throw new ArgumentException("Unsupported activity action.", nameof(action));
            if (versionId != null) ValidateId(versionId);
            if (path != null)
            {
                if (Path.IsPathRooted(path) || path.StartsWith('/') || path.StartsWith('\\')) throw new ArgumentException("Activity paths must be vault-relative.", nameof(path));
                path = VaultPath.Normalize(path);
            }
            if (detail?.Length > 512 || detail?.Any(char.IsControl) == true) throw new ArgumentException("Invalid activity detail.", nameof(detail));
            var item = new VaultActivity(Guid.NewGuid().ToString("N"), entryId, action, DateTimeOffset.UtcNow, path, versionId, detail);
            // A drive without file history stores nothing but the labels a person writes.
            if (fileHistoryOff && action != "label") return item;
            var folder = Path.Combine(cache, "activity"); VaultCrypto.ValidatePhysicalPath(folder); Directory.CreateDirectory(folder);
            WriteMetadata(ObjectPath(cache, "activity", item.Id), item, "activity", item.Id);
            HistoryChanged?.Invoke();
            return item;
        }
    }

    // Activity objects never change once written. A pair that was authenticated and found equal in both folders
    // is remembered with each file's size and write time, so a later sync reads only what is new or has changed
    // on disk. Without this every sync read and decrypted the whole activity history twice.
    private readonly Dictionary<string,(long,long,long,long)> mirroredActivity=new(StringComparer.Ordinal);
    private readonly object activityMirror=new();
    /// <summary>Merge immutable authenticated activity objects without trusting a filename as evidence.</summary>
    public void SynchronizeActivity()
    {
        using var lifetime=AcquireStorageOperation();
        lock (gate)
        {
            Check();
            if (!Directory.Exists(source)) return;
            foreach (var root in new[] { cache, source })
            {
                var folder = Path.Combine(root, "activity"); VaultCrypto.ValidatePhysicalPath(folder); Directory.CreateDirectory(folder);
            }
        }
        // File reads and durable writes happen outside the namespace lock, so an open drive stays responsive.
        lock (activityMirror)
        {
            Dictionary<string,(long Length,long Written)> Listing(string root) => new DirectoryInfo(Path.Combine(root, "activity")).EnumerateFiles("*.mfe")
                .ToDictionary(file => Path.GetFileNameWithoutExtension(file.Name), file => (file.Length, file.LastWriteTimeUtc.Ticks), StringComparer.Ordinal);
            var local = Listing(cache); var remote = Listing(source);
            var work = new List<(string From, string To, string Id)>();
            foreach (var (from, to, present, other) in new[] { (source, cache, remote, local), (cache, source, local, remote) })
            foreach (var id in present.Keys)
            {
                bool both = local.TryGetValue(id, out var a) & remote.TryGetValue(id, out var b);
                if (both && mirroredActivity.TryGetValue(id, out var stamp) && stamp == (a.Length, a.Written, b.Length, b.Written)) continue;
                work.Add((from, to, id));
            }
            if (work.Count == 0) return;
            try
            {
                Parallel.ForEach(work, new ParallelOptions { MaxDegreeOfParallelism = 8 }, item =>
                {
                    var id = ValidateId(item.Id);
                    var file = ObjectPath(item.From, "activity", id);
                    var authenticated = ReadAuthenticatedActivity(file, id);
                    var destination = ObjectPath(item.To, "activity", id);
                    if (File.Exists(destination))
                    {
                        if (ReadActivity(destination, id) != authenticated.Item) throw new InvalidDataException("Conflicting activity object.");
                    }
                    else PublishActivityCiphertext(destination, authenticated.Item, authenticated.Ciphertext);
                });
            }
            catch (AggregateException error) { System.Runtime.ExceptionServices.ExceptionDispatchInfo.Capture(error.InnerExceptions[0]).Throw(); }
            foreach (var id in work.Select(item => item.Id).Distinct(StringComparer.Ordinal))
            {
                var a = new FileInfo(ObjectPath(cache, "activity", id)); var b = new FileInfo(ObjectPath(source, "activity", id));
                if (a.Exists && b.Exists) mirroredActivity[id] = (a.Length, a.LastWriteTimeUtc.Ticks, b.Length, b.LastWriteTimeUtc.Ticks);
            }
        }
    }

    private VaultActivity ReadActivity(string file, string id) => ReadAuthenticatedActivity(file, id).Item;

    private (VaultActivity Item, byte[] Ciphertext) ReadAuthenticatedActivity(string file, string id)
    {
        // Authenticate the captured bytes once. Callers publish this exact buffer,
        // never reopen the path after checking a potentially replaced file.
        var ciphertext = VaultCrypto.ReadBounded(file, VaultCrypto.MaxMetadata + VaultCrypto.Overhead);
        var plain = VaultCrypto.Unseal(ciphertext, key, Domain("activity", id), VaultCrypto.MaxMetadata);
        try
        {
            var item = VaultCrypto.Deserialize<VaultActivity>(plain);
            if (item.Id != id || !ActivityActions.Contains(item.Action) || item.Detail?.Length > 512 || item.Detail?.Any(char.IsControl) == true) throw new InvalidDataException("Invalid activity object.");
            ValidateId(item.EntryId); if (item.VersionId != null) ValidateId(item.VersionId);
            if (item.Path != null && item.Path != VaultPath.Normalize(item.Path)) throw new InvalidDataException("Invalid activity path.");
            return (item, ciphertext);
        }
        finally { System.Security.Cryptography.CryptographicOperations.ZeroMemory(plain); }
    }

    private void PublishActivityCiphertext(string destination, VaultActivity item, byte[] ciphertext)
    {
        VaultCrypto.ValidatePhysicalPath(destination);
        Directory.CreateDirectory(Path.GetDirectoryName(destination)!);
        VaultCrypto.ValidatePhysicalPath(destination);
        string temporary = destination + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            using (var output = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None, 4096, FileOptions.WriteThrough))
            { output.Write(ciphertext); output.Flush(true); }
            VaultCrypto.ValidatePhysicalPath(destination);
            // The destination may appear after the caller's existence check.
            // Atomic no-replace publication never overwrites that object's bytes.
            try { File.Move(temporary, destination); }
            catch (IOException) when (File.Exists(destination))
            {
                if (ReadActivity(destination, item.Id) != item) throw new InvalidDataException("Conflicting activity object.");
            }
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }

    public VaultActivityPage ListActivity(VaultActivityQuery? query = null)
    {
        lock (gate)
        {
            Check(); query ??= new();
            if (query.Limit is < 1 or > 500) throw new ArgumentOutOfRangeException(nameof(query.Limit));
            if (query.EntryId != null) ValidateId(query.EntryId);
            if (query.Action != null && !ActivityActions.Contains(query.Action)) throw new ArgumentException("Unsupported activity action.");
            if (query.FromUtc > query.ToUtc) throw new ArgumentException("Invalid date range.");
            Regex? regex = query.Pattern == null ? null : new(query.Pattern, RegexOptions.IgnoreCase | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(100));
            var folder = Path.Combine(cache, "activity"); VaultCrypto.ValidatePhysicalPath(folder);
            var all = Directory.Exists(folder) ? Directory.EnumerateFiles(folder, "*.mfe").Select(file => ReadActivity(file, ValidateId(Path.GetFileNameWithoutExtension(file)))).OrderByDescending(x => x.TimestampUtc).ThenByDescending(x => x.Id, StringComparer.Ordinal).ToArray() : [];
            IEnumerable<VaultActivity> rows = all;
            if (query.Cursor != null)
            {
                var index = Array.FindIndex(all, x => x.Id == query.Cursor);
                if (index < 0) throw new ArgumentException("Activity cursor has expired or is invalid.");
                rows = all.Skip(index + 1);
            }
            var selected = rows.Where(x => (query.EntryId == null || x.EntryId == query.EntryId) && (query.Action == null || x.Action == query.Action) && (query.FromUtc == null || x.TimestampUtc >= query.FromUtc) && (query.ToUtc == null || x.TimestampUtc <= query.ToUtc) && (regex == null || regex.IsMatch((x.Path ?? "") + " " + (x.Detail ?? "") + " " + x.Action))).Take(query.Limit + 1).ToArray();
            return new(selected.Take(query.Limit).ToArray(), selected.Length > query.Limit ? selected[query.Limit - 1].Id : null);
        }
    }
}
