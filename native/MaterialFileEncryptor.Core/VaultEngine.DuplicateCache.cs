using System.Security.Cryptography;

namespace MaterialFileEncryptor.Core;

public sealed partial class VaultEngine
{
    private sealed record DuplicatePreview(string Token, long Revision, Dictionary<string, byte[]> Digests);
    private DuplicatePreview? duplicatePreview;

    /// <summary>Review only authenticated local duplicates. The token covers exact ciphertext, not filenames alone.</summary>
    public Task<VaultUnfinishedCopies> PreviewDuplicateCacheAsync(CancellationToken cancellationToken = default) =>
        WithQuietStorage(() =>
        {
            long revisionAtStart;
            lock (gate)
            {
                Check();
                duplicatePreview = null;
                revisionAtStart = revision;
            }

            var preview = new DuplicatePreview(Guid.NewGuid().ToString("N"), revisionAtStart, new());
            var result = ReviewDuplicates(preview, false, cancellationToken);
            lock (gate)
            {
                Check();
                cancellationToken.ThrowIfCancellationRequested();
                if (revision != revisionAtStart) throw new InvalidOperationException("The drive changed. Preview duplicate copies again.");
                duplicatePreview = preview;
            }
            return new VaultUnfinishedCopies(preview.Token, result.Files, result.Bytes);
        }, cancellationToken);

    /// <summary>Release only reviewed copies which still match an authenticated storage copy.</summary>
    public Task<VaultClearedCopies> ClearDuplicateCacheAsync(string token, CancellationToken cancellationToken = default) =>
        WithQuietStorage(() =>
        {
            DuplicatePreview preview;
            lock (gate)
            {
                Check();
                if (duplicatePreview is not {} current || current.Token != token || current.Revision != revision)
                    throw new InvalidOperationException("Preview duplicate copies again before clearing them.");
                preview = current;
                duplicatePreview = null;
            }
            return ReviewDuplicates(preview, true, cancellationToken);
        }, cancellationToken);

    private bool CanReviewDuplicates() =>
        sourceAvailable && IsLocalFolderStorage && pending.Count == 0 && pendingVersions.Count == 0 &&
        journalMutations.Count == 0 && publicationParts.Count == 0;

    private VaultClearedCopies ReviewDuplicates(DuplicatePreview preview, bool clear, CancellationToken token)
    {
        int files = 0;
        long bytes = 0;
        long protection;
        HashSet<string> protectedParts;
        lock (gate)
        {
            Check();
            if (!CanReviewDuplicates() || revision != preview.Revision)
                return new VaultClearedCopies(0, 0, preview.Digests.Count);
            protection = cacheProtectionRevision;
            protectedParts = ProtectedCacheParts();
        }

        var parts = Path.Combine(cache, "parts");
        VaultCrypto.ValidatePhysicalPath(parts);
        if (CachedVaultId(Path.Combine(source, "vault.json")) != config.VaultId)
            throw new InvalidOperationException("Connect the original storage folder before reviewing duplicates.");

        IEnumerable<string> candidates = clear ? preview.Digests.Keys :
            Directory.EnumerateFiles(parts, "*.mfe").Select(path => PartIdOf(Path.GetFileName(path))).OfType<string>();
        foreach (var id in candidates)
        {
            token.ThrowIfCancellationRequested();
            if (protectedParts.Contains(id)) continue;
            try
            {
                var local = ObjectPath(cache, "parts", id);
                var remote = ObjectPath(source, "parts", id);
                if (!File.Exists(remote) || !File.Exists(local)) continue;
                // On Windows these shares prevent replacement of the storage copy and
                // writes to either file. Only the cache handle permits deletion.
                using var storage = File.OpenRead(remote);
                using var cached = new FileStream(local, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete);
                if (storage.Length != cached.Length) continue;
                VerifyPart(remote, id, cancellationToken: token);
                var digest = MatchCiphertext(storage, cached, token);
                if (digest is null || clear && !digest.SequenceEqual(preview.Digests[id])) continue;
                if (clear) ClearCopiesTestPoint?.Invoke();

                lock (gate)
                {
                    Check();
                    token.ThrowIfCancellationRequested();
                    if (revision != preview.Revision || protection != cacheProtectionRevision || !CanReviewDuplicates()) break;
                    if (encryptedSnapshotParts.Values.Any(snapshot => snapshot.Contains(id)) || IsUnsealed(id)) continue;
                    if (clear)
                    {
                        VaultCrypto.ValidatePhysicalPath(local);
                        File.Delete(local);
                        deferredCopies.Remove(id);
                    }
                    else if (!preview.Digests.TryAdd(id, digest)) continue;
                    files++;
                    bytes += storage.Length;
                }
            }
            catch (Exception error) when (error is IOException or UnauthorizedAccessException or
                InvalidDataException or CryptographicException or ArgumentException)
            {
                // A missing, damaged, busy or unsafe copy is never a deletion candidate.
            }
        }
        return new VaultClearedCopies(files, bytes, clear ? preview.Digests.Count - files : 0);
    }

    private static byte[]? MatchCiphertext(Stream storage, Stream cached, CancellationToken token)
    {
        const int blockSize = 65536;
        using var budget = TransferBufferBudget.Reserve(2L * blockSize, token);
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        var sourceBlock = new byte[blockSize];
        var cacheBlock = new byte[blockSize];
        long remaining = storage.Length;
        while (remaining > 0)
        {
            token.ThrowIfCancellationRequested();
            int count = (int)Math.Min(remaining, blockSize);
            storage.ReadExactly(sourceBlock.AsSpan(0, count));
            cached.ReadExactly(cacheBlock.AsSpan(0, count));
            if (!sourceBlock.AsSpan(0, count).SequenceEqual(cacheBlock.AsSpan(0, count))) return null;
            hash.AppendData(sourceBlock, 0, count);
            remaining -= count;
        }
        return storage.ReadByte() == -1 && cached.ReadByte() == -1 ? hash.GetHashAndReset() : null;
    }
}
