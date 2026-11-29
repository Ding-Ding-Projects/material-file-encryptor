using MaterialFileEncryptor.Core;

namespace MaterialFileEncryptor.Host;

internal sealed partial class VaultController
{
    // RecordHistory uses the same semaphore. No history subprocess may run under the filesystem callback lock.
    private object RepairInheritedHistory()
    {
        if (!historyOperations.Wait(0)) throw new InvalidOperationException("Wait for drive history to finish and retry.");
        try
        {
            GitVaultHistory history;
            string vaultId;
            lock (gate)
            {
                if (vault is null || historyStore is null || transportMode != "folder" || host is not null ||
                    unmountBusy || operations.Outstanding != 0 || activePreparedOperations != 0 || Volatile.Read(ref syncFlight) != 0)
                    throw new InvalidOperationException("Unlock the folder drive, unmount it, and wait for active work to finish.");
                history = historyStore;
                vaultId = vault.VaultId;
                ++activePreparedOperations;
            }
            try
            {
                string? recorded = history.ReadRecordedVaultIdAsync().GetAwaiter().GetResult();
                lock (gate)
                {
                    if (host is not null || !ReferenceEquals(history, historyStore) || operations.Outstanding != 0 || activePreparedOperations != 1 ||
                        Volatile.Read(ref syncFlight) != 0)
                        throw new InvalidOperationException("The drive changed while checking history. Retry when it is idle.");
                    if (recorded is null || recorded == vaultId) return new { repaired = false };
                    string archived = SetAsideOrphanedHistory(history.HistoryRoot)
                        ?? throw new IOException("The old history could not be moved. It is still in its original location.");
                    // The next normal history pass initializes this same location for the current drive.
                    historyPending = true;
                    nextSyncAttempt = DateTimeOffset.UtcNow;
                    return new { repaired = true, archive = Path.GetFileName(archived) };
                }
            }
            finally { lock (gate) --activePreparedOperations; }
        }
        finally { historyOperations.Release(); }
    }
}
