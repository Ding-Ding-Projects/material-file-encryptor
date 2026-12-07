using System.Security.Cryptography;
using System.Text.Json;
using MaterialFileEncryptor.Host;

internal static class Program
{
    private static readonly object outputGate = new();
    private static void Send(object value)
    {
        lock (outputGate) { Console.Out.WriteLine(JsonSerializer.Serialize(value)); Console.Out.Flush(); }
    }
    private static string SafeError(Exception error) => error switch
    {
        MaterialFileEncryptor.Core.SplitLocationUnavailableException => error.Message,
        MaterialFileEncryptor.Core.VaultCredentialException => "Unlock failed. Check your password or key file.",
        CryptographicException => "Some encrypted data could not be verified. It may be damaged or incomplete.",
        FileNotFoundException or DirectoryNotFoundException => "The selected file or encrypted vault could not be found.",
        UnauthorizedAccessException => "Access was denied. Check folder and file permissions.",
        InvalidDataException => "The encrypted vault or saved unlock data is invalid or damaged.",
        IOException => "The encrypted storage operation failed. Check folder availability and free space, then retry.",
        ArgumentException or JsonException or OverflowException => "Invalid request. Check the selected folders, credential type, drive letter, and part size.",
        InvalidOperationException => error.Message,
        PlatformNotSupportedException => "This operation requires Windows.",
        _ => "The encrypted filesystem operation failed. Retry after checking storage availability."
    };
    public static async Task<int> Main(string[] args)
    {
        if (args.Contains("--self-test", StringComparer.Ordinal)) return await WindowsSelfTest.RunAsync();
        int exitCode = 0;
        var sessions = new VaultSessionBroker();
        var servers = new ServerLeaseBroker();
        if (args.Contains("--driver-check", StringComparer.Ordinal))
        {
            var driver = JsonSerializer.SerializeToElement(sessions.MainStatus()).GetProperty("driver");
            Send(new { driver });
            sessions.Dispose();
            return driver.GetProperty("available").GetBoolean() ? 0 : 1;
        }
        using var cancellation = new CancellationTokenSource();
        PartHydrationBridge.Send = Send;
        // This root is supplied only by the desktop-owned private pipe launcher.
        // Runtime admission stays closed until the native lifetime checks pass.
        OllamaRuntimeBroker? managedRuntime = null;
        int managedRootIndex = Array.IndexOf(args, "--managed-data-root");
        if (managedRootIndex >= 0 && managedRootIndex + 1 < args.Length)
            managedRuntime = new OllamaRuntimeBroker(args[managedRootIndex + 1], startupAdmitted: true);
        var previousSummaries = new Dictionary<string, object>();
        // The first summary is recorded here so the timer does not send the same one again a second later.
        foreach (var (sessionId, summary) in sessions.Summaries()) { previousSummaries[sessionId] = summary; Send(new { @event = "status", sessionId, status = summary }); }
        Task background = Task.Run(async () =>
        {
            using var timer = new PeriodicTimer(TimeSpan.FromSeconds(1));
            try
            {
                while (await timer.WaitForNextTickAsync(cancellation.Token))
                {
                    sessions.Tick();
                    foreach (var (sessionId, summary) in sessions.Summaries())
                    {
                        if (!previousSummaries.TryGetValue(sessionId, out var previous) || !ReferenceEquals(summary, previous))
                        { previousSummaries[sessionId] = summary; Send(new { @event = "status", sessionId, status = summary }); }
                    }
                    var alive = sessions.Summaries().Select(item => item.SessionId).ToHashSet();
                    foreach (string removed in previousSummaries.Keys.Where(id => !alive.Contains(id)).ToArray()) previousSummaries.Remove(removed);
                }
            }
            catch (OperationCanceledException) { }
        });
        var requests = new List<Task>();
        try
        {
            string? line;
            while ((line = await Console.In.ReadLineAsync()) is not null)
            {
                JsonElement? id = null;
                try
                {
                    if (line.Length > 1048576) throw new ArgumentException("Request exceeds limit.");
                    using var request = JsonDocument.Parse(line, new JsonDocumentOptions { MaxDepth = 32 });
                    if (request.RootElement.TryGetProperty("id", out var suppliedId))
                    {
                        if (suppliedId.ValueKind != JsonValueKind.Number && (suppliedId.ValueKind != JsonValueKind.String || suppliedId.GetString()!.Length > 64)) throw new ArgumentException();
                        id = suppliedId.Clone();
                    }
                    string method = request.RootElement.GetProperty("method").GetString() ?? throw new ArgumentException();
                    JsonElement parameters = request.RootElement.TryGetProperty("params", out var supplied) ? supplied : default;
                    JsonElement? responseId = id;
                    // Clone before disposing the parsed request. Dispatch registers
                    // admission immediately but never blocks the stdin reader.
                    JsonElement ownedParameters = parameters.ValueKind == JsonValueKind.Undefined ? default : parameters.Clone();
                    Task<object?> pending = method == "hydratePartResult"
                        ? Task.FromResult<object?>(PartHydrationBridge.Complete(ownedParameters))
                        : method.StartsWith("server.", StringComparison.Ordinal)
                        ? servers.DispatchAsync(method.Substring(7), ownedParameters)
                        : method.StartsWith("managedOllama.", StringComparison.Ordinal)
                            ? DispatchManagedAsync(managedRuntime, method, ownedParameters)
                            : sessions.DispatchAsync(method, ownedParameters);
                    requests.RemoveAll(task => task.IsCompleted);
                    requests.Add(pending.ContinueWith(task =>
                    {
                        if (task.IsCompletedSuccessfully) Send(new { id = responseId, result = task.Result });
                        else Send(new { id = responseId, error = SafeError(task.Exception?.GetBaseException() ?? new InvalidOperationException("Request cancelled.")) });
                    }, TaskScheduler.Default));
                }
                catch (Exception error) { Send(new { id, error = SafeError(error) }); }
            }
        }
        finally
        {
            // Seal admission before draining requests. Keep exact native ownership
            // retained until the complete job has settled, including descendants.
            if (managedRuntime is not null)
                while (!await managedRuntime.CloseAllAsync())
                { Console.Error.WriteLine("Waiting for the owned runtime process tree before shutdown."); await Task.Delay(1000); }
            await Task.WhenAll(requests);
            // EOF requests graceful server shutdown. A timeout retains this native
            // process and its leases rather than orphaning an unprotected child.
            while (true)
            {
                try { await servers.CloseAsync(); break; }
                catch { Console.Error.WriteLine("Owned server shutdown is unverified; native supervision remains retained."); await Task.Delay(1000); }
            }
            cancellation.Cancel(); await background;
            // EOF is an orderly parent shutdown. Preserve a busy mount until its
            // application handles close; successful writes are already journaled.
            // The desktop application is gone, so nothing can unlock or lock this
            // drive again. After a grace period for programs to close their files,
            // cancel remaining work, release the leftover descriptors and dismount;
            // every acknowledged write is already in the durable journal.
            var shutdownClock = System.Diagnostics.Stopwatch.StartNew();
            while (true)
            {
                try { sessions.Dispose(); break; }
                catch (InvalidOperationException)
                {
                    if (shutdownClock.Elapsed > TimeSpan.FromSeconds(30))
                    {
                        Console.Error.WriteLine("Encrypted drive handles stayed open after the application exited; forcing the lock.");
                        await sessions.ForceLockAllAsync();
                    }
                    else Console.Error.WriteLine("Waiting for encrypted drive handles to close before shutdown.");
                    await Task.Delay(1000);
                }
                catch { Console.Error.WriteLine("Encrypted shutdown could not complete; the local encrypted journal is retained."); exitCode = 1; break; }
            }
        }
        return exitCode;
    }
    private static async Task<object?> DispatchManagedAsync(OllamaRuntimeBroker? broker, string method, JsonElement parameters)
    {
        if (broker is null) throw new InvalidOperationException("The managed runtime ownership service is unavailable.");
        return await broker.DispatchAsync(method, parameters);
    }
}
