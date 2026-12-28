using MaterialFileEncryptor.Core;

internal static class OpenPartTests
{
    private const int MiB=1024*1024;
    private sealed class Fixture:IDisposable
    {
        internal readonly string Root=Path.Combine(Path.GetTempPath(),"mfe-open-parts-"+Guid.NewGuid().ToString("N"));
        internal VaultOptions Options(string cache="cache",long cap=83886080)=>new(){StorageRoot=Path.Combine(Root,"source"),CacheRoot=Path.Combine(Root,cache),PartSizeBytes=cap};
        internal VaultCredentials Credentials()=>VaultCredentials.KeyFile(Enumerable.Range(0,32).Select(i=>(byte)i).ToArray());
        internal VaultEngine Create(long cap=83886080){using var c=Credentials();return VaultEngine.Create(Options(cap:cap),c);}
        internal VaultEngine Open(string cache="cache"){using var c=Credentials();return VaultEngine.Open(Options(cache),c);}
        internal string[] Parts(string root,string pattern="*.mfe")=>Directory.GetFiles(Path.Combine(Root,root,"parts"),pattern);
        public void Dispose(){if(Directory.Exists(Root))Directory.Delete(Root,true);}
    }
    private static void Assert(bool value,string message){if(!value)throw new Exception(message);}
    private static byte[] Data(int size,int seed=0)=>Enumerable.Range(0,size).Select(i=>(byte)((i*31+seed)%251)).ToArray();
    private static byte[] Read(VaultEngine engine,string path)
    {var bytes=new byte[checked((int)engine.GetInfo(path)!.Length)];Assert(engine.ReadRange(path,0,bytes)==bytes.Length,"Short read");return bytes;}
    // Mirrors the filesystem host: one durable journal append after every write call.
    private static void Copy(VaultEngine engine,string path,byte[] bytes,int from,int to)
    {for(int offset=from;offset<to;offset+=MiB){engine.WriteRange(path,offset,bytes.AsSpan(offset,Math.Min(MiB,to-offset)));engine.FlushLocalOnly();}}

    private static long AllocationsPerCall(Action action)
    {
        for(int count=0;count<8;count++)action();
        long before=GC.GetAllocatedBytesForCurrentThread();
        for(int count=0;count<64;count++)action();
        return (GC.GetAllocatedBytesForCurrentThread()-before)/64;
    }

    internal static void CopyPreparationAllocationsStayBounded()
    {
        using var fixture=new Fixture();using var engine=fixture.Create();
        engine.CreateFile("copy");
        string id=engine.GetInfo("copy")!.EntryId;
        using var writer=engine.AcquireWriterById(id);
        long offset=0;
        long Measure() => AllocationsPerCall(()=>engine.PrepareWriteRangeAsync(id,offset,MiB).GetAwaiter().GetResult());
        long early=Measure();
        var bytes=Data(MiB,7);
        for(int chunk=0;chunk<24;chunk++,offset+=bytes.Length)engine.WriteRangeById(id,offset,bytes);
        long late=Measure();
        Console.WriteLine($"Append preparation allocated {early} bytes at start and {late} bytes after {offset/MiB} MiB.");
        Assert(late<=early+1024,"Append preparation allocations grew with the file's existing encrypted records.");
        engine.FlushLocalOnly();
        writer.Dispose();
        using var reopened=fixture.Open();
        var actual=new byte[MiB];
        Assert(reopened.ReadRange("copy",offset-MiB,actual)==actual.Length&&actual.SequenceEqual(bytes),"Durable copy did not reopen with the correct tail.");
    }


    // Every sync used to re-read and re-authenticate each commit, so its cost grew with the drive's history.
    // The second and later syncs of an unchanged drive must cost a small fraction of the first.
    internal static void RepeatedSyncDoesNotRereadHistory()
    {
        using var fixture=new Fixture();using var engine=fixture.Create();
        for(int index=0;index<600;index++){engine.CreateFile("f"+index);engine.WriteRange("f"+index,0,Data(64,index));engine.FlushAsync().GetAwaiter().GetResult();}
        var watch=System.Diagnostics.Stopwatch.StartNew();
        engine.SyncAsync().GetAwaiter().GetResult();var first=watch.Elapsed;
        watch.Restart();
        for(int count=0;count<3;count++)engine.SyncAsync().GetAwaiter().GetResult();
        var later=watch.Elapsed/3;
        Console.WriteLine($"Sync over 600 commits: first {first.TotalMilliseconds:F0} ms, later {later.TotalMilliseconds:F0} ms each.");
        Assert(later<first/4,"A repeated sync cost more than a quarter of a cold one, so the history is being read again.");
    }

