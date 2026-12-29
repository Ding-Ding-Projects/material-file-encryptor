using System.Collections.Concurrent;

namespace MaterialFileEncryptor.Core;

public sealed partial class VaultEngine
{
    // Count newly published and small read-through duplicates in this session. Older cache content, transport
    // downloads and offline pins are outside the automatic release policy.
    internal long PublishedCacheAllowance { get; set; } = 512L * 1024 * 1024;
    private long retainedPublishedBytes;
    private readonly ConcurrentDictionary<string, (long Length, DateTime Written)> publishedCopies = new();

    /// <summary>Keep the materialized cache when a history consumer indexes the cache folder.</summary>
    public bool RetainHistoryCache { get; set; }

    private bool IsLocalFolderStorage =>
        !RetainHistoryCache && IsEncryptedFileAvailable is null &&
        !File.Exists(Path.Combine(source, SplitPlacement.FileName));

    private void VerifyPublishedPart(string target, string id, int encoding, CancellationToken token)
    {
        if (!IsLocalFolderStorage)
        {
            VerifyPart(target, id, encoding, token);
            return;
        }

        // Hold the replacement stable while authenticating its complete contents.
        using var sourceCopy = File.OpenRead(target);
        VerifyPart(target, id, encoding, token);
        publishedCopies[id] = (sourceCopy.Length, File.GetLastWriteTimeUtc(target));
    }

    // Publication owns publicationWorker. Wait for the durable journal acknowledgement
    // and all dependent commits before considering a copy for automatic release.
    private void TrimPublishedCache(CancellationToken token)
    {
        if (publishedCopies.IsEmpty || !IsLocalFolderStorage) return;
        lock (gate)
        {
            if (disposed || pending.Count != 0 || !sourceAvailable) return;
            var batchBytes = publishedCopies.Values.Sum(copy => copy.Length);
            if (batchBytes <= PublishedCacheAllowance - retainedPublishedBytes)
            {
                retainedPublishedBytes += batchBytes;
                publishedCopies.Clear();
                return;
            }

            var protectedParts = ProtectedCacheParts();
            foreach (var (id, stamp) in publishedCopies)
            {
                if (token.IsCancellationRequested) return;
                publishedCopies.TryRemove(id, out _);
                if (protectedParts.Contains(id) || IsUnsealed(id)) continue;
                if (stamp.Length <= PublishedCacheAllowance - retainedPublishedBytes)
                {
                    retainedPublishedBytes += stamp.Length;
                    continue;
                }

                try
                {
                    var target = ObjectPath(source, "parts", id);
                    var local = ObjectPath(cache, "parts", id);
                    using var sourceCopy = File.OpenRead(target);
                    if (sourceCopy.Length != stamp.Length || File.GetLastWriteTimeUtc(target) != stamp.Written ||
                        new FileInfo(local).Length != stamp.Length) continue;
                    File.Delete(local);
                }
                catch (Exception error) when (error is IOException or UnauthorizedAccessException or ArgumentException)
                {
                    // A disappeared or busy copy must never turn a successful publication into a failure.
                }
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
