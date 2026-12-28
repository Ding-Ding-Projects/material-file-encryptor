using Fsp;
using Fsp.Interop;
using MaterialFileEncryptor.Core;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Principal;
using FsInfo = Fsp.Interop.FileInfo;

namespace MaterialFileEncryptor.Host;

// WinFsp's kernel driver enforces share modes and byte-range locks. File nodes use
// stable encrypted-entry identities so replacement and deletion retain open data.
internal sealed class VaultFileSystem : FileSystemBase
{
    private sealed record Node(string Id);
    private sealed class Handle(IDisposable lease, int processId)
    {
        public IDisposable Lease { get; } = lease;
        public int ProcessId { get; } = processId;
        // A copy arrives as thousands of write calls; the activity history records the edit once for the handle.
        public bool EditRecorded { get; set; }
        public bool Closed { get; set; }
    }
    private readonly HashSet<Handle> openHandles = new();
    private readonly VaultEngine vault;
    private readonly object gate;
    private readonly byte[] security;
    private readonly Dictionary<string, Node> nodes = new(StringComparer.Ordinal);
    private readonly Dictionary<string,bool> pendingDeletes = new(StringComparer.Ordinal);
    private readonly Dictionary<string,bool> requestedDeleteModes = new(StringComparer.Ordinal);
    private readonly HashSet<string> batchDeleteFailures = new(StringComparer.Ordinal);
    private int activeHandles, activeIo;
    private readonly string cacheVolumeRoot;
    private bool stopping, batchDeleteRunning;
    public string? LastError { get; private set; }
    public int ActiveIo { get { lock (gate) return activeIo; } }
    public int ActiveIoSnapshot => Volatile.Read(ref activeIo);
    public int ActiveHandles { get { lock (gate) return activeHandles; } }
    public int ActiveHandlesSnapshot => Volatile.Read(ref activeHandles);

    private readonly string volumeLabel;

    public VaultFileSystem(VaultEngine vault, object gate) : this(vault, gate, "Material Files") { }

    public VaultFileSystem(VaultEngine vault, object gate, string volumeLabel)
    {
        this.volumeLabel = volumeLabel;
        this.vault = vault;
        this.gate = gate;
        cacheVolumeRoot = System.IO.Path.GetPathRoot(vault.CacheRoot) ?? throw new InvalidOperationException("Cache volume root is unavailable.");
        string sid = WindowsIdentity.GetCurrent().User?.Value ?? throw new InvalidOperationException("Windows user identity is unavailable.");
        var descriptor = new RawSecurityDescriptor($"O:{sid}G:{sid}D:P(A;;FA;;;SY)(A;;FA;;;{sid})");
        security = new byte[descriptor.BinaryLength];
        descriptor.GetBinaryForm(security, 0);
    }

    public override int Init(object hostObject)
    {
        var host = (FileSystemHost)hostObject;
        host.SectorSize = 512;
        host.SectorsPerAllocationUnit = 8;
        host.VolumeCreationTime = (ulong)DateTime.UtcNow.ToFileTimeUtc();
        host.VolumeSerialNumber = 0x4D464531;
        host.CaseSensitiveSearch = false;
        host.CasePreservedNames = true;
        host.UnicodeOnDisk = true;
        host.PersistentAcls = false;
        host.NamedStreams = false;
        host.ReparsePoints = false;
        // Stable entry leases support Windows' extended rename/delete requests.
        // Legacy MoveFileEx still obeys the kernel's open-handle restrictions.
        host.SupportsPosixUnlinkRename = true;
        host.FileInfoTimeout = 0;
        host.FlushAndPurgeOnCleanup = true;
        host.PostCleanupWhenModifiedOnly = false;
        host.PostDispositionWhenNecessaryOnly = true;
        host.PassQueryDirectoryFileName = true;
        host.FileSystemName = "MaterialVault";
        return STATUS_SUCCESS;
    }

