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

    // Publication owns publicationWorker. Only this batch's acknowledged copies
    // qualify. Deferred, protected and failed candidates are never queued indefinitely.
    private void TrimPublishedCache(CancellationToken token)
    {
        if (publishedCopies.IsEmpty || !IsLocalFolderStorage) return;
        long initialRevision, initialProtection;
        HashSet<string> protectedParts;
        lock (gate)
        {
            if (disposed || pending.Count != 0 || !sourceAvailable) return;
            var batchBytes = publishedCopies.Values.Sum(copy => copy.Length);
            if (batchBytes <= PublishedCacheAllowance - retainedPublishedBytes)
            {
                retainedPublishedBytes += batchBytes;
                return;
            }

            initialRevision = revision;
            initialProtection = cacheProtectionRevision;
            protectedParts = ProtectedCacheParts();
        }

        foreach (var (id, copy) in publishedCopies)
        {
            if (token.IsCancellationRequested) return;
            if (protectedParts.Contains(id)) continue;
            try
            {
                var target = ObjectPath(source, "parts", id);
                var local = ObjectPath(cache, "parts", id);
                // Windows FileShare.Read prevents writes and replacement until the
                // deletion finishes. Authentication must not hold the namespace lock.
                using var sourceCopy = File.OpenRead(target);
                if (sourceCopy.Length != copy.Length || new FileInfo(local).Length != copy.Length) continue;
                VerifyPart(target, id, copy.Encoding, token);
                lock (gate)
                {
                    if (disposed || pending.Count != 0 || !sourceAvailable || !IsLocalFolderStorage ||
                        revision != initialRevision || cacheProtectionRevision != initialProtection ||
                        pendingVersions.Count != 0) return;
                    if (encryptedSnapshotParts.Values.Any(parts => parts.Contains(id)) || IsUnsealed(id)) continue;
                    if (copy.Length <= PublishedCacheAllowance - retainedPublishedBytes)
                        retainedPublishedBytes += copy.Length;
                    else
                        File.Delete(local);
                }
            }
            catch (Exception error) when (error is IOException or UnauthorizedAccessException or
                ArgumentException or InvalidDataException or System.Security.Cryptography.CryptographicException)
            {
                // A damaged, disappeared or busy copy must retain its local counterpart.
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
