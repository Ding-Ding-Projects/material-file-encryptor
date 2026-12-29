using System.Collections.Concurrent;

namespace MaterialFileEncryptor.Core;

public sealed partial class VaultEngine
{
    // Count newly published and small read-through duplicates in this session. Older cache content, transport
    // downloads and offline pins are outside the automatic release policy.
    internal long PublishedCacheAllowance { get; set; } = 512L * 1024 * 1024;
    private long retainedPublishedBytes;
    private readonly ConcurrentDictionary<string, (long Length, int Encoding)> publishedCopies = new();
    private long cacheProtectionRevision;
    // Bound deferred metadata independently of transfer length. Overflow keeps the
    // local copy for explicit eviction instead of growing the queue indefinitely.
    private const int MaxDeferredCopies = 16384;
    private readonly Dictionary<string, (long Length, int Encoding)> deferredCopies = new();

    /// <summary>Keep the materialized cache when a history consumer indexes the cache folder.</summary>
    public bool RetainHistoryCache { get; set; }

    private bool IsLocalFolderStorage =>
        !RetainHistoryCache && IsEncryptedFileAvailable is null &&
        !File.Exists(Path.Combine(source, SplitPlacement.FileName));

    private void VerifyPublishedPart(string target, string id, int encoding, CancellationToken token)
    {
        VerifyPart(target, id, encoding, token);
        if (IsLocalFolderStorage) publishedCopies[id] = (new FileInfo(target).Length, encoding);
    }

    // Publication owns publicationWorker. Only records whose journal acknowledgement
    // succeeded can outlive the current publication pass.
    private void RememberPublishedCopies(string[] referenced)
    {
        foreach (var id in referenced)
        {
            if (!publishedCopies.TryRemove(id, out var copy)) continue;
            if (deferredCopies.Count < MaxDeferredCopies || deferredCopies.ContainsKey(id))
                deferredCopies[id] = copy;
        }
    }

    private void TrimPublishedCache(CancellationToken token)
    {
        if (deferredCopies.Count == 0 || !IsLocalFolderStorage) return;
        long initialRevision, initialProtection;
        HashSet<string> protectedParts;
        lock (gate)
        {
            if (disposed || pending.Count != 0 || journalMutations.Count != 0 || pendingVersions.Count != 0 || !sourceAvailable) return;
            var batchBytes = deferredCopies.Values.Sum(copy => copy.Length);
            if (batchBytes <= PublishedCacheAllowance - retainedPublishedBytes)
            {
                retainedPublishedBytes += batchBytes;
                deferredCopies.Clear();
                return;
            }

            initialRevision = revision;
            initialProtection = cacheProtectionRevision;
            protectedParts = ProtectedCacheParts();
        }

        foreach (var (id, copy) in deferredCopies)
        {
            if (token.IsCancellationRequested) return;
            if (protectedParts.Contains(id)) continue;
            // Avoid another full read when a writer or new lease has already
            // invalidated the protection snapshot since the previous candidate.
            lock (gate)
            {
                if (disposed || pending.Count != 0 || revision != initialRevision ||
                    cacheProtectionRevision != initialProtection || pendingVersions.Count != 0) return;
                if (copy.Length <= PublishedCacheAllowance - retainedPublishedBytes)
                {
                    retainedPublishedBytes += copy.Length;
                    deferredCopies.Remove(id);
                    continue;
                }
            }
            try
            {
                var target = ObjectPath(source, "parts", id);
                var local = ObjectPath(cache, "parts", id);
                // Windows FileShare.Read prevents writes and replacement until the
                // deletion finishes. Authentication must not hold the namespace lock.
                using var sourceCopy = File.OpenRead(target);
                if (sourceCopy.Length != copy.Length || new FileInfo(local).Length != copy.Length)
                {
                    deferredCopies.Remove(id);
                    continue;
                }
                VerifyPart(target, id, copy.Encoding, token);
                lock (gate)
                {
                    if (disposed || pending.Count != 0 || !sourceAvailable || !IsLocalFolderStorage ||
                        revision != initialRevision || cacheProtectionRevision != initialProtection ||
                        pendingVersions.Count != 0) return;
                    if (encryptedSnapshotParts.Values.Any(parts => parts.Contains(id)) || IsUnsealed(id)) continue;
                    File.Delete(local);
                    deferredCopies.Remove(id);
                }
            }
            catch (Exception error) when (error is IOException or UnauthorizedAccessException or
                ArgumentException or InvalidDataException or System.Security.Cryptography.CryptographicException)
            {
                // A damaged, disappeared or busy copy must retain its local counterpart.
                deferredCopies.Remove(id);
            }
        }
    }

    // Called under gate by both manual and automatic eviction.
    private HashSet<string> ProtectedCacheParts(HashSet<string>? selectedPaths = null)
    {
        var protectedParts = new HashSet<string>(StringComparer.Ordinal);
        void Protect(Entry entry) => protectedParts.UnionWith(AllRecords(entry).Select(record => record.Part));

        foreach (var (path, entry) in entries)
        {
            if (selectedPaths?.Contains(path) == false || IsPinned(path, entry) || open.ContainsKey(entry.Id) ||
                !baseline.TryGetValue(path, out var clean) || clean.Version != entry.Version)
                Protect(entry);
        }

        foreach (var entry in orphans.Values) Protect(entry);
        foreach (var entry in readSnapshots.Values) Protect(entry);
        foreach (var version in pendingVersions) Protect(version.Value);
        protectedParts.UnionWith(publicationParts);
        foreach (var snapshot in encryptedSnapshotParts.Values) protectedParts.UnionWith(snapshot);
        foreach (var id in pending)
            protectedParts.UnionWith(Parts(ReadMetadata<Commit>(ObjectPath(cache, "commits", id), "commit", id)));
        return protectedParts;
    }
}