    // Called while the controller owns gate. Reject further opens before stopping
    // the dispatcher, but never wait for dispatcher threads while gate is held.
    public bool BeginUnmount()
    {
        lock (gate)
        {
            if (activeHandles != 0 || activeIo != 0 || batchDeleteRunning) return false;
            RecoverPending();
            stopping = true;
            LastError = null;
            return true;
        }
    }
    public bool BeginForceUnmount()
    {
        lock (gate)
        {
            // Cleanup can precede Close while a mapped view still owns the file
            // descriptor. A gap between callbacks is not permission to detach.
            if (activeHandles != 0 || activeIo != 0 || batchDeleteRunning) return false;
            stopping = true;
            return true;
        }
    }
    // Force lock: after the controller has cancelled and drained its own work, the
    // descriptors other programs still hold are released here. Each lease is
    // disposed before the engine is, and a late Close for a released descriptor
    // does nothing. Only in-flight filesystem I/O can still veto the release.
    public bool BeginForcedRelease(out int released)
    {
        lock (gate)
        {
            released = 0;
            if (activeIo != 0 || batchDeleteRunning) return false;
            stopping = true;
            foreach (var handle in openHandles.ToArray())
            {
                if (handle.Closed) continue;
                try { handle.Lease.Dispose(); }
                catch { LastError = "A file close could not complete. Retry sync before locking."; }
                handle.Closed = true; ++released;
            }
            openHandles.Clear();
            activeHandles = 0;
            RecoverPending();
            return true;
        }
    }
    public readonly record struct HolderSummary(int Handles, int ActiveIo, int Explorer, int Search, int Security, int Application, int Other);
    // Names only the kind of program holding a descriptor. Executable names are
    // matched against a fixed list and are never stored, logged or returned, and
    // no file or folder name is involved.
    public HolderSummary DescribeHolders()
    {
        int[] processes;
        int handles, io;
        lock (gate)
        {
            handles = activeHandles; io = activeIo;
            processes = openHandles.Where(handle => !handle.Closed).Select(handle => handle.ProcessId).ToArray();
        }
        int explorer = 0, search = 0, security = 0, application = 0, other = 0;
        foreach (int pid in processes)
        {
            switch (ClassifyProcess(pid))
            {
                case "explorer": ++explorer; break;
                case "search": ++search; break;
                case "security": ++security; break;
                case "application": ++application; break;
                default: ++other; break;
            }
        }
        return new HolderSummary(handles, io, explorer, search, security, application, other);
    }
    internal static string ClassifyProcess(int pid)
    {
        if (pid <= 0) return "other";
        if (pid == Environment.ProcessId) return "application";
        try
        {
            using var process = System.Diagnostics.Process.GetProcessById(pid);
            return process.ProcessName.ToLowerInvariant() switch
            {
                "explorer" => "explorer",
                "searchindexer" or "searchprotocolhost" or "searchfilterhost" => "search",
                "msmpeng" or "nissrv" or "mpcmdrun" => "security",
                "material file encryptor" or "materialfileencryptor" => "application",
                _ => "other"
            };
        }
        catch { return "other"; }
    }
    // The requesting process is only readable from inside a WinFsp dispatcher
    // callback; outside one the native call faults. The controller enables this
    // for a mounted adapter only, so directly driven instances record no process.
    public bool RecordRequestingProcess { get; set; }
    private int RequestingProcessId()
    {
        if (!RecordRequestingProcess) return 0;
        try { return GetOperationProcessId(); }
        catch { return 0; }
    }
    public void CancelUnmount() { lock (gate) stopping = false; }
    public void RecoverPending()
    {
        lock (gate)
        {
            foreach (var pending in pendingDeletes)
            {
                try { vault.DeleteById(pending.Key,false,pending.Value); }
                catch (FileNotFoundException) { /* Deletion already reached the namespace. */ }
            }
            Durable();
            pendingDeletes.Clear();
        }
    }
    public IReadOnlyList<string> DeleteManyById(IReadOnlyList<string> ids,bool skipRecycleBin,string driveRoot)
    {
        ArgumentNullException.ThrowIfNull(ids);
        if(ids.Count is <1 or >1000||ids.Any(string.IsNullOrWhiteSpace)||ids.Distinct(StringComparer.Ordinal).Count()!=ids.Count)
            throw new ArgumentException("Choose between one and 1000 unique files.");
        var candidates=new List<(string Id,string Path)>();var failed=new List<string>();
        var ownsBatch=false;
        try
        {
            lock(gate)
            {
                if(stopping)throw new IOException("The drive is unmounting.");
                if(batchDeleteRunning)throw new IOException("Another batch deletion is already running.");
                batchDeleteRunning=true;
                ownsBatch=true;
                batchDeleteFailures.Clear();
                LastError=null;
                var entries=vault.GetInfoByIds(ids,includePartCount:false);
                foreach(string id in ids)
                {
                    try
                    {
                        if(!entries.TryGetValue(id,out var entry))throw new FileNotFoundException("Vault handle was not found.",id);
                        if(entry.IsDirectory||entry.Path.Length==0)throw new IOException("Select a current file.");
                        if((entry.Attributes&(uint)FileAttributes.ReadOnly)!=0)throw new UnauthorizedAccessException("The selected file is read-only.");
                        requestedDeleteModes[id]=!skipRecycleBin;
                        candidates.Add((id,entry.Path));
                    }
                    catch(Exception error) when(error is FileNotFoundException or IOException or ArgumentException or UnauthorizedAccessException)
                    {
                        failed.Add(id);
                    }
                }
            }
            System.Threading.Tasks.Parallel.ForEach(candidates,new ParallelOptions { MaxDegreeOfParallelism=4 },candidate=>
            {
                try
                {
                    string path=Path.Combine(driveRoot,candidate.Path.Replace('/',Path.DirectorySeparatorChar));
                    File.Delete(path);
                }
                catch(Exception error) when(error is IOException or ArgumentException or UnauthorizedAccessException)
                {
                    lock(gate)
                    {
                        requestedDeleteModes.Remove(candidate.Id);
                        batchDeleteFailures.Add(candidate.Id);
                    }
                }
            });
            lock(gate)
            {
                try { Durable(); }
                catch(Exception)
                {
                    LastError="A file cleanup could not be saved. Keep the drive unlocked and retry sync.";
                    batchDeleteFailures.UnionWith(ids);
                }
                var candidatesById=candidates.ToDictionary(item=>item.Id,StringComparer.Ordinal);
                foreach(string id in ids)
                {
                    requestedDeleteModes.Remove(id);
                    if(!candidatesById.TryGetValue(id,out var candidate))continue;
                    if(vault.GetInfo(candidate.Path) is not null)
                    {
                        batchDeleteFailures.Add(id);
                    }
                    else if(LastError is null)pendingDeletes.Remove(id);
                }
                var reported=new HashSet<string>(failed,StringComparer.Ordinal);
                failed.AddRange(batchDeleteFailures.Where(reported.Add));
            }
            return failed;
        }
        finally
        {
            if(ownsBatch)lock(gate)
            {
                foreach(string id in ids)requestedDeleteModes.Remove(id);
                batchDeleteRunning=false;
                batchDeleteFailures.Clear();
            }
        }
    }
    private void Durable() { vault.FlushLocalOnly(); LastError = null; }
    private static string PathOf(string name) => VaultPath.Normalize(name);
    private VaultEntryInfo Info(object node) => InfoById(((Node)node).Id);
    // WinFsp file information has no encrypted part count. Counting all parts on
    // each I/O callback makes sequential copies increasingly expensive.
    private VaultEntryInfo InfoById(string id) => vault.GetInfoById(id,includePartCount:false);
    private Node NodeFor(VaultEntryInfo info)
    {
        if (!nodes.TryGetValue(info.EntryId, out var node)) nodes[info.EntryId] = node = new Node(info.EntryId);
        return node;
    }
    private static FsInfo ToInfo(VaultEntryInfo info)
    {
        byte[] hash = SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(info.EntryId));
        return new FsInfo
        {
            FileAttributes = (info.Attributes & ~(uint)FileAttributes.Directory) | (uint)(info.IsDirectory ? FileAttributes.Directory : FileAttributes.Archive),
            FileSize = (ulong)info.Length,
            AllocationSize = ((ulong)info.Length + 4095) / 4096 * 4096,
            CreationTime = (ulong)info.CreatedUtc.UtcDateTime.ToFileTimeUtc(),
            LastAccessTime = (ulong)info.ModifiedUtc.UtcDateTime.ToFileTimeUtc(),
            LastWriteTime = (ulong)info.ModifiedUtc.UtcDateTime.ToFileTimeUtc(),
            ChangeTime = (ulong)info.ModifiedUtc.UtcDateTime.ToFileTimeUtc(),
            IndexNumber = BitConverter.ToUInt64(hash)
        };
    }
    public override int ExceptionHandler(Exception ex)
    {
        LastError = "The encrypted filesystem operation failed. Retry after checking storage availability.";
        return ex switch
        {
            FileNotFoundException => STATUS_OBJECT_NAME_NOT_FOUND,
            DirectoryNotFoundException => STATUS_OBJECT_PATH_NOT_FOUND,
            UnauthorizedAccessException => STATUS_ACCESS_DENIED,
            ArgumentException or OverflowException => STATUS_INVALID_PARAMETER,
            OutOfMemoryException => STATUS_INSUFFICIENT_RESOURCES,
            _ => STATUS_UNEXPECTED_IO_ERROR
        };
    }
    public override int GetVolumeInfo(out VolumeInfo info)
    {
        info = default;
        // Capacity is bounded by backing storage; Windows gets the local cache's
        // free capacity since dirty writes must first be durable there.
        try
        {
            var drive = new DriveInfo(cacheVolumeRoot);
            info.TotalSize = (ulong)drive.TotalSize;
            info.FreeSize = (ulong)drive.AvailableFreeSpace;
        }
        catch { return STATUS_DEVICE_NOT_READY; }
        info.SetVolumeLabel(volumeLabel);
        return STATUS_SUCCESS;
    }
    public override int GetSecurityByName(string name, out uint attributes, ref byte[] descriptor)
    {
        lock (gate)
        {
            if (stopping) { attributes = 0; return STATUS_DEVICE_NOT_READY; }
            var info = vault.GetInfo(PathOf(name));
            attributes = info is null ? 0 : ToInfo(info).FileAttributes;
            if (info is null) return STATUS_OBJECT_NAME_NOT_FOUND;
            if (descriptor is not null) descriptor = security;
            return STATUS_SUCCESS;
        }
    }
    public override int Create(string name, uint options, uint access, uint attributes, byte[] descriptor, ulong allocationSize,
        out object node, out object fileDesc, out FsInfo info, out string normalizedName)
    {
        lock (gate)
        {
            node = fileDesc = null!; info = default; normalizedName = null!;
            if (stopping) return STATUS_DEVICE_NOT_READY;
            string path = PathOf(name);
            if (vault.GetInfo(path) is not null) return STATUS_OBJECT_NAME_COLLISION;
            if ((options & FILE_DIRECTORY_FILE) != 0) vault.CreateDirectory(path); else vault.CreateFile(path);
            vault.SetBasicInfo(path, attributes, null, null);
            Durable();
            return Open(name, options, access, out node, out fileDesc, out info, out normalizedName);
        }
    }
    public override int Open(string name, uint options, uint access, out object node, out object fileDesc, out FsInfo info, out string normalizedName)
    {
        lock (gate)
        {
            node = fileDesc = null!; info = default; normalizedName = null!;
            if (stopping) return STATUS_DEVICE_NOT_READY;
            var entry = vault.GetInfo(PathOf(name));
            if (entry is null) return STATUS_OBJECT_NAME_NOT_FOUND;
            if (entry.IsDirectory && (options & FILE_NON_DIRECTORY_FILE) != 0) return STATUS_FILE_IS_A_DIRECTORY;
            if (!entry.IsDirectory && (options & FILE_DIRECTORY_FILE) != 0) return STATUS_NOT_A_DIRECTORY;
            node = NodeFor(entry);
            var opened = new Handle((access & (0x00000002u|0x00000004u|0x40000000u|0x10000000u))!=0 ? vault.AcquireWriterById(entry.EntryId) : vault.AcquireOpenById(entry.EntryId), RequestingProcessId());
            fileDesc = opened; openHandles.Add(opened);
            ++activeHandles;
            info = ToInfo(entry);
            normalizedName = "\\" + entry.Path.Replace('/', '\\');
            return STATUS_SUCCESS;
        }
    }
    public override int Overwrite(object node, object desc, uint attributes, bool replaceAttributes, ulong allocationSize, out FsInfo info)
    {
        FsInfo completedInfo = default;
        int result = WithHydration(node, desc,
            id => vault.PrepareSetLengthAsync(id, 0).GetAwaiter().GetResult(),
            id =>
            {
                var entry = InfoById(id);
                vault.SetLengthById(id, 0);
                vault.SetBasicInfoById(id, replaceAttributes ? attributes : entry.Attributes | attributes, null, null);
                Durable(); completedInfo = ToInfo(InfoById(id)); return STATUS_SUCCESS;
            });
        info = completedInfo; return result;
    }
    private int WithHydration(object node, object desc, Action<string> prepare, Func<string, int> operation)
    {
        string id;
        IDisposable lease;
        lock (gate)
        {
            if (stopping || ((Handle)desc).Closed) return STATUS_DEVICE_NOT_READY;
            id = ((Node)node).Id;
            lease = vault.AcquireOpenById(id);
            ++activeIo;
        }
        try
        {
            for (int attempt = 0; attempt < 3; attempt++)
            {
                // Process startup can query this mounted volume. Neither the
                // callback lock nor the core lock is held during preparation.
                prepare(id);
                lock (gate)
                {
                    if (stopping || ((Handle)desc).Closed) return STATUS_DEVICE_NOT_READY;
                    try { return operation(id); }
                    catch (VaultHydrationRequiredException) when (attempt < 2) { }
                }
            }
            throw new IOException("Encrypted entry changed repeatedly during retrieval. Retry the operation.");
        }
        finally { lock (gate) { try { lease.Dispose(); } finally { --activeIo; } } }
    }
    public override unsafe int Read(object node, object desc, IntPtr buffer, ulong offset, uint length, out uint transferred)
    {
        uint completed = 0;
        int result = WithHydration(node, desc,
            id => vault.PrepareReadRangeAsync(id, checked((long)offset), checked((int)length)).GetAwaiter().GetResult(),
            id =>
            {
                var entry = InfoById(id);
                if (entry.IsDirectory) return STATUS_FILE_IS_A_DIRECTORY;
                if (offset >= (ulong)entry.Length) return STATUS_END_OF_FILE;
                int count = checked((int)Math.Min((ulong)length, (ulong)entry.Length - offset));
                completed = checked((uint)vault.ReadRangeById(id, checked((long)offset), new Span<byte>((void*)buffer, count)));
                return STATUS_SUCCESS;
            });
        transferred = completed; return result;
    }
    public override unsafe int Write(object node, object desc, IntPtr buffer, ulong offset, uint length, bool append, bool constrained, out uint transferred, out FsInfo info)
    {
        uint completed = 0; FsInfo completedInfo = default;
        int result = WithHydration(node, desc,
            id =>
            {
                var entry = InfoById(id);
                long start = append ? entry.Length : checked((long)offset);
                int count = checked((int)(constrained ? Math.Max(0, Math.Min((long)length, entry.Length - start)) : length));
                vault.PrepareWriteRangeAsync(id, start, count).GetAwaiter().GetResult();
            },
            id =>
            {
                var entry = InfoById(id);
                if (entry.IsDirectory) return STATUS_FILE_IS_A_DIRECTORY;
                ulong start = append ? (ulong)entry.Length : offset;
                if (constrained && start >= (ulong)entry.Length) { completedInfo = ToInfo(entry); return STATUS_SUCCESS; }
                int count = checked((int)(constrained ? Math.Min((ulong)length, (ulong)entry.Length - start) : length));
                vault.WriteRangeById(id, checked((long)start), new ReadOnlySpan<byte>((void*)buffer, count));
                var handle = (Handle)desc;
                if (count != 0 && !handle.EditRecorded) { vault.RecordActivity(id, "edit", entry.Path); handle.EditRecorded = true; }
                Durable(); completed = (uint)count; completedInfo = ToInfo(InfoById(id)); return STATUS_SUCCESS;
            });
        transferred = completed; info = completedInfo; return result;
    }
    public override int Flush(object node, object desc, out FsInfo info)
    {
        lock (gate) { info = default; if (stopping) return STATUS_DEVICE_NOT_READY; Durable(); info = node is null ? default : ToInfo(Info(node)); return STATUS_SUCCESS; }
    }
    public override int GetFileInfo(object node, object desc, out FsInfo info)
    {
        lock (gate) { info = default; if (stopping) return STATUS_DEVICE_NOT_READY; info = ToInfo(Info(node)); return STATUS_SUCCESS; }
    }
    public override int SetFileSize(object node, object desc, ulong size, bool allocation, out FsInfo info)
    {
        FsInfo completedInfo = default;
        int result = WithHydration(node, desc,
            id => { if (!allocation || size < (ulong)InfoById(id).Length) vault.PrepareSetLengthAsync(id, checked((long)size)).GetAwaiter().GetResult(); },
            id =>
            {
                var entry = InfoById(id);
                if (!allocation || size < (ulong)entry.Length) vault.SetLengthById(id, checked((long)size));
                Durable(); completedInfo = ToInfo(InfoById(id)); return STATUS_SUCCESS;
            });
        info = completedInfo; return result;
    }
    public override int SetBasicInfo(object node, object desc, uint attributes, ulong creation, ulong access, ulong modified, ulong change, out FsInfo info)
    {
        lock (gate)
        {
            info = default;
            if (stopping) return STATUS_DEVICE_NOT_READY;
            var entry = Info(node);
            vault.SetBasicInfoById(entry.EntryId, attributes == uint.MaxValue ? null : attributes,
                creation == 0 ? null : new DateTimeOffset(DateTime.FromFileTimeUtc(checked((long)creation))),
                modified == 0 ? null : new DateTimeOffset(DateTime.FromFileTimeUtc(checked((long)modified))));
            Durable(); info = ToInfo(Info(node)); return STATUS_SUCCESS;
        }
    }
    public override int CanDelete(object node, object desc, string name)
    {
        lock (gate)
        {
            if (stopping) return STATUS_DEVICE_NOT_READY;
            var entry = Info(node);
            if (entry.Path.Length == 0) return STATUS_ACCESS_DENIED;
            if (entry.IsDirectory && vault.Enumerate(entry.Path).Count != 0) return STATUS_DIRECTORY_NOT_EMPTY;
            return STATUS_SUCCESS;
        }
    }
    public override int Rename(object node, object desc, string oldName, string newName, bool replace)
    {
        lock (gate)
        {
            if (stopping) return STATUS_DEVICE_NOT_READY;
            string source = Info(node).Path, destination = PathOf(newName);
            if (source.Length == 0) return STATUS_ACCESS_DENIED;
            var target = vault.GetInfo(destination);
            if (target is not null && target.EntryId != ((Node)node).Id)
            {
                if (!replace) return STATUS_OBJECT_NAME_COLLISION;
                if (target.IsDirectory) return STATUS_ACCESS_DENIED;
            }
            vault.Rename(source, destination, replace);
            vault.RecordActivity(((Node)node).Id, "rename", destination);
            Durable(); return STATUS_SUCCESS;
        }
    }
    public override void Cleanup(object node, object desc, string name, uint flags)
    {
        lock (gate)
        {
            try
            {
                if (!stopping && (flags & CleanupDelete) != 0)
                {
                    string id=((Node)node).Id;
                    bool batched=requestedDeleteModes.TryGetValue(id,out var recycle);
                    if(!batched)recycle=true;
                    pendingDeletes[id]=recycle;
                    vault.DeleteById(id,false,recycle);
                    if(!batched)
                    {
                        Durable();
                        pendingDeletes.Remove(id);
                        requestedDeleteModes.Remove(id);
                    }
                }
            }
            catch
            {
                string id=((Node)node).Id;
                if(requestedDeleteModes.ContainsKey(id))batchDeleteFailures.Add(id);
                else LastError = "A file cleanup could not be saved. Keep the drive unlocked and retry sync.";
            }
            // Close retains the descriptor lease for outstanding mapped views.
        }
    }
    public override void Close(object node, object desc)
    {
        lock (gate)
        {
            var handle = (Handle)desc;
            // A descriptor released by a forced lock was already disposed and counted.
            if (handle.Closed) return;
            try { handle.Lease.Dispose(); }
            catch { LastError = "A file close could not complete. Retry sync before locking."; }
            finally { handle.Closed = true; openHandles.Remove(handle); --activeHandles; }
        }
    }
    public override int GetSecurity(object node, object desc, ref byte[] descriptor) { descriptor = security; return STATUS_SUCCESS; }
    public override int SetSecurity(object node, object desc, AccessControlSections sections, byte[] descriptor) => STATUS_ACCESS_DENIED;
    public override bool ReadDirectoryEntry(object node, object desc, string pattern, string marker, ref object context, out string name, out FsInfo info)
    {
        lock (gate)
        {
            if (stopping) { name = null!; info = default; return false; }
            if (context is not IEnumerator<VaultEntryInfo> iterator)
            {
                var parent = Info(node);
                if (parent.Path.Length == 0 && parent.EntryId != vault.VaultId) { name = null!; info = default; return false; }
                var entries = vault.Enumerate(parent.Path).OrderBy(x => x.Name, StringComparer.OrdinalIgnoreCase);
                iterator = entries.Where(x => marker is null || StringComparer.OrdinalIgnoreCase.Compare(x.Name, marker) > 0).GetEnumerator();
                context = iterator;
            }
            if (iterator.MoveNext()) { name = iterator.Current.Name; info = ToInfo(iterator.Current); return true; }
            iterator.Dispose(); name = null!; info = default; return false;
        }
    }
    public override int GetDirInfoByName(object node, object desc, string name, out string normalizedName, out FsInfo info)
    {
        lock (gate)
        {
            if (stopping) { normalizedName = null!; info = default; return STATUS_DEVICE_NOT_READY; }
            var parent = Info(node);
            if (parent.Path.Length == 0 && parent.EntryId != vault.VaultId) { normalizedName = null!; info = default; return STATUS_OBJECT_NAME_NOT_FOUND; }
            var entry = vault.GetInfo(parent.Path.Length == 0 ? PathOf(name) : parent.Path + "/" + PathOf(name));
            normalizedName = entry?.Name!; info = entry is null ? default : ToInfo(entry);
            return entry is null ? STATUS_OBJECT_NAME_NOT_FOUND : STATUS_SUCCESS;
        }
    }
}
