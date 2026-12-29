using MaterialFileEncryptor.Core;

internal static class DuplicateCacheTests
{
    private static void Check(bool condition, string message)
    {
        if (!condition) throw new Exception(message);
    }

    private static void WithReopenedVault(Action<VaultEngine> test)
    {
        string root = Path.Combine(Path.GetTempPath(), "mfe-duplicates-" + Guid.NewGuid().ToString("N"));
        var options = new VaultOptions
        {
            StorageRoot = Path.Combine(root, "source"),
            CacheRoot = Path.Combine(root, "cache"),
            PartSizeBytes = 1024 * 1024
        };
        try
        {
            using var credentials = VaultCredentials.Password("duplicate cache fixture");
            using (var writer = VaultEngine.Create(options, credentials))
            {
                writer.CreateFile("data");
                writer.WriteRange("data", 0, "historical"u8);
                writer.SaveVersionAsync("data").GetAwaiter().GetResult();
                writer.WriteRange("data", 0, "current!!!"u8);
                writer.FlushAsync().GetAwaiter().GetResult();
            }
            using var reader = VaultEngine.Open(options, credentials);
            test(reader);
        }
        finally { Directory.Delete(root, true); }
    }

    private static string[] Parts(string root) => Directory.GetFiles(Path.Combine(root, "parts"), "*.mfe");
    private static VaultUnfinishedCopies Preview(VaultEngine engine) => engine.PreviewDuplicateCacheAsync().GetAwaiter().GetResult();
    private static VaultClearedCopies Clear(VaultEngine engine, string token) => engine.ClearDuplicateCacheAsync(token).GetAwaiter().GetResult();

    private static void Refused(VaultEngine engine, string token)
    {
        try { Clear(engine, token); }
        catch (InvalidOperationException) { return; }
        throw new Exception("A stale or unrelated token was accepted.");
    }

    internal static void ReviewAndRelease() => WithReopenedVault(vault =>
    {
        var original = Parts(vault.CacheRoot);
        var expectedBytes = original.Sum(path => new FileInfo(path).Length);
        var older = Preview(vault);
        var review = Preview(vault);
        Check(review.Files == 2 && review.Bytes == expectedBytes, "Current and historical duplicates were not identified.");
        Refused(vault, older.Token);
        Refused(vault, vault.PreviewUnfinishedCopiesAsync().GetAwaiter().GetResult().Token);
        Check(original.All(File.Exists), "A preview or wrong token removed data.");
        var released = Clear(vault, review.Token);
        Check(released.Files == 2 && released.Bytes == expectedBytes && released.Kept == 0, "Wrong release totals.");
        Refused(vault, review.Token);
        Check(Parts(vault.CacheRoot).Length == 0 && Parts(vault.StorageRoot).Length == 2, "Storage copies changed.");
        var result = new byte[10];
        Check(vault.ReadRange("data", 0, result) == result.Length && result.SequenceEqual("current!!!"u8.ToArray()), "Current bytes changed.");
        var version = vault.ListVersions().First();
        vault.RestoreVersionAsync(version.Id).GetAwaiter().GetResult();
        Check(vault.ReadRange("data", 0, result) == result.Length && result.SequenceEqual("historical"u8.ToArray()), "History was lost.");
    });

    internal static void RecheckContents() => WithReopenedVault(vault =>
    {
        var review = Preview(vault);
        var local = Parts(vault.CacheRoot);
        var source = Path.Combine(vault.StorageRoot, "parts", Path.GetFileName(local[0]));
        var bytes = File.ReadAllBytes(source);
        bytes[^1] ^= 1;
        File.WriteAllBytes(source, bytes);
        using (var suffix = File.Open(local[1], FileMode.Append)) suffix.WriteByte(1);
        var result = Clear(vault, review.Token);
        Check(result.Files == 0 && result.Kept == 2 && local.All(File.Exists), "A damaged or longer copy was released.");
        File.WriteAllBytes(local[0], bytes);
        Check(Preview(vault).Files == 0, "Matching corrupt bytes were accepted.");
    });

    internal static void Protection() => WithReopenedVault(vault =>
    {
        var review = Preview(vault);
        vault.ClearCopiesTestPoint = () =>
        {
            vault.ClearCopiesTestPoint = null;
            vault.SetPinnedAsync("data", true).GetAwaiter().GetResult();
        };
        Check(Clear(vault, review.Token).Files == 0, "A pin acquired during verification was ignored.");
        Check(Preview(vault).Files == 1, "A pinned copy was selected.");
        vault.SetPinnedAsync("data", false).GetAwaiter().GetResult();
        using (vault.AcquireOpen("data")) Check(Preview(vault).Files == 1, "An open copy was selected.");
        using (vault.AcquireReadSnapshot("data")) Check(Preview(vault).Files == 1, "A snapshot copy was selected.");
        vault.RetainHistoryCache = true;
        Check(Preview(vault).Files == 0, "History cache was selected.");
        vault.RetainHistoryCache = false;
        vault.IsEncryptedFileAvailable = _ => true;
        Check(Preview(vault).Files == 0, "Transport cache was selected.");
        vault.IsEncryptedFileAvailable = null;
        var placement = Path.Combine(vault.StorageRoot, "placement.json");
        File.WriteAllText(placement, "{}");
        Check(Preview(vault).Files == 0, "Split cache was selected.");
        File.Delete(placement);
        review = Preview(vault);
        vault.WriteRange("data", 0, "changed!!!"u8);
        Refused(vault, review.Token);
        Check(Preview(vault).Files == 0, "Dirty drive was selected.");
    });
}
