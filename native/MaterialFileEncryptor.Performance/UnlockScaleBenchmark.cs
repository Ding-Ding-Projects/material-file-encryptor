using System.Diagnostics;
using MaterialFileEncryptor.Core;

// Reopening a drive with many small files once took minutes: three steps on the unlock path looked up each
// queued or journalled entry by scanning the whole namespace. This check fails when reopening grows that way again.
internal static class UnlockScaleBenchmark
{
    internal static int Run(int files = 50000, int rounds = 50, int journalTail = 20000, double limitSeconds = 15)
    {
        string root = Path.Combine(Path.GetTempPath(), "mfe-unlock-scale-" + Guid.NewGuid().ToString("N"));
        var options = new VaultOptions { StorageRoot = Path.Combine(root, "source"), CacheRoot = Path.Combine(root, "cache"), PartSizeBytes = 8L * 1024 * 1024 };
        var payload = new byte[64];
        try
        {
            using (var credential = VaultCredentials.Password("unlock scale fixture only"))
            using (var engine = VaultEngine.Create(options, credential))
            {
                int perRound = files / rounds;
                for (int round = 0; round < rounds; round++)
                {
                    engine.CreateDirectory($"d{round}");
                    for (int i = 0; i < perRound; i++) { string path = $"d{round}/f{i}.txt"; engine.CreateFile(path); engine.WriteRange(path, 0, payload); }
                    engine.FlushAsync().GetAwaiter().GetResult();
                    engine.SyncAsync().GetAwaiter().GetResult();
                }
                // Unsynchronized edits stay in the local journal and are replayed when the drive is reopened.
                for (int i = 0; i < journalTail; i++) engine.WriteRange($"d0/f{i % perRound}.txt", 0, payload);
                engine.FlushLocalOnly();
            }
            var watch = Stopwatch.StartNew();
            using (var credential = VaultCredentials.Password("unlock scale fixture only"))
            using (VaultEngine.Open(options, credential)) { }
            watch.Stop();
            // First unlock after restoring a snapshot has an empty cache: it must verify and copy every source commit.
            var restoredOptions = new VaultOptions { StorageRoot = options.StorageRoot, CacheRoot = Path.Combine(root, "restored-cache"), PartSizeBytes = options.PartSizeBytes };
            var restoredWatch = Stopwatch.StartNew();
            using (var credential = VaultCredentials.Password("unlock scale fixture only"))
            using (VaultEngine.Open(restoredOptions, credential)) { }
            restoredWatch.Stop();
            bool passed = watch.Elapsed.TotalSeconds <= limitSeconds && restoredWatch.Elapsed.TotalSeconds <= limitSeconds;
            Console.WriteLine($"unlock-scale files={files} journalTail={journalTail} openSeconds={watch.Elapsed.TotalSeconds:F1} restoredOpenSeconds={restoredWatch.Elapsed.TotalSeconds:F1} limitSeconds={limitSeconds} {(passed ? "PASS" : "FAIL")}");
            return passed ? 0 : 1;
        }
        finally { try { Directory.Delete(root, true); } catch (IOException) { } catch (UnauthorizedAccessException) { } }
    }
}