    internal static void RepeatedPartAvailabilityChecksAreCached()
    {
        using var fixture=new Fixture();using var engine=fixture.Create();
        string part=new string('a',32);int probes=0;
        engine.IsEncryptedFileAvailable=name=>{if(name=="parts/"+part+".mfe"){probes++;return true;}return false;};
        var entry=new Entry { Id=Guid.NewGuid().ToString("N"),Version=Guid.NewGuid().ToString("N"),ChunkSize=65536,PartSize=80L*1024*1024,Length=4096L*65536,Attributes=32 };
        for(long index=0;index<4096;index++)entry.Records[index]=new RecordRef(part,index*65536,65536,65536+VaultCrypto.Overhead,0);
        var commit=new Commit { Id=Guid.NewGuid().ToString("N"),Device="test",Changes=[new Change { Path="large.bin",Value=entry }] };
        engine.VerifyComplete(commit,false,new Dictionary<string,bool>(StringComparer.Ordinal));
        Assert(probes==1,"Repeated records for one encrypted part were probed "+probes+" times instead of once.");
    }

    internal static void ManySmallFilesPublishTogether()
    {
        using var fixture=new Fixture();
        using(var engine=fixture.Create())
        {
            for(int index=0;index<400;index++){engine.CreateFile("small"+index);engine.WriteRange("small"+index,0,Data(200,index));}
            var watch=System.Diagnostics.Stopwatch.StartNew();
            engine.FlushAsync().GetAwaiter().GetResult();
            Console.WriteLine($"Published 400 small files in {watch.ElapsedMilliseconds} ms.");
            Assert(engine.Status.PendingCommits==0&&engine.Status.LastError==null,"Small files stayed queued after publication");
            Assert(fixture.Parts("source").Length==fixture.Parts("cache").Length,"Storage does not hold every encrypted part");
            Assert(Directory.GetFiles(Path.Combine(fixture.Root,"source","parts"),"*.tmp").Length==0,"A temporary part was left in storage");
        }
        using var reader=fixture.Open("second");
        reader.SyncAsync().GetAwaiter().GetResult();
        for(int index=0;index<400;index+=37)Assert(Read(reader,"small"+index).SequenceEqual(Data(200,index)),"A small file changed on its way through storage");
    }

    internal static void SyncAfterOneChangeDoesNotScanTheWholeDrive()
    {
        using var fixture=new Fixture();using var engine=fixture.Create();
        const int count=20000;
        for(int index=0;index<count;index++)engine.CreateFile("folder"+(index%40)+"-file"+index);
        engine.FlushAsync().GetAwaiter().GetResult();engine.SyncAsync().GetAwaiter().GetResult();
        engine.WriteRange("folder1-file1",0,Data(64,1));engine.FlushAsync().GetAwaiter().GetResult();
        var watch=System.Diagnostics.Stopwatch.StartNew();
        engine.SyncAsync().GetAwaiter().GetResult();
        Console.WriteLine($"Sync after one change on a drive of {count} files: {watch.ElapsedMilliseconds} ms.");
        Assert(watch.Elapsed<TimeSpan.FromSeconds(3),"A sync after one change scanned the whole drive for every file.");
        Assert(engine.GetInfo("folder39-file19999")!=null&&engine.GetInfo("folder0-file0")!=null&&Read(engine,"folder1-file1").SequenceEqual(Data(64,1)),"The replay lost entries");
    }

    internal static void MountedFileInfoDoesNotCountParts()
    {
        using var fixture=new Fixture();using var engine=fixture.Create(128*1024);
        engine.CreateFile("copy");
        string id=engine.GetInfo("copy")!.EntryId;
        using var writer=engine.AcquireWriterById(id);
        var bytes=Data(MiB,9);
        for(int chunk=0;chunk<12;chunk++)engine.WriteRangeById(id,chunk*(long)bytes.Length,bytes);
        var statistics=engine.GetInfoById(id);
        var mounted=engine.GetInfoById(id,includePartCount:false);
        Assert(statistics.PartCount>=96,"Fixture must span many encrypted parts.");
        Assert((statistics with { PartCount=0 })==mounted,"Skipping the part count changed mounted file information.");
        engine.CreateFile("cold-copy");
        string coldId=engine.GetInfo("cold-copy")!.EntryId;
        using(var coldWriter=engine.AcquireWriterById(coldId))
            for(int chunk=0;chunk<12;chunk++)engine.WriteRangeById(coldId,chunk*(long)bytes.Length,bytes);
        long before=GC.GetAllocatedBytesForCurrentThread();
        var cold=engine.GetInfoById(coldId);
        long full=GC.GetAllocatedBytesForCurrentThread()-before;
        Assert(cold.PartCount>=96,"Cold entry must still report all encrypted parts.");
        long filesystem=AllocationsPerCall(()=>engine.GetInfoById(coldId,includePartCount:false));
        Console.WriteLine($"Cold file information allocated {full} bytes with part statistics; mounted I/O allocated {filesystem} bytes.");
        Assert(filesystem+1024<full,"Mounted file information still allocates a full encrypted part inventory.");
    }

