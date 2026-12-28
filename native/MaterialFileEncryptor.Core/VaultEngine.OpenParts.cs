using System.Security.Cryptography;
namespace MaterialFileEncryptor.Core;

/// <summary>
/// Part files. A writable handle keeps one part open, so consecutive writes fill it up to the physical cap instead of
/// leaving one small part per write call. An open part carries the ".open" suffix: it can be read locally, but it is
/// never published, staged or moved. It is sealed (renamed to its final immutable name) when it is full, when the last
/// writer closes, when it goes idle, before an explicit flush or snapshot, and on lock. Records are flushed to disk
/// before their references are journaled, so an interrupted session only has to cut an unfinished tail on reopen.
/// </summary>
public sealed partial class VaultEngine
{
    private const string OpenPartSuffix=".open";
    private const int MaximumOpenParts=16;
    internal static readonly TimeSpan OpenPartIdleLimit=TimeSpan.FromSeconds(30);
    internal static readonly TimeSpan OpenPartAgeLimit=TimeSpan.FromMinutes(2);
    private readonly Dictionary<string,PartWriter> openParts=[];
    // Set when a part is left with its open name and no writer owns it.
    private bool strandedParts;
    // Both are used only by the single publication consumer, except that reading the deferred set takes the gate.
    private readonly Dictionary<string,(string[] Parents,string[] Parts)> commitOutlines=[];
    private HashSet<string> deferredCommits=[];
    /// <summary>True when the only changes still queued are those waiting for an open part to be sealed.</summary>
    public bool SettledChangesPublished { get { lock(gate)return pending.All(deferredCommits.Contains); } }

    private sealed class PartWriter : IDisposable
    {
        private readonly VaultEngine engine;
        private readonly bool retained;
        private readonly bool buffered;
        private FileStream? stream;
        private string id="";
        private string? temporary,final;
        internal PartWriter(VaultEngine engine,long? cap=null,bool retained=false,bool buffered=false) { this.engine=engine;Cap=cap??engine.partSize;this.retained=retained;this.buffered=buffered; }
        internal long Cap { get; }
        internal string? PendingPath => temporary;
        internal DateTime OpenedUtc { get; private set; }
        internal DateTime LastWriteUtc { get; set; }
        internal RecordRef Add(ReadOnlySpan<byte> plain)
        {
            using var bufferBudget=TransferBufferBudget.Reserve(2L*65572);
            if(plain.Length>65536 || plain.Length+VaultCrypto.Overhead>Cap)throw new IOException("Block exceeds physical cap.");
            if(stream==null || stream.Position+plain.Length+VaultCrypto.Overhead>Cap)
            {
                Finish();id=Guid.NewGuid().ToString("N");engine.createdParts.TryAdd(id,0);final=engine.ObjectPath(engine.cache,"parts",id);var created=final+(retained?OpenPartSuffix:".tmp");
                StorageOperationException.Run(StorageOperationStage.PartCreate,()=>stream=new FileStream(created,FileMode.CreateNew,FileAccess.Write,FileShare.Read|FileShare.Delete,buffered?1024*1024:65536,buffered?FileOptions.SequentialScan:FileOptions.WriteThrough));
                temporary=created;
                OpenedUtc=LastWriteUtc=DateTime.UtcNow;
            }
            var offset=stream!.Position;var blob=VaultCrypto.Seal(plain,engine.key,engine.Domain("block",id+":"+offset));StorageOperationException.Run(StorageOperationStage.PartWrite,()=>stream.Write(blob));
            return new(id,offset,plain.Length,blob.Length,3);
        }
        internal void FlushDurable() => StorageOperationException.Run(StorageOperationStage.PartFlush,()=>stream?.Flush(true));
        /// <summary>Seals the current part. Safe to repeat after a failed rename.</summary>
        internal void Finish()
        {
            if(stream!=null){FlushDurable();StorageOperationException.Run(StorageOperationStage.PartCleanup,()=>stream.Dispose());stream=null;}
            if(temporary==null)return;
            StorageOperationException.Run(StorageOperationStage.PartFinishRename,()=>File.Move(temporary,final!,false));temporary=null;
        }
        internal (string Id,long Position) Mark() => stream==null?("",0):(id,stream.Position);
        /// <summary>Drops records appended after the mark. Their references were never journaled.</summary>
        internal void Rollback((string Id,long Position) mark)
        {
            if(stream==null)return;
            var keep=id==mark.Id?mark.Position:0;
            try
            {
                if(keep>0){stream.SetLength(keep);stream.Flush(true);return;}
                stream.Dispose();stream=null;File.Delete(temporary!);temporary=null;
            }
            catch(Exception error)when(error is IOException or UnauthorizedAccessException)
            {
                // The file keeps its open name; recovery cuts the unreferenced tail and seals it.
                engine.strandedParts=true;
                try{stream?.Dispose();}catch(IOException){}
                stream=null;temporary=null;
            }
        }
        public void Dispose()
        {
            if(retained){Finish();return;}
            stream?.Dispose();if(temporary!=null&&File.Exists(temporary))File.Delete(temporary);
        }
    }

