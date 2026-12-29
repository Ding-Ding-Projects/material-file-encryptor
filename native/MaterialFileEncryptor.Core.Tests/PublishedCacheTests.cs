using MaterialFileEncryptor.Core;

internal static class PublishedCacheTests
{
    private static void Check(bool value, string message)
    {
        if (!value) throw new Exception(message);
    }

    private static void WithVault(Action<VaultEngine, VaultOptions> test)
    {
        var root = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        var options = new VaultOptions
        {
            StorageRoot = Path.Combine(root, "source"),
            CacheRoot = Path.Combine(root, "cache"),
            PartSizeBytes = 65536
        };
        try
        {
            using var credentials = VaultCredentials.Password("cache test credential");
            using var vault = VaultEngine.Create(options, credentials);
            vault.PublishedCacheAllowance = 0;
            test(vault, options);
        }
        finally { Directory.Delete(root, true); }
    }

    private static string[] Parts(string root) => Directory.GetFiles(Path.Combine(root, "parts"), "*.mfe");

    internal static void DirectReadsAndPins() => WithVault((vault, options) =>
    {
        var data = new byte[330000];
        new Random(42).NextBytes(data);
        vault.CreateFile("file");
        vault.WriteRange("file", 0, data);
        vault.FlushAsync().GetAwaiter().GetResult();
        Check(Parts(options.StorageRoot).Length > 4 && Parts(options.CacheRoot).Length == 0, "Published duplicates survived.");
        var read = new byte[data.Length];
        Check(vault.ReadRange("file", 0, read) == data.Length && read.SequenceEqual(data), "Direct read differed.");
        Check(Parts(options.CacheRoot).Length == 0, "Direct read copied the source.");
        vault.SetPinnedAsync("file", true).GetAwaiter().GetResult();
        Directory.Move(options.StorageRoot, options.StorageRoot + "-offline");
        Check(vault.ReadRange("file", 0, read) == data.Length && read.SequenceEqual(data), "Pin lacked offline data.");
    });

    internal static void HistoryCopies() => WithVault((vault, options) =>
    {
        vault.RetainHistoryCache = true;
        vault.CreateFile("file");
        vault.WriteRange("file", 0, "history"u8);
        vault.FlushAsync().GetAwaiter().GetResult();
        Check(Parts(options.CacheRoot).Length == 1, "History lost its cached source.");
        vault.EvictCache(long.MaxValue);
        var bytes = new byte[7];
        Check(vault.ReadRange("file", 0, bytes) == 7 && bytes.SequenceEqual("history"u8.ToArray()), "History read differed.");
        Check(Parts(options.CacheRoot).Length == 1, "History read did not materialize the part.");
    });

    internal static void ProtectedCopies() => WithVault((vault, options) =>
    {
        vault.CreateFile("file");
        vault.WriteRange("file", 0, "protected"u8);
        using var snapshot = vault.AcquireReadSnapshot("file");
        vault.CreateFile("open");
        vault.WriteRange("open", 0, "open"u8);
        using var lease = vault.AcquireOpen("open");
        vault.CreateFile("pin");
        vault.WriteRange("pin", 0, "pin"u8);
        vault.SetPinnedAsync("pin", true).GetAwaiter().GetResult();
        vault.CreateFile("free");
        vault.WriteRange("free", 0, "free"u8);
        vault.FlushAsync().GetAwaiter().GetResult();
        Check(Parts(options.CacheRoot).Length == 3, "A protected copy was released or an eligible copy remained.");
    });

    internal static void DeferredRelease() => WithVault((vault, options) =>
    {
        vault.CreateFile("first");
        vault.WriteRange("first", 0, "first"u8);
        using var snapshot = vault.AcquireReadSnapshot("first");
        vault.PublicationTestPoint = phase =>
        {
            if (phase != "acknowledged") return;
            vault.PublicationTestPoint = null;
            vault.CreateFile("later");
            vault.WriteRange("later", 0, "later"u8);
            vault.FlushLocalOnly();
        };
        vault.FlushAsync().GetAwaiter().GetResult();
        Check(Parts(options.CacheRoot).Length == 2, "Concurrent write lost its cache.");
        vault.FlushAsync().GetAwaiter().GetResult();
        Check(vault.Status.PendingCommits == 0 && Parts(options.CacheRoot).Length == 1, "Snapshot or settled copy was mishandled.");
        snapshot.Dispose();
        vault.FlushAsync().GetAwaiter().GetResult();
        Check(Parts(options.CacheRoot).Length == 0, "An empty publication did not release the deferred copy.");
        var result = new byte[5];
        foreach (var path in new[] { "first", "later" })
            Check(vault.ReadRange(path, 0, result) == 5 && System.Text.Encoding.UTF8.GetString(result) == path, "Direct read differed.");
    });

    internal static void ReauthenticateBeforeRelease() => WithVault((vault, options) =>
    {
        vault.CreateFile("file");
        vault.WriteRange("file", 0, "authenticated"u8);
        vault.PublicationTestPoint = phase =>
        {
            if (phase != "acknowledged") return;
            var path = Parts(options.StorageRoot).Single();
            var written = File.GetLastWriteTimeUtc(path);
            var bytes = File.ReadAllBytes(path);
            bytes[^1] ^= 1;
            File.WriteAllBytes(path, bytes);
            File.SetLastWriteTimeUtc(path, written);
        };
        vault.FlushAsync().GetAwaiter().GetResult();
        Check(vault.Status.PendingCommits == 0 && Parts(options.CacheRoot).Length == 1, "Damaged storage displaced a valid copy.");
        File.Copy(Parts(options.CacheRoot).Single(), Parts(options.StorageRoot).Single(), true);
        vault.FlushAsync().GetAwaiter().GetResult();
        Check(Parts(options.CacheRoot).Length == 1, "An invalid candidate was retried.");
        var result = new byte[13];
        Check(vault.ReadRange("file", 0, result) == result.Length && result.SequenceEqual("authenticated"u8.ToArray()), "Cached bytes were lost.");
    });

    internal static void InterruptedPublication() => WithVault((vault, options) =>
    {
        vault.CreateFile("file");
        vault.WriteRange("file", 0, "queued"u8);
        vault.PublicationTestPoint = phase =>
        {
            if (phase == "before-metadata") throw new IOException("Simulated interruption");
        };
        vault.FlushAsync().GetAwaiter().GetResult();
        Check(vault.Status.PendingCommits > 0 && Parts(options.CacheRoot).Length == 1, "Lost pending data.");
        vault.PublicationTestPoint = phase =>
        {
            if (phase == "acknowledged") File.Delete(Parts(options.StorageRoot).Single());
        };
        vault.FlushAsync().GetAwaiter().GetResult();
        Check(vault.Status.PendingCommits == 0 && Parts(options.CacheRoot).Length == 1, "Lost the remaining copy.");
    });
}
