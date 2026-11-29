using MaterialFileEncryptor.Host;
using MaterialFileEncryptor.Core;
using System.Reflection;
using System.Text.Json;

/// <summary>
/// A new drive created in a folder that once held a deleted drive must not inherit that drive's history:
/// the history folder is keyed by the storage path, and the old history made every synchronization fail
/// with an immutable ciphertext collision. The old history is renamed aside, never deleted.
/// </summary>
internal static class OrphanedHistoryRegression
{
    internal static void Run()
    {
        var root = Path.Combine(Path.GetTempPath(), "mfe-orphaned-history-" + Guid.NewGuid().ToString("N"));
        var history = Path.Combine(root, "History", "abc123");
        try
        {
            TestExplicitRepair(root);
            Assert(VaultController.SetAsideOrphanedHistory(history) is null, "A missing history folder is left alone");
            Directory.CreateDirectory(Path.Combine(history, "objects"));
            File.WriteAllText(Path.Combine(history, "objects", "kept.txt"), "old drive history");
            var aside = VaultController.SetAsideOrphanedHistory(history);
            Assert(aside is not null && !Directory.Exists(history), "The old history no longer sits where the new drive's history goes");
            Assert(File.ReadAllText(Path.Combine(aside!, "objects", "kept.txt")) == "old drive history", "The old history is kept, renamed aside");
            Assert(Path.GetDirectoryName(aside) == Path.GetDirectoryName(history) && Path.GetFileName(aside)!.StartsWith("abc123.orphaned-", StringComparison.Ordinal), "It stays next to the original with a clear name");
        }
        finally { try { Directory.Delete(root, true); } catch { } }
    }
    private static void TestExplicitRepair(string root)
    {
        var options = new VaultOptions { StorageRoot = Path.Combine(root, "source"), CacheRoot = Path.Combine(root, "cache") };
        using var credential = VaultCredentials.Password("synthetic fixture");
        using var controller = new VaultController();
        var engine = VaultEngine.Create(options, credential);
        var history = new GitVaultHistory(options.CacheRoot, Path.Combine(root, "local-history"));
        void Set(string field, object value) => typeof(VaultController).GetField(field, BindingFlags.NonPublic | BindingFlags.Instance)!.SetValue(controller, value);
        Set("vault", engine);
        Set("historyStore", history);
        Set("historySourceRoot", options.CacheRoot);
        JsonElement Repair() => JsonSerializer.SerializeToElement(controller.Execute("repairInheritedHistory", JsonSerializer.SerializeToElement(new {})));
        Assert(!Repair().GetProperty("repaired").GetBoolean(), "A missing history remains missing");
        var oldSource = Path.Combine(root, "previous-source");
        Directory.CreateDirectory(oldSource);
        var oldHistory = new GitVaultHistory(oldSource, history.HistoryRoot);
        var oldJson = JsonSerializer.Serialize(new { VaultId = new string('b', 32) });
        File.WriteAllText(Path.Combine(oldSource, "vault.json"), oldJson);
        string revision = oldHistory.RecordSnapshotAsync(["vault.json"]).GetAwaiter().GetResult()!;
        Set("activePreparedOperations", 1);
        try { Repair(); throw new Exception("Busy repair was accepted"); } catch (InvalidOperationException) { }
        Set("activePreparedOperations", 0);
        var repaired = Repair();
        Assert(repaired.GetProperty("repaired").GetBoolean(), "Foreign history was repaired");
        var archive = new GitVaultHistory(oldSource, Path.Combine(root, repaired.GetProperty("archive").GetString()!));
        var kept = archive.ReadEncryptedFileAsync(revision, "vault.json").GetAwaiter().GetResult();
        Assert(System.Text.Encoding.UTF8.GetString(kept) == oldJson, "The original revision and bytes remain readable");
        history.RecordSnapshotAsync(["vault.json"]).GetAwaiter().GetResult();
        Assert(history.ReadRecordedVaultIdAsync().GetAwaiter().GetResult() == engine.VaultId, "The current drive records its own identity");
        Assert(!Repair().GetProperty("repaired").GetBoolean(), "Retry preserves the new matching history");
    }
    private static void Assert(bool value, string message) { if (!value) throw new Exception(message); }
}
