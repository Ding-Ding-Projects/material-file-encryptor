using System.Security.Cryptography;
namespace MaterialFileEncryptor.Core;

public sealed class VaultOptions
{
    public required string StorageRoot { get; init; }
    public required string CacheRoot { get; init; }
    public long PartSizeBytes { get; init; } = 80 * 1024 * 1024;
    public string? DeviceId { get; init; }
    /// <summary>False creates a drive without automatic saved versions or activity records.</summary>
    public bool FileHistory { get; init; } = true;
}
/// <summary>The password or key file did not open this drive. Damaged encrypted data is a different error.</summary>
public sealed class VaultCredentialException(string message, Exception? inner = null) : CryptographicException(message, inner);
public sealed class VaultCredentials : IDisposable
{
    internal byte[] Bytes { get; }
    internal string Kind { get; }
    private VaultCredentials(byte[] bytes, string kind) { Bytes = bytes; Kind = kind; }
    public static VaultCredentials Password(string password) => string.IsNullOrEmpty(password) ? throw new ArgumentException("Password is required.") : new(System.Text.Encoding.UTF8.GetBytes(password), "password");
    public static VaultCredentials KeyFile(ReadOnlySpan<byte> bytes) => bytes.Length is < 32 or > 1048576 ? throw new ArgumentException("Key files must contain 32 bytes to 1 MiB.") : new(bytes.ToArray(), "keyfile");
    public static byte[] GenerateKeyFile() => RandomNumberGenerator.GetBytes(32);
    public void Dispose() => CryptographicOperations.ZeroMemory(Bytes);
}
public sealed record VaultEntryInfo(string Path, string Name, bool IsDirectory, long Length, DateTimeOffset CreatedUtc, DateTimeOffset ModifiedUtc, bool IsPinned, string VersionId, string EntryId, uint Attributes, long PartSizeBytes = 0, int PartCount = 0)
{
    public DateTimeOffset? AddedUtc { get; init; }
}
public sealed record VaultSyncStatus(int PendingCommits, int PendingIncomingCommits, bool IsSourceAvailable, string? LastError);
internal sealed class Entry
{
    [System.Text.Json.Serialization.JsonIgnore]
    internal string? StoredPath { get; set; }
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string Version { get; set; } = Guid.NewGuid().ToString("N");
    public bool Directory { get; set; }
    public long Length { get; set; }
    public int ChunkSize { get; set; }
    public long PartSize { get; set; }
    public DateTimeOffset Created { get; set; } = DateTimeOffset.UtcNow;
    // Older entries have no reliable addition time. Keep their serialized form intact.
    [System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)]
    public DateTimeOffset? AddedUtc { get; set; }
    public DateTimeOffset Modified { get; set; } = DateTimeOffset.UtcNow;
    public uint Attributes { get; set; }
    public Dictionary<long, RecordRef> Records { get; set; } = [];
    public Dictionary<long, RecordRef> Overlays { get; set; } = [];
    public int OverlaySize { get; set; }
    public long? BaseLength { get; set; }
    [System.Text.Json.Serialization.JsonIgnore]
    internal int CachedPartCount { get; set; } = -1;
    [System.Text.Json.Serialization.JsonIgnore]
    internal string? CachedPartCountVersion { get; set; }
}
internal sealed record RecordRef(string Part, long Offset, int PlainLength, int RecordLength, int Encoding = 0);
internal sealed class Config
{
    public int Format { get; set; } = 3;
    public string VaultId { get; set; } = Guid.NewGuid().ToString("N");
    public string Kind { get; set; } = "";
    public int Iterations { get; set; } = 600000;
    public byte[] Salt { get; set; } = [];
    public byte[] WrappedKey { get; set; } = [];
    public byte[] KeyCheck { get; set; } = [];
}
internal sealed class Change
{
    public string Path { get; set; } = "";
    public string? ExpectedVersion { get; set; }
    public Entry? Value { get; set; }
}
internal sealed class StoredVersion
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string Path { get; set; } = "";
    public Entry Value { get; set; } = new();
    public DateTimeOffset Timestamp { get; set; } = DateTimeOffset.UtcNow;
    public bool Deleted { get; set; }
    public string DeletionBatch { get; set; } = "";
    public Dictionary<string,string> Ancestors { get; set; } = [];
}
public sealed record VaultVersionInfo(string Id, string EntryId, string Path, DateTimeOffset TimestampUtc, long Length, bool IsDirectory, bool Deleted, bool IsAvailable, IReadOnlyList<string>? DescendantIds = null);
internal sealed class Commit
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public List<StoredVersion> Versions { get; set; } = [];
    public List<string> BinHiddenIds { get; set; } = [];
    public string Device { get; set; } = "";
    public List<string> Parents { get; set; } = [];
    public List<Change> Changes { get; set; } = [];
    public Dictionary<string,Entry> Directories { get; set; } = [];
    public List<ConflictResolution> ConflictResolutions { get; set; } = [];
    public List<DeletionResolution> DeletionResolutions { get; set; } = [];
    public List<ConflictRecovery> ConflictRecoveries { get; set; } = [];
}
internal sealed class Journal
{
    public long LogSequence { get; set; }
    public string LogDigest { get; set; } = "";
    public long PartSize { get; set; }
    public Dictionary<string,long> PackingQueue { get; set; } = [];
    public bool PackingPaused { get; set; }
    public bool FileHistoryOff { get; set; }
    public Dictionary<string, DateTimeOffset> VersionDue { get; set; } = [];
    public List<StoredVersion> PendingVersions { get; set; } = [];
    public HashSet<string> HiddenBin { get; set; } = [];
    public Dictionary<string, Entry> Entries { get; set; } = [];
    public Dictionary<string, Entry> Baseline { get; set; } = [];
    // When every path, version and record map is already identical, the journal omits the duplicate baseline.
    public bool BaselineMatchesEntries { get; set; }
    public HashSet<string> Pending { get; set; } = [];
    public HashSet<string> Known { get; set; } = [];
    public HashSet<string> Heads { get; set; } = [];
    public HashSet<string> Pinned { get; set; } = [];
}

public sealed record VaultJournalStatistics(long AppendedBytes, long AppendedFrames, long CheckpointBytes, long Checkpoints, long PendingFrames);
internal sealed class JournalMutation
{
    public string Kind { get; set; } = "";
    public string Id { get; set; } = "";
    public string Path { get; set; } = "";
    public string Destination { get; set; } = "";
    public Entry? Metadata { get; set; }
    public Dictionary<long,RecordRef> Records { get; set; } = [];
    public bool Overlay { get; set; }
    public long? TruncateOverlayAt { get; set; }
    public StoredVersion? Version { get; set; }
    public DateTimeOffset? Due { get; set; }
    public long? PackingCap { get; set; }
}

public sealed record VaultPackingProgress(string Phase,long BytesCompleted,long TotalBytes,int CompletedFiles,int TotalFiles);
public sealed record VaultPackingStatus(long TargetPartSizeBytes,int PendingFiles,int ActiveWriters,bool Running,string? LastError,bool Paused=false);
public sealed record VaultStorageDiagnostics(long TargetPartSizeBytes,int PendingPackingFiles,int ActiveWriters,bool PackingRunning,string? PackingError,int CurrentReferencedParts,long CurrentReferencedBytes,int HistoricalOnlyParts,long HistoricalOnlyBytes,int TemporaryFiles,long TemporaryBytes,bool PackingPaused=false);