    /// <summary>
    /// One write's appends. A writable handle reuses the entry's open part; without one the part is sealed at once.
    /// The caller adopts the new references only after <see cref="Complete"/>; otherwise the appended records are dropped.
    /// </summary>
    private sealed class AppendScope : IDisposable
    {
        private readonly bool retained;
        private readonly (string Id,long Position) mark;
        private bool completed;
        // A file keeps the block size it was first overlaid with. If the part cap was lowered below one
        // such block afterwards, that block gets a part of its own size, or the file could never be edited.
        internal AppendScope(VaultEngine engine,Entry e,long minimumCap=0)
        {
            bool oversized=minimumCap>engine.partSize;
            retained=!oversized&&engine.writers.GetValueOrDefault(e.Id)!=0;
            Writer=retained?engine.OpenPartFor(e.Id):oversized?new PartWriter(engine,minimumCap):new PartWriter(engine);
            mark=Writer.Mark();
        }
        internal PartWriter Writer { get; }
        internal void Complete()
        {
            if(retained){Writer.FlushDurable();Writer.LastWriteUtc=DateTime.UtcNow;}else Writer.Finish();
            completed=true;
        }
        public void Dispose()
        {
            if(!retained)Writer.Dispose();else if(!completed)Writer.Rollback(mark);
        }
    }
    private PartWriter OpenPartFor(string entryId)
    {
        if(openParts.TryGetValue(entryId,out var current))
        {
            if(current.Cap==partSize)return current;
            SealOpenPart(entryId);
        }
        while(openParts.Count>=MaximumOpenParts)SealOpenPart(openParts.MinBy(p=>p.Value.LastWriteUtc).Key);
        return openParts[entryId]=new PartWriter(this,partSize,retained:true);
    }
    private void SealOpenPart(string entryId)
    {
        if(!openParts.TryGetValue(entryId,out var writer))return;
        writer.Finish();openParts.Remove(entryId);
    }
    private void SealOpenParts() { foreach(var id in openParts.Keys.ToArray())SealOpenPart(id);RecoverOpenParts(); }
    // Sync now and import: parts that a writer still holds keep filling; the rest are sealed, and one that cannot be
    // renamed yet stays open for the next tick instead of failing the whole synchronization.
    private void SealInactiveOpenParts() { foreach(var id in openParts.Keys.Where(id=>writers.GetValueOrDefault(id)==0).ToArray())TrySealOpenPart(id);RecoverOpenParts(); }
    // Closing, ticking and locking must not fail on a part that cannot be renamed yet; it stays open and is retried.
    private void TrySealOpenPart(string entryId)
    {
        try{SealOpenPart(entryId);}
        catch(Exception error)when(error is IOException or UnauthorizedAccessException){lastError="An encrypted part could not be finished. It remains safe in the local cache.";}
    }
    /// <summary>Seals parts that stopped receiving writes, or that a continuous writer has held open for a long time.</summary>
    public void SealIdleParts() => SealIdleParts(DateTime.UtcNow);
    internal void SealIdleParts(DateTime now)
    {
        lock(gate)
        {
            Check();
            foreach(var id in openParts.Where(p=>now-p.Value.LastWriteUtc>=OpenPartIdleLimit||now-p.Value.OpenedUtc>=OpenPartAgeLimit).Select(p=>p.Key).ToArray())TrySealOpenPart(id);
            if(strandedParts)RecoverOpenParts();
        }
    }

    // Open first, then final: sealing only ever renames in that direction.
    private string? LocalPartPath(string id)
    {
        var final=ObjectPath(cache,"parts",id);
        if(File.Exists(final+OpenPartSuffix))return final+OpenPartSuffix;
        return File.Exists(final)?final:null;
    }
    private bool IsUnsealed(string id) => File.Exists(ObjectPath(cache,"parts",id)+OpenPartSuffix);
    private static FileStream OpenPartForRead(string path)
    {
        const FileShare share=FileShare.ReadWrite|FileShare.Delete;
        try{return new FileStream(path,FileMode.Open,FileAccess.Read,share);}
        catch(FileNotFoundException)when(path.EndsWith(OpenPartSuffix,StringComparison.Ordinal))
        {return new FileStream(path[..^OpenPartSuffix.Length],FileMode.Open,FileAccess.Read,share);}
    }

