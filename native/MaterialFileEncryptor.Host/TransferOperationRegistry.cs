using System.Text.Json;

namespace MaterialFileEncryptor.Host;

// The control reader never waits for this queue. It carries paths and bounded
// request metadata, not file bodies, and one consumer performs crypto work.
// Pause stops an operation at a safe point and keeps the work that remains, so
// Resume queues it again. Cancel stops it and forgets the remaining work.
internal sealed class TransferOperationRegistry
{
    private sealed class Operation(string id)
    {
        public readonly string Id = id;
        public CancellationTokenSource Cancellation = new();
        public Func<string[],CancellationToken,Action<long,long,int,int>,Action<string>,Task>? Run;
        public string[] Remaining = [];
        public bool PauseRequested;
        // Work finished by earlier runs of a resumed operation.
        public long BaseBytes;
        public int BaseFiles;
        public long CommittedBytes;
        public int RunFiles;
        public string State = "queued";
        public string Kind = "import";
        public string Phase = "queued";
        public long Bytes, TotalBytes;
        public int CompletedFiles, TotalFiles;
        public string? Error;
        public string? ErrorCode;
        public string? ErrorPhase;
        public string? StorageStage;
    }
    private readonly object gate = new();
    private readonly Dictionary<string, Operation> entries = new();
    private readonly Queue<string> order = new();
    private readonly SemaphoreSlim worker = new(1, 1);
    private int outstanding;
    public int Outstanding { get { lock (gate) return outstanding; } }
    public object Start(string[] paths, Func<string[], CancellationToken, Action<long, long, int, int>, Task> run,string kind="import") => StartWithPhases(paths,kind,(selected,cancellation,progress,phase)=>run(selected,cancellation,progress));
    public object StartWithPhases(string[] paths,string kind,Func<string[],CancellationToken,Action<long,long,int,int>,Action<string>,Task> run)
    {
        Operation item;
        lock (gate)
        {
            if (outstanding >= 64) throw new InvalidOperationException("The transfer queue is full. Wait for an operation to finish.");
            while (entries.Count >= 128 && order.Count > 0)
            {
                string? old = order.FirstOrDefault(id => entries[id].State is not ("queued" or "running" or "cancelling" or "pausing" or "paused"));
                if (old is null) throw new InvalidOperationException("The transfer history is full.");
                int count = order.Count;
                for (int index = 0; index < count; ++index) { string retained = order.Dequeue(); if (retained != old) order.Enqueue(retained); }
                entries[old].Cancellation.Dispose(); entries.Remove(old);
            }
            item = new Operation(Guid.NewGuid().ToString("N")) { TotalFiles = paths.Length, Kind=kind, Run=run, Remaining=paths };
            entries.Add(item.Id, item); order.Enqueue(item.Id); ++outstanding;
        }
        Launch(item, paths);
        return new { operationId = item.Id };
    }
    private void Launch(Operation item,string[] paths)
    {
        var run=item.Run!;
        Task turn = worker.WaitAsync(item.Cancellation.Token);
        _ = Task.Run(async () =>
        {
            bool entered = false;
            try
            {
                await turn; entered = true;
                lock (gate) {item.State = "running";item.Phase=item.Kind=="packing"?"packing":"staging";}
                await run(paths, item.Cancellation.Token, (bytes, total, complete, count) =>
                {
                    lock (gate)
                    {
                        // A finished file is reported with the bytes committed so far.
                        if (complete > item.RunFiles) { item.RunFiles = complete; item.CommittedBytes = bytes; }
                        item.Bytes = item.BaseBytes + bytes; item.TotalBytes = item.BaseBytes + total;
                        item.CompletedFiles = item.BaseFiles + complete; item.TotalFiles = item.BaseFiles + count;
                    }
                },phase=>{lock(gate)item.Phase=phase;});
                // Commit wins the cancellation race. A late request never relabels
                // already installed output as discarded.
                lock (gate) {item.State = "completed";item.Phase="completed";item.Remaining=[];}
            }
            catch (OperationCanceledException) when (item.Cancellation.IsCancellationRequested)
            {
                lock (gate)
                {
                    if (item.PauseRequested)
                    {
                        // Files already installed stay installed. Packing keeps its
                        // own durable queue, so it repeats the same request.
                        if (item.Kind == "import") item.Remaining = paths.Skip(item.RunFiles).ToArray();
                        item.BaseFiles += item.RunFiles; item.BaseBytes += item.CommittedBytes;
                        item.Bytes = item.BaseBytes; item.State = "paused"; item.Phase = "paused";
                    }
                    else { item.State = "cancelled"; item.Remaining = []; }
                }
            }
            catch (Exception error)
            { lock (gate) { item.State = "failed"; item.Remaining = []; item.ErrorCode = ClassifyFailure(error); item.ErrorPhase = TransferPhaseException.GetSafePhase(error); item.StorageStage = GetStorageStage(error); item.Error = "Transfer could not finish. Completed files remain available; retry the remaining files."; } }
            finally { if (entered) worker.Release(); lock (gate) --outstanding; }
        });
    }
    public object Cancel(string id)
    {
        lock (gate)
        {
            if (!entries.TryGetValue(id, out var item)) throw new ArgumentException("Unknown operation.");
            // A paused operation has nothing running, so cancelling it settles at once.
            if (item.State == "paused") { item.State = "cancelled"; item.Phase = "cancelled"; item.Remaining = []; return new { operationId = id, accepted = true, state = item.State }; }
            bool accepted = item.State is "queued" or "running" or "cancelling" or "pausing";
            if (accepted) { item.PauseRequested = false; item.State = "cancelling"; item.Cancellation.Cancel(); }
            return new { operationId = id, accepted, state = item.State };
        }
    }
    // Stops the operation at its next safe point and keeps the remaining work.
    // A file being written when the pause lands is discarded and written again
    // from its start on resume; files already installed are never touched.
    public object Pause(string id)
    {
        lock (gate)
        {
            if (!entries.TryGetValue(id, out var item)) throw new ArgumentException("Unknown operation.");
            bool accepted = item.State is "queued" or "running";
            if (accepted) { item.PauseRequested = true; item.State = "pausing"; item.Cancellation.Cancel(); }
            return new { operationId = id, accepted, state = item.State };
        }
    }
    public object Resume(string id)
    {
        string[] remaining;
        Operation item;
        lock (gate)
        {
            if (!entries.TryGetValue(id, out item!)) throw new ArgumentException("Unknown operation.");
            if (item.State != "paused" || item.Run is null) return new { operationId = id, accepted = false, state = item.State };
            if (outstanding >= 64) throw new InvalidOperationException("The transfer queue is full. Wait for an operation to finish.");
            remaining = item.Remaining;
            item.Cancellation.Dispose(); item.Cancellation = new CancellationTokenSource();
            item.PauseRequested = false; item.RunFiles = 0; item.CommittedBytes = 0;
            item.State = "queued"; item.Phase = "queued"; item.Error = null; item.ErrorCode = null; item.ErrorPhase = null; item.StorageStage = null;
            ++outstanding;
        }
        Launch(item, remaining);
        return new { operationId = id, accepted = true, state = "queued" };
    }
    // Requests cancellation of every unfinished operation. Completed work keeps
    // its result; the caller waits on Outstanding for the operations to settle.
    public int CancelAll()
    {
        int requested = 0;
        lock (gate)
        {
            foreach (var item in entries.Values)
            {
                if (item.State == "paused") { item.State = "cancelled"; item.Phase = "cancelled"; item.Remaining = []; continue; }
                if (item.State is not ("queued" or "running" or "cancelling" or "pausing")) continue;
                item.PauseRequested = false; item.State = "cancelling"; item.Cancellation.Cancel(); ++requested;
            }
        }
        return requested;
    }
    public object Snapshot()
    {
        lock (gate) return order.Select(id => entries[id]).Select(item => new
        { operationId = item.Id, kind=item.Kind,phase=item.Phase, state = item.State, bytesCompleted = item.Bytes, totalBytes = item.TotalBytes,
          completedFiles = item.CompletedFiles, totalFiles = item.TotalFiles, error = item.Error, errorCode = item.ErrorCode, errorPhase = item.ErrorPhase, storageStage = item.StorageStage }).ToArray();
    }
    internal static string? GetStorageStage(Exception error)
    {
        for(Exception? current=error;current is not null;current=current.InnerException)
            if(current is MaterialFileEncryptor.Core.StorageOperationException storage)return storage.StorageStage;
        return null;
    }
    internal static string ClassifyFailure(Exception error) => error.GetBaseException() switch
    {
        FileNotFoundException => "SOURCE_FILE_MISSING",
        DirectoryNotFoundException => "DIRECTORY_MISSING",
        UnauthorizedAccessException => "ACCESS_DENIED",
        System.Security.Cryptography.CryptographicException => "AUTHENTICATION_FAILED",
        IOException io when (io.HResult & 0xffff) is 0x70 or 0x27 => "STORAGE_FULL",
        IOException => "STORAGE_IO_FAILED",
        ObjectDisposedException => "RESOURCE_CLOSED",
        InvalidOperationException => "INVALID_OPERATION",
        ArgumentException => "INVALID_REQUEST",
        OverflowException => "NUMERIC_OVERFLOW",
        _ => "TRANSFER_FAILED"
    };
}
