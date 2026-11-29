namespace MaterialFileEncryptor.Core;

/// <summary>What <see cref="VaultEngine.ClearUnfinishedCopiesAsync"/> would delete. The token names exactly these files.</summary>
public sealed record VaultUnfinishedCopies(string Token,int Files,long Bytes);
public sealed record VaultClearedCopies(int Files,long Bytes,int Kept);

/// <summary>
/// Unfinished copies are cache files that nothing uses and nothing else holds, left behind by an interrupted or failed
/// rewrite. A file qualifies only when no current, published, open, pending or historical entry refers to it, no
/// storage folder, split storage location or remote holds it, and it was written before the drive was opened this time.
/// Nothing is deleted without a preview and the matching token.
/// </summary>
public sealed partial class VaultEngine
{
    private readonly DateTime openedUtc=DateTime.UtcNow;
    private (string Token,HashSet<string> Names)? unfinishedPreview;
    // Parts this session wrote, including ones an unfinished import or packing pass has not referenced yet. This
    // protects them even if the clock moves backwards.
    private readonly System.Collections.Concurrent.ConcurrentDictionary<string,byte> createdParts=new(StringComparer.OrdinalIgnoreCase);
    private bool WrittenNow(string name) => createdParts.ContainsKey(name.Split('.')[0]);
    internal Action? ClearCopiesTestPoint { get; set; }

    public Task<VaultUnfinishedCopies> PreviewUnfinishedCopiesAsync(CancellationToken cancellationToken=default) => WithQuietStorage(()=>
    {
        var found=FindUnfinishedCopies(cancellationToken);
        var token=Guid.NewGuid().ToString("N");
        lock(gate)unfinishedPreview=(token,found.Select(file=>file.Name).ToHashSet(StringComparer.OrdinalIgnoreCase));
        return new VaultUnfinishedCopies(token,found.Count,found.Sum(file=>file.Length));
    },cancellationToken);

    /// <summary>Permanently deletes the previewed files that still qualify. Safe to interrupt and to run again.</summary>
    public Task<VaultClearedCopies> ClearUnfinishedCopiesAsync(string token,CancellationToken cancellationToken=default) => WithQuietStorage(()=>
    {
        HashSet<string> previewed;
        lock(gate)
        {
            if(unfinishedPreview is not {} preview||preview.Token!=token)throw new InvalidOperationException("Preview the unfinished copies again before clearing them.");
            previewed=preview.Names;unfinishedPreview=null;
        }
        var found=FindUnfinishedCopies(cancellationToken).Where(file=>previewed.Contains(file.Name)).ToArray();
        int files=0;long bytes=0;
        foreach(var file in found)
        {
            cancellationToken.ThrowIfCancellationRequested();ClearCopiesTestPoint?.Invoke();
            lock(gate)
            {
                Check();
                // Entries can change while earlier files are deleted, so each one is checked again.
                if(WrittenNow(file.Name)||PartIdOf(file.Name) is {} id&&HeldInMemory().Contains(id))continue;
                try
                {
                    VaultCrypto.ValidatePhysicalPath(file.FullName);
                    var length=file.Length;File.Delete(file.FullName);files++;bytes+=length;
                }
                catch(Exception error)when(error is IOException or UnauthorizedAccessException){}
            }
        }
        return new VaultClearedCopies(files,bytes,previewed.Count-files);
    },cancellationToken);

    // Packing writes parts before it adopts them, and publication copies and replays history; neither may run meanwhile.
    private async Task<T> WithQuietStorage<T>(Func<T> work,CancellationToken token)
    {
        using var lifetime=AcquireStorageOperation();
        const string busy="The drive is packing or synchronizing. Try again when it has finished.";
        if(!await packingWorker.WaitAsync(0,token).ConfigureAwait(false))throw new InvalidOperationException(busy);
        try
        {
            if(!await publicationWorker.WaitAsync(0,token).ConfigureAwait(false))throw new InvalidOperationException(busy);
            try{return await Task.Run(work,token).ConfigureAwait(false);}
            finally{publicationWorker.Release();}
        }
        finally{packingWorker.Release();}
    }
    private static string? PartIdOf(string name)
    {
        if(!name.EndsWith(".mfe",StringComparison.OrdinalIgnoreCase))return null;
        var id=name[..^4];return id.Length is 32 or 64&&id.All(Uri.IsHexDigit)?id:null;
    }
    // Call while holding the gate.
    private HashSet<string> HeldInMemory()
    {
        var held=entries.Values.Concat(baseline.Values).Concat(orphans.Values).Concat(readSnapshots.Values).Concat(pendingVersions.Select(v=>v.Value))
            .SelectMany(AllRecords).Select(r=>r.Part).ToHashSet(StringComparer.OrdinalIgnoreCase);
        held.UnionWith(publicationParts);
        foreach(var snapshot in encryptedSnapshotParts.Values)held.UnionWith(snapshot);
        return held;
    }
    private List<FileInfo> FindUnfinishedCopies(CancellationToken token)
    {
        VaultCrypto.ValidatePhysicalPath(Path.Combine(cache,"parts"));
        // Without the storage folder there is no telling a leftover from the only other copy.
        if(!Directory.Exists(Path.Combine(source,"parts")))throw new InvalidOperationException("Connect the storage folder before clearing unfinished copies.");
        var candidates=new DirectoryInfo(Path.Combine(cache,"parts")).EnumerateFiles()
            .Where(file=>file.CreationTimeUtc<openedUtc&&file.LastWriteTimeUtc<openedUtc&&!WrittenNow(file.Name))
            .Where(file=>PartIdOf(file.Name)!=null||file.Name.EndsWith(".tmp",StringComparison.OrdinalIgnoreCase)).ToList();
        HashSet<string> used;string[] listed;
        lock(gate){Check();used=HeldInMemory();listed=known.Concat(pending).ToArray();}
        // Every history entry in both folders counts, applied or not. One that cannot be read stops everything.
        var history=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
        foreach(var root in new[]{source,cache})
        {
            var folder=Path.Combine(root,"commits");VaultCrypto.ValidatePhysicalPath(folder);
            if(Directory.Exists(folder))foreach(var path in Directory.EnumerateFiles(folder,"*.mfe"))history.TryAdd(Path.GetFileNameWithoutExtension(path),path);
        }
        foreach(var id in listed)history.TryAdd(id,ObjectPath(cache,"commits",id));
        foreach(var (id,path) in history)
        {
            token.ThrowIfCancellationRequested();
            used.UnionWith(Parts(ReadMetadata<Commit>(path,"commit",ValidateId(id))));
        }
        return candidates.Where(file=>
        {
            token.ThrowIfCancellationRequested();
            if(PartIdOf(file.Name) is not {} id)return true;
            return !used.Contains(id)&&!File.Exists(ObjectPath(source,"parts",id))&&IsEncryptedFileAvailable?.Invoke("parts/"+id+".mfe")!=true
                &&CurrentPlacement()?.IsPlaced(id)!=true&&!PlacedAvailable(id);
        }).ToList();
    }
}