    // Seals parts left open by an interrupted session or a failed write. Parts owned by a writer are skipped.
    private void RecoverOpenParts()
    {
        strandedParts=false;
        var owned=openParts.Values.Select(w=>w.PendingPath).ToHashSet(StringComparer.OrdinalIgnoreCase);
        foreach(var path in Directory.EnumerateFiles(Path.Combine(cache,"parts"),"*.mfe"+OpenPartSuffix).ToArray())
        {
            if(owned.Contains(path))continue;
            var id=Path.GetFileName(path)[..^(".mfe"+OpenPartSuffix).Length];
            if(id.Length!=32||!id.All(Uri.IsHexDigit))continue;
            try
            {
                var final=ObjectPath(cache,"parts",id);long keep;
                var referenced=ReferencedEnd(id);
                using(var stream=new FileStream(path,FileMode.Open,FileAccess.ReadWrite,FileShare.None))
                {
                    // Never cut referenced bytes, even when one of them is damaged: reads report that precisely.
                    keep=Math.Min(stream.Length,Math.Max(AuthenticatedEnd(stream,id),referenced));
                    if(keep<stream.Length){stream.SetLength(keep);stream.Flush(true);}
                }
                if(keep==0)File.Delete(path);else if(!File.Exists(final))File.Move(path,final);
            }
            catch(Exception error)when(error is IOException or UnauthorizedAccessException or InvalidDataException or CryptographicException)
            {strandedParts=true;lastError="An unfinished encrypted part could not be recovered yet. It remains in the local cache.";}
        }
    }
    /// <summary>
    /// Pending changes that can be published now, parents first. A change waits while it uses an open part, and so does
    /// every change that follows it, so storage never holds a change whose parent it lacks.
    /// </summary>
    private List<string> PublicationOrder(string[] batch,CancellationToken token)
    {
        var queued=batch.ToHashSet(StringComparer.Ordinal);
        foreach(var id in queued)
        {
            token.ThrowIfCancellationRequested();
            if(commitOutlines.ContainsKey(id))continue;
            var commit=ReadMetadata<Commit>(ObjectPath(cache,"commits",id),"commit",id);
            commitOutlines[id]=(commit.Parents.ToArray(),Parts(commit).ToArray());
        }
        var ready=new List<string>();var waiting=new HashSet<string>(StringComparer.Ordinal);var visited=new HashSet<string>(StringComparer.Ordinal);
        var stack=new Stack<(string Id,bool ParentsDone)>(queued.Order(StringComparer.Ordinal).Select(id=>(id,false)));
        while(stack.TryPop(out var next))
        {
            var outline=commitOutlines[next.Id];
            if(!next.ParentsDone)
            {
                if(!visited.Add(next.Id))continue;
                stack.Push((next.Id,true));
                foreach(var parent in outline.Parents.Where(p=>queued.Contains(p)&&!visited.Contains(p)))stack.Push((parent,false));
            }
            else if(outline.Parents.Any(waiting.Contains)||outline.Parts.Any(IsUnsealed))waiting.Add(next.Id);
            else ready.Add(next.Id);
        }
        lock(gate)deferredCommits=waiting;
        return ready;
    }
    private long ReferencedEnd(string id)
    {
        var current=entries.Values.Concat(baseline.Values).Concat(pendingVersions.Select(v=>v.Value));
        var committed=pending.Select(commit=>ReadMetadata<Commit>(ObjectPath(cache,"commits",commit),"commit",commit))
            .SelectMany(c=>c.Changes.Where(change=>change.Value!=null).Select(change=>change.Value!).Concat(c.Versions.Select(v=>v.Value)));
        return current.Concat(committed).SelectMany(AllRecords).Where(r=>r.Part==id).Select(r=>r.Offset+r.RecordLength).DefaultIfEmpty(0).Max();
    }
    private long AuthenticatedEnd(FileStream stream,string id)
    {
        long end=0;var header=new byte[VaultCrypto.Overhead];
        while(stream.Length-end>=header.Length)
        {
            stream.Position=end;stream.ReadExactly(header);
            var length=System.Buffers.Binary.BinaryPrimitives.ReadInt32LittleEndian(header.AsSpan(4));
            if(length<0||length>65536||length>stream.Length-stream.Position)break;
            var encrypted=new byte[length+VaultCrypto.Overhead];header.CopyTo(encrypted,0);stream.ReadExactly(encrypted.AsSpan(header.Length));
            try{CryptographicOperations.ZeroMemory(VaultCrypto.Unseal(encrypted,key,Domain("block",id+":"+end),65536));}
            catch(Exception error)when(error is InvalidDataException or CryptographicException){break;}
            end+=encrypted.Length;
        }
        return end;
    }
}