    // The reported case: a copy arrives as 1 MiB write calls while background synchronization keeps running.
    internal static void CopyFillsOnePart()
    {
        using var fixture=new Fixture();using var engine=fixture.Create();engine.CreateFile("big");var bytes=Data(12*MiB,3);
        var writer=engine.AcquireWriterById(engine.GetInfo("big")!.EntryId);
        for(int step=0;step<12;step++)
        {
            Copy(engine,"big",bytes,step*MiB,(step+1)*MiB);
            engine.PublishSettledAsync().GetAwaiter().GetResult();engine.SyncAsync().GetAwaiter().GetResult();
        }
        Assert(engine.GetInfo("big")!.PartCount==1,"A copy in progress spans "+engine.GetInfo("big")!.PartCount+" parts");
        Assert(fixture.Parts("source").Length==0,"An open part reached encrypted storage");
        Assert(engine.Status.PendingCommits>0&&engine.Status.LastError==null,"Changes using an open part were not queued quietly");
        Assert(Read(engine,"big").SequenceEqual(bytes),"Open part content cannot be read back");
        writer.Dispose();
        Assert(fixture.Parts("cache","*.open").Length==0,"Final close left the part open");
        engine.ProcessPackingQueueAsync().GetAwaiter().GetResult();engine.PublishSettledAsync().GetAwaiter().GetResult();
        Assert(engine.Status.PendingCommits==0,"Sealed content was not published");
        Assert(engine.GetInfo("big")!.PartCount==1&&fixture.Parts("source").Length==1,"A 12 MiB copy left "+fixture.Parts("source").Length+" parts in storage");
        using var observer=fixture.Open("observer");Assert(Read(observer,"big").SequenceEqual(bytes),"Published content differs");
    }
    internal static void SyncNowDuringACopyKeepsTheCopyOpen()
    {
        using var fixture=new Fixture();using var engine=fixture.Create();engine.CreateFile("copying");engine.CreateFile("done");var bytes=Data(3*MiB,5);
        engine.WriteRange("done",0,Data(100,9));
        var writer=engine.AcquireWriterById(engine.GetInfo("copying")!.EntryId);
        Copy(engine,"copying",bytes,0,MiB);
        engine.FlushAsync().GetAwaiter().GetResult();
        Assert(engine.Status.LastError==null,"Sync now during a copy reported an error: "+engine.Status.LastError);
        Assert(fixture.Parts("cache","*.open").Length==1,"Sync now sealed the part a copy is still writing");
        Copy(engine,"copying",bytes,MiB,3*MiB);
        writer.Dispose();
        engine.ProcessPackingQueueAsync().GetAwaiter().GetResult();engine.FlushAsync().GetAwaiter().GetResult();
        Assert(engine.Status.PendingCommits==0&&engine.Status.LastError==null,"The finished copy was not published");
        Assert(engine.GetInfo("copying")!.PartCount==1,"The copy was split by the sync");
        using var observer=fixture.Open("observer");Assert(Read(observer,"copying").SequenceEqual(bytes),"Published copy differs");
    }
    internal static void FullPartsSealAtTheCap()
    {
        const long cap=4*MiB;using var fixture=new Fixture();using var engine=fixture.Create(cap);engine.CreateFile("big");var bytes=Data(10*MiB,5);
        using(var writer=engine.AcquireWriterById(engine.GetInfo("big")!.EntryId))
        {
            Copy(engine,"big",bytes,0,bytes.Length);
            Assert(fixture.Parts("cache").Length==2&&fixture.Parts("cache","*.open").Length==1,"Full parts were not sealed as the copy progressed");
        }
        var parts=fixture.Parts("cache");
        Assert(parts.Length==3&&parts.All(p=>new FileInfo(p).Length<=cap),"Parts do not respect the cap");
        Assert(Read(engine,"big").SequenceEqual(bytes),"Capped parts changed content");
    }
    internal static void SealingAndPublication()
    {
        using var fixture=new Fixture();var bytes=Data(3*MiB,9);
        var engine=fixture.Create();
        try
        {
            engine.CreateFile("data");var writer=engine.AcquireWriterById(engine.GetInfo("data")!.EntryId);
            Copy(engine,"data",bytes,0,MiB);
            engine.SealIdleParts(DateTime.UtcNow);Assert(fixture.Parts("cache","*.open").Length==1,"A busy part was sealed as idle");
            engine.SealIdleParts(DateTime.UtcNow+VaultEngine.OpenPartIdleLimit+TimeSpan.FromSeconds(1));
            Assert(fixture.Parts("cache","*.open").Length==0,"An idle part stayed open");
            Copy(engine,"data",bytes,MiB,2*MiB);
            engine.FlushAsync().GetAwaiter().GetResult();
            Assert(engine.Status.LastError==null&&fixture.Parts("cache","*.open").Length==1,"An explicit flush sealed the part a writer still holds");
            engine.SealIdleParts(DateTime.UtcNow+VaultEngine.OpenPartIdleLimit+TimeSpan.FromSeconds(1));
            engine.FlushAsync().GetAwaiter().GetResult();
            Assert(engine.Status.PendingCommits==0&&fixture.Parts("source").Length==2,"An explicit flush did not publish the sealed part");
            Copy(engine,"data",bytes,2*MiB,3*MiB);
            using(var snapshot=engine.StageEncryptedSnapshotAsync().GetAwaiter().GetResult())
                Assert(Directory.GetFiles(Path.Combine(snapshot.StorageRoot,"parts"),"*.mfe").Length==3,"Snapshot missed a part");
            Copy(engine,"data",bytes,0,MiB);
            engine.Dispose();writer.Dispose();
            Assert(fixture.Parts("cache","*.open").Length==0,"Locking left a part open");
        }
        finally{engine.Dispose();}
        using var reopened=fixture.Open();Assert(Read(reopened,"data").SequenceEqual(bytes),"Reopen changed sealed content");
    }
    // A large file carries a large record map, and the journal keeps several copies of it. Many long names reach the
    // same metadata size without gigabytes of test data.
    internal static void LargeMetadata()
    {
        using var fixture=new Fixture();const int count=80000;var name=new string((char)110,220);byte[] master;
        using(var engine=fixture.Create())
        {
            for(int index=0;index<count;index++)engine.CreateFile(name+index);
            engine.FlushAsync().GetAwaiter().GetResult();
            Assert(engine.Status.PendingCommits==0&&engine.Status.LastError==null,"Large metadata was not published");
            master=engine.ExportMasterKey();
        }
        try
        {
            Assert(new FileInfo(Path.Combine(fixture.Root,"cache","journal.mfe")).Length>32L*MiB,"Fixture did not pass the earlier bound");
            var config=System.Text.Json.JsonSerializer.Deserialize<Config>(File.ReadAllBytes(Path.Combine(fixture.Root,"cache","vault.json")))!;
            var plain=VaultCrypto.Unseal(File.ReadAllBytes(Path.Combine(fixture.Root,"cache","journal.mfe")),master,$"mfe-v1/{config.VaultId}/journal/",VaultCrypto.MaxMetadata);
            Journal journal;
            try { journal=VaultCrypto.Deserialize<Journal>(plain); } finally { System.Security.Cryptography.CryptographicOperations.ZeroMemory(plain); }
            Assert(journal.BaselineMatchesEntries&&journal.Baseline.Count==0,"The matching published baseline was not omitted from the journal");
            var constructor=typeof(VaultEngine).GetConstructor(System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.NonPublic,null,new[]{typeof(VaultOptions),typeof(Config),typeof(byte[])},null)!;
            using var replayed=(VaultEngine)constructor.Invoke(new object[]{fixture.Options(),config,master});
            var matches=(bool)typeof(VaultEngine).GetMethod("BaselineMatchesCurrentEntries",System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.NonPublic)!.Invoke(replayed,null)!;
            Assert(matches&&replayed.Enumerate("").Count==count,"Reopen did not reconstruct the omitted baseline");
            replayed.Dispose();
            var sourceBefore=Directory.GetFiles(Path.Combine(fixture.Root,"source","parts")).Length;
            using(var pending=fixture.Open())
            {
                for(int index=0;index<20;index++){var pendingName="pending-cache-"+index;pending.CreateFile(pendingName);pending.WriteRange(pendingName,0,Data(128,index));}
            }
            using(var published=fixture.Open())
            {
                Assert(published.Status.PendingCommits==0&&published.Status.LastError==null,"Reopen did not publish pending cache changes");
                Assert(Directory.GetFiles(Path.Combine(fixture.Root,"source","parts")).Length==sourceBefore+20,"Reopen did not move every pending cache part into storage");
                for(int index=0;index<20;index++)Assert(Read(published,"pending-cache-"+index).SequenceEqual(Data(128,index)),"Pending cache content changed on reopen");
            }
        }
        finally { System.Security.Cryptography.CryptographicOperations.ZeroMemory(master); }
    }
    internal static void LaterChangesWaitForTheirParents()
    {
        using var fixture=new Fixture();using var engine=fixture.Create();engine.CreateFile("large");
        var writer=engine.AcquireWriterById(engine.GetInfo("large")!.EntryId);
        Copy(engine,"large",Data(MiB),0,MiB);engine.PublishSettledAsync().GetAwaiter().GetResult();
        for(int index=0;index<6;index++)
        {
            engine.CreateFile("small"+index);engine.WriteRange("small"+index,0,Data(100,index));engine.PublishSettledAsync().GetAwaiter().GetResult();
        }
        Assert(Directory.GetFiles(Path.Combine(fixture.Root,"source","commits")).Length==0,"A change reached storage ahead of its parent");
        Assert(engine.SettledChangesPublished&&engine.Status.PendingCommits==7,"Waiting changes were not reported as waiting");
        writer.Dispose();engine.PublishSettledAsync().GetAwaiter().GetResult();
        Assert(engine.Status.PendingCommits==0,"Waiting changes were not published after the part was sealed");
        using var observer=fixture.Open("observer");
        Assert(observer.Enumerate("").Count==7&&observer.Status.PendingIncomingCommits==0,"Published history is incomplete");
    }
    internal static void StrandedPartIsSealedByAFlush()
    {
        using var fixture=new Fixture();var bytes=Data(MiB,13);using var engine=fixture.Create();
        engine.CreateFile("data");engine.WriteRange("data",0,bytes);engine.FlushLocalOnly();
        var part=fixture.Parts("cache").Single();File.Move(part,part+".open");
        engine.PublishSettledAsync().GetAwaiter().GetResult();Assert(engine.Status.PendingCommits>0,"A stranded part was published");
        engine.FlushAsync().GetAwaiter().GetResult();
        Assert(engine.Status.PendingCommits==0&&File.Exists(part)&&Read(engine,"data").SequenceEqual(bytes),"A stranded part stayed stuck");
    }
    // An interrupted session leaves an open part with an unfinished record at its end.
    internal static void InterruptedPartRecovers()
    {
        using var fixture=new Fixture();var bytes=Data(2*MiB,11);
        using var engine=fixture.Create();engine.CreateFile("data");
        using var writer=engine.AcquireWriterById(engine.GetInfo("data")!.EntryId);
        Copy(engine,"data",bytes,0,bytes.Length);
        var crashed=Path.Combine(fixture.Root,"crashed");
        foreach(var file in Directory.EnumerateFiles(Path.Combine(fixture.Root,"cache"),"*",SearchOption.AllDirectories))
        {
            var target=Path.Combine(crashed,Path.GetRelativePath(Path.Combine(fixture.Root,"cache"),file));Directory.CreateDirectory(Path.GetDirectoryName(target)!);
            using var input=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete);using var output=File.Create(target);input.CopyTo(output);
        }
        var open=Directory.GetFiles(Path.Combine(crashed,"parts"),"*.open").Single();var complete=new FileInfo(open).Length;
        using(var tail=new FileStream(open,FileMode.Append,FileAccess.Write))tail.Write(new byte[500]);
        using var recovered=fixture.Open("crashed");
        var sealedPart=fixture.Parts("crashed").Single();
        Assert(fixture.Parts("crashed","*.open").Length==0&&new FileInfo(sealedPart).Length==complete,"The unfinished tail was not cut");
        Assert(Read(recovered,"data").SequenceEqual(bytes),"Recovery lost journaled content");
        recovered.FlushAsync().GetAwaiter().GetResult();Assert(recovered.Status.PendingCommits==0,"Recovered content could not be published");
    }
}
