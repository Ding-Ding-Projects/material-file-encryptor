using System.Security.Cryptography;
namespace MaterialFileEncryptor.Core;

/// <summary>A ciphertext-only local cache and immutable, multi-writer folder-backed vault.</summary>
public sealed partial class VaultEngine : IDisposable
{
    private readonly object gate = new();
    private readonly string source, cache, device;
    private readonly Config config;
    private readonly byte[] key;
    private Dictionary<string, Entry> entries = new(StringComparer.OrdinalIgnoreCase);
    private Dictionary<string, Entry> baseline = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, Entry> orphans = [];
    private readonly Dictionary<string, int> open = [];
    private HashSet<string> pending = [], known = [], heads = [], pinned = [];
    private long partSize;
    private bool disposed, sourceAvailable;
    private string? lastError;
    private int incoming;
    public VaultSyncStatus Status { get { lock (gate) return new(pending.Count, incoming, sourceAvailable, lastError); } }
    public long PartSizeBytes { get { lock (gate) return partSize; } }
    public string VaultId => config.VaultId;
    public string CacheRoot => cache;
    public string StorageRoot => source;
    private string Domain(string kind, string id = "") => $"mfe-v1/{config.VaultId}/{kind}/{id}";
    private string ObjectPath(string root, string kind, string id) { var path=Path.Combine(root, kind, ValidateId(id) + ".mfe"); VaultCrypto.ValidatePhysicalPath(path); return path; }
    private static string ValidateId(string id) => id.Length is 32 or 64 && id.All(Uri.IsHexDigit) ? id : throw new InvalidDataException("Invalid object identifier.");
    public static void ValidatePartSize(long bytes) { if (bytes < 1024 || bytes > 90000000) throw new ArgumentOutOfRangeException(nameof(bytes), "Part size must be between 1 KiB and 90,000,000 bytes."); }
    private VaultEngine(VaultOptions options, Config config, byte[] key)
    {
        source = Path.GetFullPath(options.StorageRoot); cache = Path.GetFullPath(options.CacheRoot);
        RejectReparseAncestors(source); RejectReparseAncestors(cache);
        if (IsWithin(source, cache) || IsWithin(cache, source)) throw new ArgumentException("Storage and cache roots must be separate, non-overlapping folders.");
        ValidatePartSize(options.PartSizeBytes); partSize = options.PartSizeBytes;
        this.config = config; this.key = key; device = options.DeviceId ?? Guid.NewGuid().ToString("N");
        var check = VaultCrypto.Unseal(config.KeyCheck,key,Domain("key-check"),64);
        try { if(System.Text.Encoding.UTF8.GetString(check)!=config.VaultId)throw new CryptographicException("Invalid master key."); } finally { CryptographicOperations.ZeroMemory(check); }
        var cachedConfig = Path.Combine(cache, "vault.json");
        // A cache left by a different vault (or one too damaged to identify) is moved aside intact, never deleted;
        // this vault then rebuilds its cache from encrypted storage.
        if (File.Exists(cachedConfig) && CachedVaultId(cachedConfig) != config.VaultId) PreviousCacheMovedTo = MovePreviousVaultCache(cache);
        Directory.CreateDirectory(cache); Directory.CreateDirectory(Path.Combine(cache, "parts")); Directory.CreateDirectory(Path.Combine(cache, "commits"));
        foreach(var root in new[]{source,cache})foreach(var folder in new[]{"parts","commits"})VaultCrypto.ValidatePhysicalPath(Path.Combine(root,folder));
        VaultCrypto.AtomicWrite(cachedConfig, VaultCrypto.Serialize(config));
        var journalPath = Path.Combine(cache,"journal.mfe");
        long checkpointSequence=0;string checkpointDigest="";
        if (File.Exists(journalPath))
        {
            var journal = ReadMetadata<Journal>(journalPath, "journal", "");
            checkpointSequence=journal.LogSequence;checkpointDigest=journal.LogDigest;
            ValidateEntries(journal.Entries); ValidateEntries(journal.Baseline); ValidateStoredPartSize(journal.PartSize);
            AdoptEntries(new(journal.Entries, StringComparer.OrdinalIgnoreCase)); baseline = journal.BaselineMatchesEntries ? CloneEntries(entries) : new(journal.Baseline,StringComparer.OrdinalIgnoreCase);
            pending = journal.Pending; known = journal.Known; heads = journal.Heads; pinned = journal.Pinned; partSize = journal.PartSize; packingQueue=journal.PackingQueue; packingPaused=journal.PackingPaused; fileHistoryOff=journal.FileHistoryOff; foreach(var cap in packingQueue.Values)ValidatePartSize(cap); versionDue=journal.VersionDue; pendingVersions=journal.PendingVersions; hiddenBin=journal.HiddenBin;
        }
        ReplayJournal(checkpointSequence,checkpointDigest);
        RecoverOpenParts();
        // The saved namespace already reflects these commits. Seed the replay guard so a fresh process
        // does not decrypt and replay the whole history again just to reach the same namespace.
        replayedCommits = new HashSet<string>(known, StringComparer.Ordinal);
        sourceAvailable = Directory.Exists(source);
    }
    private static bool IsWithin(string child, string parent) => child.Equals(parent,StringComparison.OrdinalIgnoreCase) || child.StartsWith(parent.TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase);
    private static void RejectReparseAncestors(string path)
    {
        for(var cursor=new DirectoryInfo(path);cursor!=null;cursor=cursor.Parent)
            if(cursor.Exists && (cursor.Attributes&FileAttributes.ReparsePoint)!=0)throw new ArgumentException("Storage and cache roots cannot use symbolic links or junctions.");
    }
    public static VaultEngine Create(VaultOptions options, VaultCredentials credentials)
    {
        var source = Path.GetFullPath(options.StorageRoot);
        if (File.Exists(Path.Combine(source,"vault.json"))) throw new IOException("A vault already exists in this folder.");
        var configuration = new Config { Kind = credentials.Kind, Salt = RandomNumberGenerator.GetBytes(32) };
        var master = RandomNumberGenerator.GetBytes(32); var wrap = VaultCrypto.Derive(credentials,configuration);
        try { configuration.WrappedKey = VaultCrypto.Seal(master,wrap,$"mfe-v1/{configuration.VaultId}/master-wrap/{configuration.Kind}"); }
        finally { CryptographicOperations.ZeroMemory(wrap); }
        configuration.KeyCheck=VaultCrypto.Seal(System.Text.Encoding.UTF8.GetBytes(configuration.VaultId),master,$"mfe-v1/{configuration.VaultId}/key-check/");
        VaultEngine? engine = null;
        try
        {
            var moved = MovePreviousVaultCache(options.CacheRoot);
            engine = new(options,configuration,master);
            engine.PreviousCacheMovedTo = moved ?? engine.PreviousCacheMovedTo;
            engine.fileHistoryOff = !options.FileHistory;
            Directory.CreateDirectory(source); Directory.CreateDirectory(Path.Combine(source,"parts")); Directory.CreateDirectory(Path.Combine(source,"commits"));
            VaultCrypto.AtomicWrite(Path.Combine(source,"vault.json"),VaultCrypto.Serialize(configuration)); engine.sourceAvailable = true; engine.SaveJournal(); return engine;
        }
        catch { engine?.Dispose(); CryptographicOperations.ZeroMemory(master); throw; }
    }
    /// <summary>Where a new vault moved a previous vault's cache aside, or null when the cache folder was clean.</summary>
    public string? PreviousCacheMovedTo { get; private set; }
    /// <summary>
    /// A brand-new vault has a random identity, so a cache folder that already holds a vault configuration or journal
    /// always belongs to some earlier vault. Rather than failing with "invalid or damaged", the whole folder is moved
    /// aside to a sibling named "previous-..." and never deleted, so any unsynchronized work of that earlier vault is
    /// kept. Folders with only unrelated files are left alone, as before.
    /// </summary>
    private static string? CachedVaultId(string path)
    {
        try { return VaultCrypto.Deserialize<Config>(VaultCrypto.ReadBounded(path,65536)).VaultId; }
        catch (Exception error) when (error is InvalidDataException or System.Text.Json.JsonException or IOException) { return null; }
    }
    internal static string? MovePreviousVaultCache(string cacheRoot)
    {
        var cache = Path.GetFullPath(cacheRoot).TrimEnd(Path.DirectorySeparatorChar);
        if (!Directory.Exists(cache)) return null;
        if (!File.Exists(Path.Combine(cache,"vault.json")) && !File.Exists(Path.Combine(cache,"journal.mfe"))) return null;
        RejectReparseAncestors(cache);
        if (Path.GetPathRoot(cache)?.TrimEnd(Path.DirectorySeparatorChar).Equals(cache,StringComparison.OrdinalIgnoreCase) == true)
            throw new InvalidOperationException("The cache folder holds data from another vault and is a drive root, so it cannot be moved aside. Choose an empty cache folder.");
        var target = $"{cache}.previous-{DateTime.UtcNow:yyyyMMdd-HHmmss}-{Guid.NewGuid().ToString("N")[..8]}";
        try { Directory.Move(cache,target); }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        { throw new InvalidOperationException("The cache folder holds data from another vault and could not be moved aside. Close anything using it, or choose an empty cache folder.", error); }
        return target;
    }
    private static Config LoadConfig(VaultOptions options)
    {
        var sourceConfig = Path.Combine(options.StorageRoot,"vault.json"); var cacheConfig = Path.Combine(options.CacheRoot,"vault.json");
        var config = VaultCrypto.Deserialize<Config>(VaultCrypto.ReadBounded(File.Exists(sourceConfig) ? sourceConfig : cacheConfig,65536));
        if (config.Format is not (1 or 2 or 3) || config.WrappedKey.Length != 68) throw new InvalidDataException("Unsupported vault configuration."); ValidateId(config.VaultId); return config;
    }
    public static VaultEngine Open(VaultOptions options, VaultCredentials credentials)
    {
        var configuration = LoadConfig(options); var wrap = VaultCrypto.Derive(credentials,configuration); byte[] master;
        try { master = VaultCrypto.Unseal(configuration.WrappedKey,wrap,$"mfe-v1/{configuration.VaultId}/master-wrap/{configuration.Kind}",32); }
        // Only this step depends on the credential. Anything after it is about the stored data, not the password.
        catch (AuthenticationTagMismatchException error) { throw new VaultCredentialException("The password or key file did not open this drive.", error); }
        finally { CryptographicOperations.ZeroMemory(wrap); }
        try { var engine = new VaultEngine(options,configuration,master); engine.SyncAsync().GetAwaiter().GetResult(); return engine; }
        catch { CryptographicOperations.ZeroMemory(master); throw; }
    }
    public static VaultEngine OpenWithMasterKey(VaultOptions options, ReadOnlySpan<byte> masterKey)
    {
        if (masterKey.Length != 32) throw new ArgumentException("A master key must contain 32 bytes.");
        var engine = new VaultEngine(options,LoadConfig(options),masterKey.ToArray());
        try { engine.SyncAsync().GetAwaiter().GetResult(); return engine; } catch { engine.Dispose(); throw; }
    }
    public byte[] ExportMasterKey() { lock (gate) { Check(); return key.ToArray(); } }
    private void Check() { ObjectDisposedException.ThrowIf(disposed,this); }
    private T ReadMetadata<T>(string path,string kind,string id)
    {
        var plain = VaultCrypto.Unseal(VaultCrypto.ReadBounded(path,VaultCrypto.MaxMetadata + VaultCrypto.Overhead),key,Domain(kind,id),VaultCrypto.MaxMetadata);
        try { return VaultCrypto.Deserialize<T>(plain); } finally { CryptographicOperations.ZeroMemory(plain); }
    }
    private void WriteMetadata<T>(string path,T data,string kind,string id)
    {
        var plain = VaultCrypto.Serialize(data);
        try { if (plain.Length > VaultCrypto.MaxMetadata) throw new IOException("Vault metadata exceeds supported size."); VaultCrypto.AtomicWrite(path,VaultCrypto.Seal(plain,key,Domain(kind,id))); }
        finally { CryptographicOperations.ZeroMemory(plain); }
    }
    private int ChunkBytes(long cap) => (int)Math.Min(65536,cap-VaultCrypto.Overhead);
    private static IEnumerable<RecordRef> AllRecords(Entry e) => e.Records.Values.Concat(e.Overlays.Values);
    private long revision;
    public long Revision { get { lock(gate) return revision; } }
    private static Entry Clone(Entry entry) => new() { Id=entry.Id,Version=entry.Version,Directory=entry.Directory,Length=entry.Length,ChunkSize=entry.ChunkSize,PartSize=entry.PartSize,Created=entry.Created,AddedUtc=entry.AddedUtc,Modified=entry.Modified,Attributes=entry.Attributes,Records=new(entry.Records),Overlays=new(entry.Overlays),OverlaySize=entry.OverlaySize,BaseLength=entry.BaseLength };
    private static Dictionary<string,Entry> CloneEntries(Dictionary<string,Entry> source) => source.ToDictionary(p=>p.Key,p=>Clone(p.Value),StringComparer.OrdinalIgnoreCase);
    private void SaveJournal() => SaveJournalCheckpoint();
    public void FlushLocalOnly() { lock(gate) { Check(); AppendJournal(); } }
    private void ValidateStoredPartSize(long bytes) { if(config.Format==1) { if(bytes<1024||bytes>1073741824)throw new InvalidDataException("Invalid legacy part cap."); } else ValidatePartSize(bytes); }
    private void ValidateEntries(Dictionary<string,Entry> collection)
    {
        if (collection.Count > 1000000) throw new InvalidDataException("Too many entries.");
        var normalized = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var pair in collection)
        {
            if (pair.Key != VaultPath.Normalize(pair.Key) || !normalized.Add(pair.Key)) throw new InvalidDataException("Invalid namespace.");
            var e = pair.Value; ValidateId(e.Id); ValidateId(e.Version);
            if (e.Length < 0 || !e.Directory && e.ChunkSize is < 1 or > 89999964 || e.Directory && (e.Length != 0 || e.Records.Count != 0)) throw new InvalidDataException("Invalid entry.");
            if(!e.Directory) { ValidateStoredPartSize(e.PartSize); if(e.ChunkSize>e.PartSize-VaultCrypto.Overhead)throw new InvalidDataException("Record exceeds part cap."); }
            if(e.OverlaySize<0 || e.OverlaySize>65536 || e.BaseLength<0 || e.Overlays.Count>0&&e.OverlaySize==0)throw new InvalidDataException("Invalid overlay metadata.");
            foreach(var r in e.Overlays) { ValidateId(r.Value.Part); if(r.Key<0 || r.Key>long.MaxValue/Math.Max(e.OverlaySize,1) || r.Value.Encoding!=3 || r.Value.Offset<0 || r.Value.PlainLength!=e.OverlaySize || r.Value.RecordLength!=e.OverlaySize+VaultCrypto.Overhead)throw new InvalidDataException("Invalid overlay record."); }
            foreach (var r in e.Records) { ValidateId(r.Value.Part); if (r.Key < 0 || r.Value.Offset < 0 || r.Value.PlainLength < 0 || r.Value.PlainLength > e.ChunkSize || r.Value.Encoding is < 0 or > 3 || r.Value.Encoding==3&&r.Value.PlainLength>65536 || r.Value.RecordLength != r.Value.PlainLength+VaultCrypto.Overhead || r.Key > long.MaxValue / Math.Max(e.ChunkSize,1)) throw new InvalidDataException("Invalid record map."); }
        }
    }
    private Entry Find(string path) => entries.TryGetValue(path,out var entry) ? entry : throw new FileNotFoundException("Vault entry was not found.",path);
    private static string StoredPathOf(Entry entry) => entry.StoredPath ?? throw new InvalidOperationException("Namespace entry has no stored path.");
    private void AddEntry(string path,Entry entry)
    {
        entries.Add(path,entry);
        entry.StoredPath=path;
    }
    private void SetEntry(string path,Entry entry)
    {
        // Updating an existing dictionary value retains its original key spelling.
        // The input can have older casing after a concurrent rename or restore.
        string storedPath=entries.TryGetValue(path,out var current)?StoredPathOf(current):path;
        entries[path]=entry;
        entry.StoredPath=storedPath;
    }
    private void AdoptEntries(Dictionary<string,Entry> collection)
    {
        foreach(var pair in collection)pair.Value.StoredPath=pair.Key;
        entries=collection;
    }
    private Entry FindId(string id) => id==config.VaultId ? new Entry { Id=config.VaultId,Version=config.VaultId,Directory=true,Attributes=16,Created=DateTimeOffset.UnixEpoch,Modified=DateTimeOffset.UnixEpoch } : entries.Values.FirstOrDefault(e=>e.Id == id) ?? (orphans.TryGetValue(id,out var entry) ? entry : throw new FileNotFoundException("Vault handle was not found."));
    private static string Name(string path) => path[(path.LastIndexOf('/')+1)..];
    private bool IsPinned(string path,Entry entry)
    {
        if(pinned.Contains(entry.Id) || pinned.Contains(config.VaultId))return true;
        for(var parent=VaultPath.Parent(path);parent!="";parent=VaultPath.Parent(parent))if(entries.TryGetValue(parent,out var directory)&&pinned.Contains(directory.Id))return true;
        return false;
    }
    private VaultEntryInfo Info(string path,Entry entry,bool includePartCount=true)
    {
        int partCount=0;
        if(includePartCount)
        {
            if(entry.CachedPartCountVersion!=entry.Version)
            {
                entry.CachedPartCount=AllRecords(entry).Select(r=>r.Part).Distinct().Count();
                entry.CachedPartCountVersion=entry.Version;
            }
            partCount=entry.CachedPartCount;
        }
        return new(path,Name(path),entry.Directory,entry.Length,entry.Created,entry.Modified,IsPinned(path,entry),entry.Version,entry.Id,entry.Attributes,entry.PartSize,partCount) { AddedUtc = entry.AddedUtc };
    }
    public VaultEntryInfo? GetInfo(string path)
    {
        lock(gate)
        {
            Check(); path=VaultPath.Normalize(path);
            if(path=="") return Info("",FindId(config.VaultId));
            if(!entries.TryGetValue(path,out var entry)) return null;
            // Lookups ignore case, but metadata must retain the stored spelling.
            // WinFsp uses it as the normalized name for opens and exact queries.
            return Info(StoredPathOf(entry),entry);
        }
    }
    public VaultEntryInfo GetInfoById(string id) => GetInfoById(id,includePartCount:true);
    public VaultEntryInfo GetInfoById(string id,bool includePartCount)
    {
        lock(gate)
        {
            Check();foreach(var pair in entries)if(pair.Value.Id==id)return Info(pair.Key,pair.Value,includePartCount);
            return Info("",FindId(id),includePartCount);
        }
    }
    public IReadOnlyDictionary<string,VaultEntryInfo> GetInfoByIds(IEnumerable<string> ids,bool includePartCount=true)
    {
        ArgumentNullException.ThrowIfNull(ids);
        lock(gate)
        {
            Check();
            var requested=ids.ToHashSet(StringComparer.Ordinal);
            var found=new Dictionary<string,VaultEntryInfo>(StringComparer.Ordinal);
            if(requested.Remove(config.VaultId))found[config.VaultId]=Info("",FindId(config.VaultId),includePartCount);
            if(requested.Count>0)
            {
                foreach(var pair in entries)
                    if(requested.Remove(pair.Value.Id))found[pair.Value.Id]=Info(pair.Key,pair.Value,includePartCount);
                foreach(var id in requested)
                    if(orphans.TryGetValue(id,out var entry))found[id]=Info("",entry,includePartCount);
            }
            return found;
        }
    }
    public IReadOnlyList<VaultEntryInfo> Enumerate(string path)
    {
        lock(gate) { Check(); path=VaultPath.Normalize(path); if(path!="" && !Find(path).Directory) throw new IOException("Entry is not a directory."); return entries.Where(p=>VaultPath.Parent(p.Key).Equals(path,StringComparison.OrdinalIgnoreCase)).Select(p=>Info(p.Key,p.Value)).OrderBy(p=>p.Name,StringComparer.OrdinalIgnoreCase).ToArray(); }
    }
    public IReadOnlyList<VaultEntryInfo> EnumerateFiles(bool includePartCount=true)
    {
        lock(gate)
        {
            Check();
            var children=entries.GroupBy(p=>VaultPath.Parent(p.Key),StringComparer.OrdinalIgnoreCase).ToDictionary(
                group=>group.Key,group=>group.OrderBy(p=>Name(p.Key),StringComparer.OrdinalIgnoreCase).ToArray(),StringComparer.OrdinalIgnoreCase);
            var output=new List<VaultEntryInfo>(entries.Count);
            void Visit(string parent)
            {
                if(!children.TryGetValue(parent,out var list))return;
                foreach(var pair in list)
                {
                    if(pair.Value.Directory)Visit(pair.Key);
                    else output.Add(Info(pair.Key,pair.Value,includePartCount));
                }
            }
            Visit("");
            return output;
        }
    }
    private void EnsureParent(string path) { var parent=VaultPath.Parent(path); if(parent!="" && !Find(parent).Directory) throw new DirectoryNotFoundException("Parent is not a directory."); }
    private void CreateEntry(string path,bool directory)
    {
        lock(gate) { Check(); path=VaultPath.Normalize(path); if(path=="" || entries.ContainsKey(path)) throw new IOException("Entry already exists."); EnsureParent(path); AddEntry(path,new Entry { AddedUtc=DateTimeOffset.UtcNow,Directory=directory,ChunkSize=ChunkBytes(partSize),PartSize=partSize,Attributes=directory?16u:32u }); revision++; journalMutations.Add(new JournalMutation { Kind="create",Path=path,Metadata=MetadataOnly(entries[path]) }); }
    }
    public void CreateFile(string path) => CreateEntry(path,false);
    public void CreateDirectory(string path) => CreateEntry(path,true);
    private byte[] ReadChunk(Entry e,long index)
    {
        var output=new byte[e.ChunkSize]; if(!e.Records.TryGetValue(index,out var record)) return output;
        byte[] plain;
        try { plain=ReadRecord(EnsurePart(record.Part),record,e.ChunkSize); }
        catch(Exception ex) when(ex is IOException or CryptographicException or InvalidDataException)
        {
            var remote=ObjectPath(source,"parts",record.Part);
            // Verify the complete immutable object before replacing an unhealthy local cache copy.
            if(Directory.Exists(source)&&File.Exists(remote)){VerifyPart(remote,record.Part,record.Encoding); using(var input=File.OpenRead(remote))CopyAtomic(input,ObjectPath(cache,"parts",record.Part));}
            else if(!TryHydratePlacedFolder(record.Part))throw;
            plain=ReadRecord(ObjectPath(cache,"parts",record.Part),record,e.ChunkSize);
        }
        try { if(plain.Length!=record.PlainLength) throw new InvalidDataException("Record length does not match metadata."); plain.CopyTo(output,0); } finally { CryptographicOperations.ZeroMemory(plain); }
        return output;
    }
    private byte[] ReadRecord(string path,RecordRef record,int maximum)
    {
        var encoding=record.Encoding==0?config.Format:record.Encoding;
        if(encoding is 1 or 2)
        {
            if(record.PlainLength>65536)throw new InvalidOperationException("Use bounded range reads for legacy records.");
            var plain=new byte[record.PlainLength];CngLegacyRecord.Read(path,key,encoding==2?Domain("chunk"):Domain("record",record.Part+":"+record.Offset),encoding==2?record.Part:null,record.PlainLength,0,plain,recordOffset:record.Offset);return plain;
        }
        var encrypted=new byte[record.RecordLength];
        using(var stream=OpenPartForRead(path)) { if(stream.Length>1073741824 || record.Offset>stream.Length-record.RecordLength)throw new InvalidDataException("Incomplete or oversized encrypted part."); stream.Position=record.Offset; stream.ReadExactly(encrypted); }
        return VaultCrypto.Unseal(encrypted,key,encoding>=2?encoding==3?Domain("block",record.Part+":"+record.Offset):Domain("chunk"):Domain("record",record.Part+":"+record.Offset),maximum);
    }
    public static LegacyBufferStatistics LegacyReadBuffers=>CngLegacyRecord.Statistics;
    private void VerifyRecord(RecordRef record,int maximum,CancellationToken cancellationToken=default)
    {
        string path=EnsurePart(record.Part);
        int encoding=record.Encoding==0?config.Format:record.Encoding;
        if(encoding is 1 or 2)
            CngLegacyRecord.Read(path,key,encoding==2?Domain("chunk"):Domain("record",record.Part+":"+record.Offset),encoding==2?record.Part:null,record.PlainLength,0,Span<byte>.Empty,cancellationToken,recordOffset:record.Offset);
        else {using var bufferBudget=TransferBufferBudget.Reserve(3L*65572,cancellationToken);var plain=ReadRecord(path,record,maximum);CryptographicOperations.ZeroMemory(plain);}
    }
    private void ReadChunkRange(Entry entry,long index,int offset,Span<byte> destination,CancellationToken cancellationToken=default)
    {
        if(!entry.Records.TryGetValue(index,out var record)){destination.Clear();return;}
        int encoding=record.Encoding==0?config.Format:record.Encoding;
        if(encoding is not (1 or 2))
        {var chunk=ReadChunk(entry,index);try{chunk.AsSpan(offset,destination.Length).CopyTo(destination);}finally{CryptographicOperations.ZeroMemory(chunk);}return;}
        destination.Clear();int count=(int)Math.Min(destination.Length,Math.Max(0,record.PlainLength-offset));if(count==0)return;
        string domain=encoding==2?Domain("chunk"):Domain("record",record.Part+":"+record.Offset);
        try{CngLegacyRecord.Read(EnsurePart(record.Part),key,domain,encoding==2?record.Part:null,record.PlainLength,offset,destination[..count],cancellationToken,recordOffset:record.Offset);}
        catch(Exception error) when(error is IOException or CryptographicException or InvalidDataException)
        {
            var remote=ObjectPath(source,"parts",record.Part);
            if(File.Exists(remote)){VerifyPart(remote,record.Part,encoding,cancellationToken);using(var input=File.OpenRead(remote))CopyAtomic(input,ObjectPath(cache,"parts",record.Part));}
            else if(!TryHydratePlacedFolder(record.Part,cancellationToken))throw;
            CngLegacyRecord.Read(ObjectPath(cache,"parts",record.Part),key,domain,encoding==2?record.Part:null,record.PlainLength,offset,destination[..count],cancellationToken,recordOffset:record.Offset);
        }
    }
    private void VerifyPart(string path,string id,int encoding=0,CancellationToken cancellationToken=default)
    {
        VaultCrypto.ValidatePhysicalPath(path);using var stream=File.OpenRead(path);
        if(encoding==0)encoding=id.Length==64?2:0;
        if(encoding==2)
        {
            if(stream.Length>90000000 || stream.Length<VaultCrypto.Overhead)throw new InvalidDataException("Invalid chunk size.");
            CngLegacyRecord.Read(path,key,Domain("chunk"),id,(int)stream.Length-VaultCrypto.Overhead,0,Span<byte>.Empty,cancellationToken);return;
        }
        if(stream.Length<VaultCrypto.Overhead || stream.Length>1073741824)throw new InvalidDataException("Invalid part size.");
        using var bufferBudget=TransferBufferBudget.Reserve(3L*65572,cancellationToken);
        var header=new byte[VaultCrypto.Overhead];
        while(stream.Position<stream.Length)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var offset=stream.Position;stream.ReadExactly(header);var length=System.Buffers.Binary.BinaryPrimitives.ReadInt32LittleEndian(header.AsSpan(4));
            if(length<0 || length>(encoding==3?65536:89999964) || length>stream.Length-stream.Position)throw new InvalidDataException("Invalid packed record length.");
            if(encoding==1||length>65536)
            {CngLegacyRecord.Read(path,key,Domain("record",id+":"+offset),null,length,0,Span<byte>.Empty,cancellationToken,recordOffset:offset);stream.Position+=length;continue;}
            var encrypted=new byte[length+VaultCrypto.Overhead];header.CopyTo(encrypted,0);stream.ReadExactly(encrypted.AsSpan(VaultCrypto.Overhead));
            byte[] plain;
            if(encoding==3)plain=VaultCrypto.Unseal(encrypted,key,Domain("block",id+":"+offset),65536);
            else if(encoding==1)plain=VaultCrypto.Unseal(encrypted,key,Domain("record",id+":"+offset),65536);
            else { try {plain=VaultCrypto.Unseal(encrypted,key,Domain("block",id+":"+offset),65536);}catch(CryptographicException){plain=VaultCrypto.Unseal(encrypted,key,Domain("record",id+":"+offset),65536);} }
            CryptographicOperations.ZeroMemory(plain);
        }
    }
    private string EnsurePart(string id)
    {
        if(LocalPartPath(id) is {} resident) return resident;
        var local=ObjectPath(cache,"parts",id); var remote=ObjectPath(source,"parts",id); if(!File.Exists(remote)&&EnsurePlacedPart(id) is {} placed)return placed; if(!File.Exists(remote)&&HydrateEncryptedFileAsync!=null)throw new VaultHydrationRequiredException(new[]{"parts/"+id+".mfe"}); if(!sourceAvailable || !File.Exists(remote)) throw new IOException("Encrypted content is unavailable offline.");
        using var input=File.OpenRead(remote); if(input.Length>1073741824 || input.Length<VaultCrypto.Overhead) throw new InvalidDataException("Invalid part size.");
        CopyAtomic(input,local); return local;
    }
    private static void CopyAtomic(Stream input,string destination,CancellationToken token=default)
    {
        using var bufferBudget=TransferBufferBudget.Reserve(3L*65536);
        VaultCrypto.ValidatePhysicalPath(destination);
        Directory.CreateDirectory(Path.GetDirectoryName(destination)!); var temp=destination+"."+Guid.NewGuid().ToString("N")+".tmp";
        try { using(var output=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None,65536,FileOptions.WriteThrough)) { var buffer=new byte[65536];int read;while((read=input.Read(buffer))!=0){token.ThrowIfCancellationRequested();output.Write(buffer,0,read);} output.Flush(true); } File.Move(temp,destination,true); } finally { if(File.Exists(temp)) File.Delete(temp); }
    }
    private int Read(Entry e,long offset,Span<byte> destination,CancellationToken cancellationToken=default)
    {
        using var bufferBudget=TransferBufferBudget.Reserve(4L*65572,cancellationToken);
        if(e.Directory) throw new IOException("Cannot read a directory."); if(offset<0) throw new ArgumentOutOfRangeException(nameof(offset)); if(offset>=e.Length) return 0;
        var count=(int)Math.Min(destination.Length,e.Length-offset); RequireAvailable(RangeRecords(e,offset,count)); var written=0;
        while(written<count)
        {
            var blockSize=e.OverlaySize>0?e.OverlaySize:e.ChunkSize;
            var index=offset/blockSize; var within=(int)(offset%blockSize); var take=Math.Min(count-written,blockSize-within);
            if(e.Overlays.TryGetValue(index,out var overlay))
            {
                var chunk=ReadRecord(EnsurePart(overlay.Part),overlay,blockSize);
                try { chunk.AsSpan(within,take).CopyTo(destination[written..]); } finally { CryptographicOperations.ZeroMemory(chunk); }
            }
            else
            {
                if(e.OverlaySize>0)
                {
                    long nextOverlay=e.Overlays.Keys.Where(value=>value>index).DefaultIfEmpty(long.MaxValue/e.OverlaySize).Min()*e.OverlaySize;
                    take=(int)Math.Min(count-written,nextOverlay-offset);
                }
                destination.Slice(written,take).Clear();
                var baseLimit=e.BaseLength??e.Length; var available=(int)Math.Min(take,Math.Max(0,baseLimit-offset));
                var copied=0;
                while(copied<available) { cancellationToken.ThrowIfCancellationRequested();var baseIndex=offset/e.ChunkSize; var baseWithin=(int)(offset%e.ChunkSize); var baseTake=Math.Min(available-copied,e.ChunkSize-baseWithin); ReadChunkRange(e,baseIndex,baseWithin,destination.Slice(written+copied,baseTake),cancellationToken); copied+=baseTake; offset+=baseTake; }
                offset-=copied;
            }
            written+=take; offset+=take;
        } return written;
    }
    public int ReadRange(string path,long offset,Span<byte> destination) { lock(gate) { Check(); return Read(Find(VaultPath.Normalize(path)),offset,destination); } }
    public int ReadRangeById(string id,long offset,Span<byte> destination) { lock(gate) { Check(); return Read(FindId(id),offset,destination); } }
    private void Write(Entry e,long offset,ReadOnlySpan<byte> data)
    {
        using var bufferBudget=TransferBufferBudget.Reserve(4L*65572);
        if(e.Directory) throw new IOException("Cannot write a directory."); if(offset<0 || offset>long.MaxValue-data.Length)throw new ArgumentOutOfRangeException(nameof(offset)); if(data.Length==0)return;
        RequireAvailable(RangeRecords(e,offset,data.Length));
        // Legacy blocks remain immutable. Only the touched bounded overlay is replaced.
        if(e.ChunkSize>ChunkBytes(partSize) || e.PartSize!=partSize || e.OverlaySize>0)
        {
            if(e.OverlaySize==0) { e.OverlaySize=ChunkBytes(partSize); e.BaseLength=e.Length; }
            WriteOverlay(e,offset,data);
            return;
        }
        var replacements=new Dictionary<long,RecordRef>(); using var appending=new AppendScope(this,e); var writer=appending.Writer; var consumed=0;
        while(consumed<data.Length) { var index=offset/e.ChunkSize; var within=(int)(offset%e.ChunkSize); var take=Math.Min(data.Length-consumed,e.ChunkSize-within); var chunk=ReadChunk(e,index); try { var incomingBytes=data.Slice(consumed,take); if(!incomingBytes.SequenceEqual(chunk.AsSpan(within,take))) { incomingBytes.CopyTo(chunk.AsSpan(within)); replacements[index]=writer.Add(chunk); } } finally { CryptographicOperations.ZeroMemory(chunk); } offset+=take; consumed+=take; }
        appending.Complete(); foreach(var pair in replacements)e.Records[pair.Key]=pair.Value; e.Length=Math.Max(e.Length,offset); Touch(e); MarkDue(e); QueuePacking(e); TrackEntry(e,replacements);
    }
    private void WriteOverlay(Entry e,long offset,ReadOnlySpan<byte> data)
    {
        var replacements=new Dictionary<long,RecordRef>(); var consumed=0; using var appending=new AppendScope(this,e,e.OverlaySize+VaultCrypto.Overhead); var writer=appending.Writer;
        while(consumed<data.Length)
        {
            var index=offset/e.OverlaySize;var within=(int)(offset%e.OverlaySize);var take=Math.Min(data.Length-consumed,e.OverlaySize-within);
            var block=new byte[e.OverlaySize];
            try { Read(e,index*e.OverlaySize,block); data.Slice(consumed,take).CopyTo(block.AsSpan(within)); replacements[index]=writer.Add(block); }
            finally { CryptographicOperations.ZeroMemory(block); }
            offset+=take;consumed+=take;
        }
        appending.Complete();foreach(var replacement in replacements)e.Overlays[replacement.Key]=replacement.Value;
        e.Length=Math.Max(e.Length,offset);Touch(e);MarkDue(e);QueuePacking(e);TrackEntry(e,replacements,true);
    }

    private void Touch(Entry e) { revision++; e.Version=Guid.NewGuid().ToString("N"); e.Modified=DateTimeOffset.UtcNow; }
    public void WriteRange(string path,long offset,ReadOnlySpan<byte> data) { lock(gate) { Check(); Write(Find(VaultPath.Normalize(path)),offset,data); } }
    public void WriteRangeById(string id,long offset,ReadOnlySpan<byte> data) { lock(gate) { Check(); Write(FindId(id),offset,data); } }
    private void Resize(Entry e,long length)
    {
        if(e.Directory)throw new IOException("Cannot resize a directory."); if(length<0)throw new ArgumentOutOfRangeException(nameof(length)); if(length==e.Length)return;
        if(length<e.Length)
        {
            RequireAvailable(RangeRecords(e,length,length%e.ChunkSize!=0?1:0));
            if(e.OverlaySize==0) { e.OverlaySize=ChunkBytes(partSize);e.BaseLength=e.Length; }
            e.BaseLength=Math.Min(e.BaseLength??e.Length,length);
            var last=length/e.OverlaySize;
            foreach(var index in e.Overlays.Keys.Where(i=>i>=last+(length%e.OverlaySize==0?0:1)).ToArray())e.Overlays.Remove(index);
            if(length%e.OverlaySize!=0) { var block=new byte[e.OverlaySize];try {Read(e,last*e.OverlaySize,block);block.AsSpan((int)(length%e.OverlaySize)).Clear();using var writer=new PartWriter(this);e.Overlays[last]=writer.Add(block);writer.Finish();}finally{CryptographicOperations.ZeroMemory(block);} }
        }
        e.Length=length; Touch(e); MarkDue(e); QueuePacking(e);
        var changed=new Dictionary<long,RecordRef>();if(e.OverlaySize>0&&length%e.OverlaySize!=0&&e.Overlays.TryGetValue(length/e.OverlaySize,out var tail))changed[length/e.OverlaySize]=tail;
        TrackEntry(e,changed,true,e.OverlaySize>0?length/e.OverlaySize+(length%e.OverlaySize==0?0:1):null);
    }

    public void SetLength(string path,long length) { lock(gate) { Check(); Resize(Find(VaultPath.Normalize(path)),length); } }
    public void SetLengthById(string id,long length) { lock(gate) { Check(); Resize(FindId(id),length); } }
    public void SetBasicInfo(string path,uint? attributes=null,DateTimeOffset? createdUtc=null,DateTimeOffset? modifiedUtc=null)
    {
        lock(gate) { Check(); var e=Find(VaultPath.Normalize(path)); if(attributes.HasValue)e.Attributes=attributes.Value; if(createdUtc.HasValue)e.Created=createdUtc.Value; if(modifiedUtc.HasValue)e.Modified=modifiedUtc.Value; e.Version=Guid.NewGuid().ToString("N"); revision++; TrackEntry(e); }
    }
    public void SetBasicInfoById(string id,uint? attributes=null,DateTimeOffset? createdUtc=null,DateTimeOffset? modifiedUtc=null)
    {
        lock(gate) { Check(); var e=FindId(id); if(attributes.HasValue)e.Attributes=attributes.Value; if(createdUtc.HasValue)e.Created=createdUtc.Value; if(modifiedUtc.HasValue)e.Modified=modifiedUtc.Value; e.Version=Guid.NewGuid().ToString("N"); revision++; TrackEntry(e); }
    }
    public void DeleteById(string id,bool recursive=false,bool recycle=true)
    {
        lock(gate) { Check(); DeleteByIdLocked(id,recursive,recycle); }
    }
    private void DeleteByIdLocked(string id,bool recursive,bool recycle)
    {
        if(id==config.VaultId)throw new IOException("Cannot delete root.");
        var path=entries.FirstOrDefault(p=>p.Value.Id==id).Key;
        if(path!=null)DeleteLocked(path,recursive,recycle);else FindId(id);
    }
    private void Remove(string path,string? deletionBatch=null,bool recycle=true)
    {
        var e=Find(path);StoredVersion? deletionVersion=null;
        if(recycle){CaptureVersion(path,e,true,deletionBatch);deletionVersion=pendingVersions[^1];}
        versionDue.Remove(e.Id);packingQueue.Remove(e.Id);if(open.ContainsKey(e.Id))orphans[e.Id]=e;entries.Remove(path);revision++;
        journalMutations.Add(new JournalMutation { Kind="delete",Path=path,Id=e.Id,Version=deletionVersion });
    }
    public void Delete(string path,bool recursive=false)
    {
        lock(gate) { Check();DeleteLocked(path,recursive,true); }
    }
    private void DeleteLocked(string path,bool recursive,bool recycle)
    {
        path=VaultPath.Normalize(path);if(path=="")throw new IOException("Cannot delete root.");var e=Find(path);var children=entries.Keys.Where(p=>p.StartsWith(path+"/",StringComparison.OrdinalIgnoreCase)).ToArray();if(e.Directory&&children.Length>0&&!recursive)throw new IOException("Directory is not empty.");var deletionBatch=recycle?Guid.NewGuid().ToString("N"):null;foreach(var child in children)Remove(child,deletionBatch,recycle);Remove(path,deletionBatch,recycle);
    }
    public void Rename(string oldPath,string newPath,bool replace=false)
    {
        lock(gate)
        {
            Check(); oldPath=VaultPath.Normalize(oldPath); newPath=VaultPath.Normalize(newPath); if(oldPath=="" || newPath=="")throw new IOException("Cannot rename root."); var value=Find(oldPath); EnsureParent(newPath);
            if(value.Directory && newPath.StartsWith(oldPath+"/",StringComparison.OrdinalIgnoreCase))throw new IOException("Cannot move a directory into itself.");
            if(oldPath.Equals(newPath,StringComparison.OrdinalIgnoreCase)) { var changes=entries.Where(p=>p.Key.Equals(oldPath,StringComparison.OrdinalIgnoreCase)||p.Key.StartsWith(oldPath+"/",StringComparison.OrdinalIgnoreCase)).ToArray(); foreach(var item in changes)entries.Remove(item.Key); foreach(var item in changes)SetEntry(newPath+item.Key[oldPath.Length..],item.Value); revision++; journalMutations.Add(new JournalMutation { Kind="rename",Path=oldPath,Destination=newPath,Id=value.Id }); return; }
            if(entries.TryGetValue(newPath,out var existing)) { if(!replace || existing.Directory!=value.Directory || existing.Directory && entries.Keys.Any(p=>p.StartsWith(newPath+"/",StringComparison.OrdinalIgnoreCase)))throw new IOException("Destination already exists or cannot be replaced."); Remove(newPath); }
            var moved=entries.Where(p=>p.Key.Equals(oldPath,StringComparison.OrdinalIgnoreCase)||p.Key.StartsWith(oldPath+"/",StringComparison.OrdinalIgnoreCase)).ToArray(); foreach(var item in moved)entries.Remove(item.Key); foreach(var item in moved)SetEntry(newPath+item.Key[oldPath.Length..],item.Value); revision++; journalMutations.Add(new JournalMutation { Kind="rename",Path=oldPath,Destination=newPath,Id=value.Id });
        }
    }
    private sealed class OpenLease(VaultEngine engine,string id) : IDisposable { private bool closed; public void Dispose() { lock(engine.gate) { if(closed)return; closed=true; if(engine.open.TryGetValue(id,out var count)) { if(count==1) {engine.open.Remove(id);if(engine.orphans.Remove(id)&&!engine.entries.Values.Any(entry=>entry.Id==id))engine.versionDue.Remove(id);}else engine.open[id]=count-1; } } } }
    public IDisposable AcquireOpen(string path) { lock(gate) { Check(); return AcquireOpenById(Find(VaultPath.Normalize(path)).Id); } }
    public IDisposable AcquireOpenById(string id) { lock(gate) { Check(); FindId(id); open[id]=open.GetValueOrDefault(id)+1; return new OpenLease(this,id); } }
    public void SetPartSize(long bytes) { lock(gate) { Check(); ValidatePartSize(bytes); partSize=bytes; SaveJournal(); } }
    private bool FlushLocal(IReadOnlyList<ConflictResolution>? resolutions=null,IReadOnlyList<DeletionResolution>? deletionResolutions=null,IReadOnlyList<ConflictRecovery>? recoveries=null)
    {
        var changed=journalMutations.Count>0||pendingVersions.Count>0||pendingBinHidden.Count>0||resolutions?.Count>0||deletionResolutions?.Count>0||recoveries?.Count>0;
        if(!changed)
        {
            if(baseline.Count!=entries.Count)changed=true;
            else foreach(var pair in entries)if(!baseline.TryGetValue(pair.Key,out var saved)||saved.Version!=pair.Value.Version){changed=true;break;}
        }
        if(changed)
        {
            var changes=new List<Change>();
            var oldNames=baseline.Keys.ToDictionary(p=>p,p=>p,StringComparer.OrdinalIgnoreCase);
            var newNames=entries.Keys.ToDictionary(p=>p,p=>p,StringComparer.OrdinalIgnoreCase);
            foreach(var path in baseline.Keys.Union(entries.Keys,StringComparer.OrdinalIgnoreCase).Order(StringComparer.OrdinalIgnoreCase))
            {
                baseline.TryGetValue(path,out var old); entries.TryGetValue(path,out var current);
                var oldPath=oldNames.GetValueOrDefault(path);
                var newPath=newNames.GetValueOrDefault(path);
                if(old?.Version!=current?.Version || oldPath!=newPath) changes.Add(new Change { Path=newPath??oldPath!,ExpectedVersion=old?.Version,Value=current==null?null:Clone(current) });
            }
            if(changes.Count>0 || pendingVersions.Count>0 || pendingBinHidden.Count>0 || resolutions?.Count>0 || deletionResolutions?.Count>0 || recoveries?.Count>0)
            {
                var commit=new Commit { Versions=[..pendingVersions],BinHiddenIds=[..pendingBinHidden],ConflictResolutions=resolutions?.ToList()??[],Device=device,Parents=heads.Order(StringComparer.Ordinal).ToList(),Changes=changes };
                commit.DeletionResolutions=deletionResolutions?.ToList()??[];
                commit.ConflictRecoveries=recoveries?.ToList()??[];
                if((resolutions?.Count>0||deletionResolutions?.Count>0) && ConflictCommitIdFactory is not null)commit.Id=ValidateId(ConflictCommitIdFactory());
                foreach(var change in changes.Where(c=>c.Value!=null))for(var parent=VaultPath.Parent(change.Path);parent!="";parent=VaultPath.Parent(parent))if(entries.TryGetValue(parent,out var directory))commit.Directories[parent]=Clone(directory);
                WriteMetadata(ObjectPath(cache,"commits",commit.Id),commit,"commit",commit.Id);
                pendingVersions.Clear(); pendingBinHidden.Clear(); pending.Add(commit.Id); known.Add(commit.Id); heads=[commit.Id]; baseline=CloneEntries(entries); HistoryChanged?.Invoke();
            }
            SaveJournal();return true;
        }
        return false;
    }
    private readonly SemaphoreSlim publicationWorker=new(1,1);
    private readonly HashSet<string> publicationParts=[];
    /// <summary>Seals open parts, then publishes every pending change.</summary>
    /// <summary>Publishes pending changes, sealing open parts first. A part a file is still being copied into stays open and
    /// its change stays queued, so a sync started during a copy never fails because of the copy.</summary>
    public Task FlushAsync(CancellationToken cancellationToken=default) => FlushAsync(true,cancellationToken);
    /// <summary>Publishes pending changes whose parts are sealed. A change that uses an open part stays queued.</summary>
    public Task PublishSettledAsync(CancellationToken cancellationToken=default) => FlushAsync(false,cancellationToken);
    private async Task FlushAsync(bool sealOpenParts,CancellationToken cancellationToken)
    {
        using var lifetime=AcquireStorageOperation();
        await publicationWorker.WaitAsync(cancellationToken).ConfigureAwait(false);
        try
        {
            lock(gate){Check();cancellationToken.ThrowIfCancellationRequested();if(sealOpenParts)SealInactiveOpenParts();FlushLocal();}
            Publish(cancellationToken);
        }
        finally{publicationWorker.Release();}
    }
    private IEnumerable<string> Parts(Commit commit) => commit.Changes.Where(c=>c.Value!=null).Select(c=>c.Value!).Concat(commit.Versions.Select(v=>v.Value)).SelectMany(e=>AllRecords(e)).Select(r=>r.Part).Distinct(StringComparer.Ordinal);
    // Call only while owning publicationWorker, never while holding gate.
    private void Publish(CancellationToken token)
    {
        if(Monitor.IsEntered(gate))throw new InvalidOperationException("Source publication cannot run inside the namespace lock.");
        string[] batch;
        lock(gate){Check();batch=pending.ToArray();lastError=null;}
        bool available=Directory.Exists(source);
        lock(gate){sourceAvailable=available;if(!available)lastError="Storage folder is offline; encrypted changes are queued locally.";}
        if(!available)return;
        var verifiedSource=new HashSet<string>(StringComparer.Ordinal);
        var availability=new Dictionary<string,bool>(StringComparer.Ordinal);
        try
        {
            foreach(var id in PublicationOrder(batch,token))
            {
                token.ThrowIfCancellationRequested();var local=ObjectPath(cache,"commits",id);var commit=ReadMetadata<Commit>(local,"commit",id);
                var referenced=Parts(commit).ToArray();
                lock(gate){Check();publicationParts.UnionWith(referenced);}
                try
                {
                    VerifyComplete(commit,false,availability);
                    var encodings=commit.Changes.Where(c=>c.Value!=null).SelectMany(c=>AllRecords(c.Value!)).Concat(commit.Versions.SelectMany(v=>AllRecords(v.Value))).GroupBy(r=>r.Part).ToDictionary(g=>g.Key,g=>g.First().Encoding);
                    PublishNewPartsTogether(referenced,encodings,verifiedSource,token);
                    foreach(var part in referenced)
                    {
                        token.ThrowIfCancellationRequested();PublicationTestPoint?.Invoke("part");
                        if(verifiedSource.Contains(part))continue;
                        var target=ObjectPath(source,"parts",part);bool validSource=false;
                        // Remote-only immutable objects retain the transport availability
                        // contract. Authenticate materialized source bytes, without
                        // downloading every unchanged object to publish metadata.
                        if(!File.Exists(target)&&IsEncryptedFileAvailable?.Invoke("parts/"+part+".mfe")==true)continue;
                        // A part moved to a split storage location stays there; publication never copies it back.
                        if(!File.Exists(target)&&PlacementOrNull()?.IsPlaced(part)==true)continue;
                        if(File.Exists(target))
                        {
                            try{VerifyPart(target,part,encodings[part],token);validSource=true;}
                            catch(Exception error)when(error is IOException or CryptographicException or InvalidDataException){ }
                        }
                        if(!validSource)
                        {
                            var cached=ObjectPath(cache,"parts",part);
                            if(!File.Exists(cached)&&!File.Exists(target)&&CanHydrate)
                                HydratePartAsync("parts/"+part+".mfe",token).GetAwaiter().GetResult();
                            // A corrupt source is replaced only by authenticated local
                            // ciphertext. Failure retains the durable pending commit.
                            var localPart=EnsurePart(part);VerifyPart(localPart,part,encodings[part],token);
                            using(var input=File.OpenRead(localPart))CopyAtomic(input,target,token);
                            VerifyPart(target,part,encodings[part],token);
                        }
                        verifiedSource.Add(part);
                    }
                    token.ThrowIfCancellationRequested();PublicationTestPoint?.Invoke("before-metadata");
                    using(var input=File.OpenRead(local))CopyAtomic(input,ObjectPath(source,"commits",id),token);
                    PublicationTestPoint?.Invoke("published");
                    lock(gate)
                    {
                        Check();if(pending.Remove(id))
                        {try{SaveJournal();}catch{pending.Add(id);throw;}}
                    }
                    commitOutlines.Remove(id);
                    PublicationTestPoint?.Invoke("acknowledged");
                }
                finally{lock(gate)publicationParts.ExceptWith(referenced);}
            }
        }
        catch(Exception error)when(error is IOException or UnauthorizedAccessException or CryptographicException or InvalidDataException)
        {bool remainsAvailable=Directory.Exists(source);lock(gate){sourceAvailable=remainsAvailable;lastError="Encrypted source publication is incomplete; durable local changes remain queued.";}}
    }
    // A folder of small files makes one encrypted part per file, and each durable copy waits for the disk.
    // Parts are immutable and named by their content, so the plain case (sealed in the cache, absent from
    // storage) is copied by several workers. Anything else, and any failure here, is left to the ordered loop.
    private const int PartPublicationWorkers=16;
    private void PublishNewPartsTogether(string[] referenced,Dictionary<string,int> encodings,HashSet<string> verifiedSource,CancellationToken token)
    {
        // The same exclusions as the ordered loop: a part kept by the transport or moved to a split
        // storage location is never copied back into the main folder.
        var placement=PlacementOrNull();
        var candidates=referenced.Where(part=>!verifiedSource.Contains(part)&&!File.Exists(ObjectPath(source,"parts",part))&&File.Exists(ObjectPath(cache,"parts",part))
            &&IsEncryptedFileAvailable?.Invoke("parts/"+part+".mfe")!=true&&placement?.IsPlaced(part)!=true).ToArray();
        if(candidates.Length<4)return;
        var published=new System.Collections.Concurrent.ConcurrentBag<string>();
        try
        {
            Parallel.ForEach(candidates,new ParallelOptions{MaxDegreeOfParallelism=PartPublicationWorkers,CancellationToken=token},part=>
            {
                var target=ObjectPath(source,"parts",part);var cached=ObjectPath(cache,"parts",part);
                try
                {
                    if(File.Exists(target)||!File.Exists(cached))return;
                    VerifyPart(cached,part,encodings[part],token);
                    using(var input=File.OpenRead(cached))CopyAtomic(input,target,token);
                    VerifyPart(target,part,encodings[part],token);
                    published.Add(part);
                }
                catch(Exception error)when(error is IOException or UnauthorizedAccessException or CryptographicException or InvalidDataException){ }
            });
        }
        catch(AggregateException error)when(error.InnerExceptions.All(inner=>inner is OperationCanceledException)){throw new OperationCanceledException(token);}
        verifiedSource.UnionWith(published);
    }
    internal bool VerifyComplete(Commit commit,bool authenticateContent=true,Dictionary<string,bool>? availability=null)
    {
        foreach(var resolution in commit.ConflictResolutions)ValidateResolution(resolution);
        foreach(var resolution in commit.DeletionResolutions)ValidateDeletionResolution(resolution);
        foreach(var recovery in commit.ConflictRecoveries)ValidateRecovery(recovery);
        foreach(var version in commit.Versions){ValidateId(version.Id);if(version.Path!=VaultPath.Normalize(version.Path))throw new InvalidDataException("Invalid version path.");}foreach(var id in commit.BinHiddenIds)ValidateId(id);
        ValidateEntries(commit.Directories);
        if(commit.Directories.Values.Any(e=>!e.Directory))throw new InvalidDataException("Invalid ancestor directory metadata.");
        foreach(var item in commit.Changes.Where(c=>c.Value!=null).Select(c=>(c.Path,Value:c.Value!)).Concat(commit.Versions.Select(v=>(v.Path,v.Value))))
        {
            ValidateEntries(new Dictionary<string,Entry> { [item.Path]=item.Value });
            if(authenticateContent) { foreach(var record in AllRecords(item.Value)) VerifyRecord(record,Math.Max(item.Value.ChunkSize,item.Value.OverlaySize)); }
            else
            {
                // Every 64 KiB record in an 80 MiB part names the same immutable part. Checking the
                // filesystem once per record made verifying a large snapshot spend minutes on repeats.
                availability??=new Dictionary<string,bool>(StringComparer.Ordinal);
                foreach(var record in AllRecords(item.Value))
                {
                    if(!availability.TryGetValue(record.Part,out var present))availability[record.Part]=present=PartAvailable(record.Part);
                    if(!present)throw new IOException("Referenced encrypted content is unavailable.");
                }
            }
        }
        return true;
    }
    private static string ConflictPath(string path,string id,Dictionary<string,Entry> current)
    {
        var parent=VaultPath.Parent(path); var name=Name(path); var suffix=" (conflict "+id[..8]+")"; if(name.Length+suffix.Length+12>255)name=name[..(255-suffix.Length-12)]; var candidate=(parent==""?"":parent+"/")+name+suffix; var counter=0; while(current.ContainsKey(candidate))candidate=(parent==""?"":parent+"/")+name+suffix+"-"+(++counter); return candidate;
    }
    // Replay asks two questions for every change: is this exact spelling of the path present, and does another
    // entry already use this identity. Answering each by scanning the namespace made a sync cost the square of
    // the file count. The index answers both directly. It is valid only while Apply is the sole writer of the namespace.
    private sealed class ReplayIndex
    {
        internal readonly Dictionary<string,int> Identities=new(StringComparer.Ordinal);
        internal readonly Dictionary<string,string> Spellings=new(StringComparer.OrdinalIgnoreCase);
    }
    private static void Apply(Commit commit,Dictionary<string,Entry> current,List<ReplayConflict>? conflicts=null,ReplayIndex? index=null)
    {
        bool Remove(string path)
        {
            if(!current.Remove(path,out var removed))return false;
            if(index!=null){index.Spellings.Remove(path);if(index.Identities.TryGetValue(removed.Id,out var count)){if(count<=1)index.Identities.Remove(removed.Id);else index.Identities[removed.Id]=count-1;}}
            return true;
        }
        void Add(string path,Entry value)
        {
            current[path]=value;
            if(index!=null){index.Spellings[path]=path;index.Identities[value.Id]=index.Identities.GetValueOrDefault(value.Id)+1;}
        }
        bool SameSpelling(string path)=>index!=null?index.Spellings.TryGetValue(path,out var stored)&&string.Equals(stored,path,StringComparison.Ordinal):current.Keys.Contains(path,StringComparer.Ordinal);
        Entry? SameIdentity(string id)=>index!=null&&!index.Identities.ContainsKey(id)?null:current.Values.FirstOrDefault(e=>e.Id==id);
        // Remove destinations before adding moved entries; a namespace commit is one transaction.
        foreach(var change in commit.Changes.OrderBy(c=>c.Value==null?0:1))
        {
            var path=VaultPath.Normalize(change.Path); current.TryGetValue(path,out var existing);
            if(existing?.Version==change.Value?.Version && SameSpelling(path))continue;
            if(existing?.Version==change.ExpectedVersion || existing==null)
            {
                if(change.Value==null)Remove(path);else {
                    Remove(path); var value=Clone(change.Value);
                    var sameIdentity=SameIdentity(value.Id);
                    if(sameIdentity!=null) {
                        value.Id=ConflictId(value.Id,commit.Id,path);
                        conflicts?.Add(NewReplayConflict(commit,change,sameIdentity,value,"rename"));
                    }
                    else if(existing==null && change.ExpectedVersion!=null)
                        conflicts?.Add(NewReplayConflict(commit,change,null,value,"delete-versus-edit"));
                    Add(path,value);
                }
            }
            else if(change.Value!=null) {
                var value=Clone(change.Value); value.Id=ConflictId(value.Id,commit.Id,path);
                conflicts?.Add(NewReplayConflict(commit,change,existing,value,existing!.Directory||value.Directory?"directory":"file-edit"));
                Add(ConflictPath(path,commit.Id,current),value);
            }
            else conflicts?.Add(NewReplayConflict(commit,change,existing,null,"delete-versus-edit"));
        }
    }
    private static string ConflictId(string original,string commit,string path) => Convert.ToHexString(SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(original+"/"+commit+"/"+path))).ToLowerInvariant()[..32];
    // A commit never changes once written under its id, so each sync reuses the parsed copy instead of reading and
    // authenticating every commit file again. Without it each sync cost grew with the whole history.
    private readonly System.Collections.Concurrent.ConcurrentDictionary<string,Commit> parsedCommits=new(StringComparer.Ordinal);
    private const int ParsedCommitLimit=50000;
    private HashSet<string>? replayedCommits;
    private Commit ReadCommitCached(string path,string id)
    {
        if(parsedCommits.TryGetValue(id,out var cached))return cached;
        var commit=ReadMetadata<Commit>(path,"commit",id);
        if(parsedCommits.Count>=ParsedCommitLimit)parsedCommits.Clear();
        parsedCommits[id]=commit;return commit;
    }
    public async Task SyncAsync(CancellationToken cancellationToken=default)
    {
        using var lifetime=AcquireStorageOperation();
        await publicationWorker.WaitAsync(cancellationToken).ConfigureAwait(false);
        try
        {
            string[] initial;bool syncChanged;
            lock(gate){Check();cancellationToken.ThrowIfCancellationRequested();syncChanged=FlushLocal();initial=known.ToArray();incoming=0;}
            Publish(cancellationToken);
            var commitIds=new HashSet<string>(StringComparer.Ordinal);
            var commits=new Dictionary<string,Commit>(StringComparer.Ordinal);
            foreach(var id in initial){if(parsedCommits.TryGetValue(id,out var parsed)){commits[id]=parsed;commitIds.Add(id);}else if(File.Exists(ObjectPath(cache,"commits",id)))commitIds.Add(id);}
            int incomplete=0;string? incomingError=null;
            var partAvailability=new Dictionary<string,bool>(StringComparer.Ordinal);
            if(Directory.Exists(source))
            {
                try
                {
                    var folder=Path.Combine(source,"commits");VaultCrypto.ValidatePhysicalPath(folder);
                    if(Directory.Exists(folder))foreach(var path in Directory.EnumerateFiles(folder,"*.mfe").Order(StringComparer.Ordinal))
                    {
                        cancellationToken.ThrowIfCancellationRequested();var id=Path.GetFileNameWithoutExtension(path);ValidateId(id);if(commitIds.Contains(id))continue;
                        try
                        {
                            var commit=ReadMetadata<Commit>(path,"commit",id);
                            if(commit.Id!=id||commit.Parents.Contains(id))throw new InvalidDataException("Invalid commit identity.");
                            foreach(var parent in commit.Parents)ValidateId(parent);
                            VerifyComplete(commit,false,partAvailability);
                            using(var input=File.OpenRead(path))CopyAtomic(input,ObjectPath(cache,"commits",id),cancellationToken);
                            commits[id]=commit;commitIds.Add(id);
                        }
                        catch(Exception error)when(error is IOException or CryptographicException or InvalidDataException)
                        {incomplete++;incomingError="An incoming version is incomplete or failed authentication.";}
                    }
                }
                catch(Exception error)when(error is IOException or UnauthorizedAccessException){incomingError="Encrypted source is unavailable.";}
            }
            lock(gate)
            {
                Check();cancellationToken.ThrowIfCancellationRequested();
                // Capture writes admitted while source I/O was in flight before replay.
                syncChanged |= FlushLocal();
                foreach(var id in known)if(!commitIds.Contains(id)){commits[id]=ReadCommitCached(ObjectPath(cache,"commits",id),id);commitIds.Add(id);}
                incoming=incomplete;if(incomingError!=null)lastError=incomingError;
            // Replaying every commit costs more than linear time. When this exact set of commits was already replayed
            // into the current namespace, nothing can differ, so the replay is skipped.
            bool unchanged=incomplete==0&&replayedCommits!=null&&replayedCommits.Count==commitIds.Count&&commitIds.All(replayedCommits.Contains);
            if(!unchanged)
            {
            foreach(var id in commitIds)if(!commits.ContainsKey(id))commits[id]=ReadCommitCached(ObjectPath(cache,"commits",id),id);
            syncChanged=true;
            var rebuilt=new Dictionary<string,Entry>(StringComparer.OrdinalIgnoreCase); var directories=new Dictionary<string,Entry>(StringComparer.OrdinalIgnoreCase); var applied=new HashSet<string>(); var remaining=new Dictionary<string,Commit>(commits);var replayIndex=new ReplayIndex();
            // Each round takes the commits whose parents are all applied, in id order. The waiting counts give the
            // same rounds without looking at every remaining commit again for each round.
            var waitingParents=new Dictionary<string,int>(StringComparer.Ordinal);var children=new Dictionary<string,List<string>>(StringComparer.Ordinal);
            foreach(var commit in remaining.Values)
            {
                var parents=commit.Parents.Distinct(StringComparer.Ordinal).ToArray();waitingParents[commit.Id]=parents.Length;
                foreach(var parent in parents){if(!children.TryGetValue(parent,out var list))children[parent]=list=[];list.Add(commit.Id);}
            }
            var round=waitingParents.Where(p=>p.Value==0).Select(p=>p.Key).ToList();
            while(remaining.Count>0)
            {
                var ready=round.Select(id=>remaining[id]).OrderBy(c=>c.Id,StringComparer.Ordinal).ToArray(); if(ready.Length==0) {incoming+=remaining.Count;break;}
                round=[];foreach(var commit in ready)if(children.TryGetValue(commit.Id,out var list))foreach(var child in list)if(--waitingParents[child]==0)round.Add(child);
                foreach(var commit in ready) { foreach(var pair in commit.Directories)directories[pair.Key]=Clone(pair.Value); foreach(var change in commit.Changes.Where(c=>c.Value?.Directory==true))directories[change.Path]=Clone(change.Value!); Apply(commit,rebuilt,null,replayIndex); applied.Add(commit.Id); remaining.Remove(commit.Id); }
            }
            foreach(var path in rebuilt.Keys.ToArray())for(var parent=VaultPath.Parent(path);parent!="";parent=VaultPath.Parent(parent))if(!rebuilt.TryGetValue(parent,out var ancestor)||!ancestor.Directory)
            {
                if(!directories.TryGetValue(parent,out var historical))throw new InvalidDataException("A surviving entry has no ancestor metadata.");
                if(ancestor!=null) { rebuilt.Remove(parent); rebuilt[ConflictPath(parent,ancestor.Version,rebuilt)]=ancestor; }
                var restored=Clone(historical); if(rebuilt.Values.Any(e=>e.Id==restored.Id))restored.Id=ConflictId(restored.Id,"ancestor",parent); rebuilt[parent]=restored;
            }
            // A missing parent must never roll the last usable namespace backwards.
            if(remaining.Count==0 || applied.IsSupersetOf(known))
            {
                foreach(var old in entries.Values)if(open.ContainsKey(old.Id)&&!rebuilt.Values.Any(e=>e.Id==old.Id))orphans[old.Id]=old;
                // Keep the replayed namespace as the baseline so identity repairs
                // become ordinary immutable changes, rather than ephemeral aliases
                // that would change again on the next replay or reopen.
                baseline=CloneEntries(rebuilt);
                bool repairedIdentity=false;
                foreach(var entry in rebuilt.Values)
                    if(orphans.ContainsKey(entry.Id)) { entry.Id=Guid.NewGuid().ToString("N");Touch(entry);repairedIdentity=true; }
                AdoptEntries(rebuilt);
                // Every new small file is queued for packing, so the queue can be as large as the namespace.
                // Checking each queued id against a set keeps unlock linear instead of queue times entries.
                var liveIds=new HashSet<string>(entries.Values.Select(e=>e.Id),StringComparer.Ordinal);
                foreach(var queued in packingQueue.Keys.Where(id=>!liveIds.Contains(id)).ToArray())packingQueue.Remove(queued); known=applied; heads=new(applied); foreach(var c in commits.Values.Where(c=>applied.Contains(c.Id)))heads.ExceptWith(c.Parents);
                if(repairedIdentity)FlushLocal();
                replayedCommits=remaining.Count==0&&!repairedIdentity?new(applied,StringComparer.Ordinal):null;
            }
            else replayedCommits=null;
            }

                if(syncChanged)SaveJournal();
            }
        }
        finally{publicationWorker.Release();}
    }
    public Task SetPinnedAsync(string path,bool keepOffline,CancellationToken cancellationToken=default)
    {
        lock(gate)
        {
            Check(); path=VaultPath.Normalize(path); var selected=path==""?entries.Values.ToArray():new[]{Find(path)}.Concat(entries.Where(p=>p.Key.StartsWith(path+"/",StringComparison.OrdinalIgnoreCase)).Select(p=>p.Value)).ToArray();
            if(keepOffline) { foreach(var e in selected) foreach(var record in AllRecords(e)) { cancellationToken.ThrowIfCancellationRequested(); VerifyRecord(record,Math.Max(e.ChunkSize,e.OverlaySize),cancellationToken); } foreach(var e in selected)pinned.Add(e.Id); if(path=="")pinned.Add(config.VaultId); }
            else { foreach(var e in selected)pinned.Remove(e.Id); if(path=="")pinned.Remove(config.VaultId); }
            SaveJournal(); return Task.CompletedTask;
        }
    }
    public async Task ResplitAsync(string path,long newPartSize,CancellationToken cancellationToken=default)
    {
        await PackAsync(path,newPartSize,cancellationToken).ConfigureAwait(false);
        await FlushAsync(cancellationToken).ConfigureAwait(false);
    }
    private void Repack(Entry e,long newPartSize,CancellationToken token,Action<long>? progress=null)
    {
        RequireAvailable(AllRecords(e)); var chunkSize=ChunkBytes(newPartSize); var targetChunks=new SortedSet<long>();
        foreach(var range in e.Records.Keys.Select(index=>(Start:checked(index*e.ChunkSize),Size:e.ChunkSize,Limit:e.BaseLength??e.Length)).Concat(e.Overlays.Keys.Select(index=>(Start:checked(index*e.OverlaySize),Size:e.OverlaySize,Limit:e.Length))))
        {
            var start=range.Start; var end=start>=range.Limit?start:start+Math.Min(range.Size,range.Limit-start); if(start>=end)continue;
            for(var target=start/chunkSize;target<=(end-1)/chunkSize;target++)targetChunks.Add(target);
        }
        var records=new Dictionary<long,RecordRef>();
        { using var writer=new PartWriter(this,newPartSize); foreach(var index in targetChunks) { token.ThrowIfCancellationRequested(); var offset=index*chunkSize; var buffer=new byte[(int)Math.Min(chunkSize,e.Length-offset)]; try { Read(e,offset,buffer,token); records[index]=writer.Add(buffer); progress?.Invoke(Math.Min(e.Length,offset+buffer.Length)); } finally { CryptographicOperations.ZeroMemory(buffer); } } writer.Finish(); }
        e.Records=records; e.Overlays.Clear();e.OverlaySize=0;e.BaseLength=null; e.ChunkSize=chunkSize; e.PartSize=newPartSize;
    }
    /// <summary>Evicts safe ciphertext referenced by an entry or subtree, preserving unrelated and shared content.</summary>
    public long EvictEntryCache(string path)
    {
        lock(gate)
        {
            Check(); path=VaultPath.Normalize(path); if(path!="")Find(path);
            VaultCrypto.ValidatePhysicalPath(source); VaultCrypto.ValidatePhysicalPath(Path.Combine(cache,"parts"));
            sourceAvailable=Directory.Exists(source); if(!sourceAvailable)return 0;

            var selected=entries.Where(p=>path=="" || p.Key.Equals(path,StringComparison.OrdinalIgnoreCase) || p.Key.StartsWith(path+"/",StringComparison.OrdinalIgnoreCase)).ToArray();
            var selectedPaths=selected.Select(p=>p.Key).ToHashSet(StringComparer.OrdinalIgnoreCase);
            var candidates=selected.SelectMany(p=>AllRecords(p.Value)).Select(r=>r.Part).ToHashSet(StringComparer.Ordinal);
            var protectedParts=new HashSet<string>(StringComparer.Ordinal);
            var cleanVersions=baseline.Values.Select(e=>e.Version).ToHashSet(StringComparer.Ordinal);
            foreach(var pair in entries)
                if(!selectedPaths.Contains(pair.Key) || IsPinned(pair.Key,pair.Value) || open.ContainsKey(pair.Value.Id) || !cleanVersions.Contains(pair.Value.Version))
                    protectedParts.UnionWith(AllRecords(pair.Value).Select(r=>r.Part));
            foreach(var orphan in orphans.Values)protectedParts.UnionWith(AllRecords(orphan).Select(r=>r.Part));
            foreach(var snapshot in readSnapshots.Values)protectedParts.UnionWith(AllRecords(snapshot).Select(r=>r.Part));
            protectedParts.UnionWith(publicationParts);
            foreach(var snapshot in encryptedSnapshotParts.Values)protectedParts.UnionWith(snapshot);
            foreach(var id in pending)protectedParts.UnionWith(Parts(ReadMetadata<Commit>(ObjectPath(cache,"commits",id),"commit",id)));
            candidates.ExceptWith(protectedParts);

            // A failure during source verification leaves the cache intact.
            var eligible=new List<(string Path,long Length)>();
            try
            {
                foreach(var id in candidates.Order(StringComparer.Ordinal))
                {
                    var local=ObjectPath(cache,"parts",id); var remote=ObjectPath(source,"parts",id);
                    if(!File.Exists(local))continue;
                    // Evict only when another authenticated copy exists: main, or a connected split location.
                    if(File.Exists(remote))VerifyPart(remote,id); else if(VerifiedFolderCopy(id) is null)continue;
                    eligible.Add((local,new FileInfo(local).Length));
                }
            }
            catch(Exception ex) when(ex is IOException or UnauthorizedAccessException)
            {
                sourceAvailable=Directory.Exists(source); lastError=ex.Message; return 0;
            }
            long removed=0;
            foreach(var part in eligible) { VaultCrypto.ValidatePhysicalPath(part.Path); File.Delete(part.Path); removed=checked(removed+part.Length); }
            return removed;
        }
    }

    /// <summary>Evicts only published, closed, unpinned content. Cloud objects are never garbage-collected.</summary>
    public long EvictCache(long desiredBytes)
    {
        lock(gate)
        {
            Check(); if(desiredBytes<0)throw new ArgumentOutOfRangeException(nameof(desiredBytes)); var protectedParts=new HashSet<string>();
            foreach(var pair in entries)if(IsPinned(pair.Key,pair.Value)||open.ContainsKey(pair.Value.Id)||!baseline.Values.Any(b=>b.Version==pair.Value.Version))protectedParts.UnionWith(AllRecords(pair.Value).Select(r=>r.Part));
            foreach(var e in orphans.Values)protectedParts.UnionWith(AllRecords(e).Select(r=>r.Part));
            foreach(var snapshot in readSnapshots.Values)protectedParts.UnionWith(AllRecords(snapshot).Select(r=>r.Part));
            protectedParts.UnionWith(publicationParts);
            foreach(var snapshot in encryptedSnapshotParts.Values)protectedParts.UnionWith(snapshot);
            foreach(var id in pending)protectedParts.UnionWith(Parts(ReadMetadata<Commit>(ObjectPath(cache,"commits",id),"commit",id)));
            VaultCrypto.ValidatePhysicalPath(Path.Combine(cache,"parts")); long removed=0; foreach(var path in Directory.EnumerateFiles(Path.Combine(cache,"parts"),"*.mfe")) { if(removed>=desiredBytes)break; var id=Path.GetFileNameWithoutExtension(path); if(protectedParts.Contains(id)||!sourceAvailable)continue; if(File.Exists(ObjectPath(source,"parts",id)))VerifyPart(ObjectPath(source,"parts",id),id); else if(VerifiedFolderCopy(id) is null)continue; var size=new FileInfo(path).Length;File.Delete(path);removed+=size; } return removed;
        }
    }
    public void Dispose() { lock(gate) { if(disposed)return; try { foreach(var id in openParts.Keys.ToArray())TrySealOpenPart(id); FlushLocal(); } finally { disposed=true;CancelBackground(); if(activeStorageOperations==0)CryptographicOperations.ZeroMemory(key); } } }
}
