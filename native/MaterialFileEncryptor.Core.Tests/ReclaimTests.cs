using MaterialFileEncryptor.Core;

internal static class ReclaimTests
{
    private const int MiB=1024*1024;
    private sealed class Fixture:IDisposable
    {
        internal readonly string Root=Path.Combine(Path.GetTempPath(),"mfe-reclaim-"+Guid.NewGuid().ToString("N"));
        internal VaultOptions Options(string cache="cache")=>new(){StorageRoot=Path.Combine(Root,"source"),CacheRoot=Path.Combine(Root,cache),PartSizeBytes=MiB};
        internal VaultCredentials Credentials()=>VaultCredentials.KeyFile(Enumerable.Range(0,32).Select(i=>(byte)i).ToArray());
        internal VaultEngine Create(){using var c=Credentials();return VaultEngine.Create(Options(),c);}
        internal VaultEngine Open(string cache="cache"){using var c=Credentials();return VaultEngine.Open(Options(cache),c);}
        internal string CacheParts=>Path.Combine(Root,"cache","parts");
        // A leftover written by an earlier session: nothing refers to it and it exists only in the cache.
        internal string Leftover(string? name=null,int size=1000)
        {
            var path=Path.Combine(CacheParts,name??Guid.NewGuid().ToString("N")+".mfe");File.WriteAllBytes(path,new byte[size]);Age(path);return path;
        }
        public void Dispose(){if(Directory.Exists(Root))Directory.Delete(Root,true);}
    }
    private static void Age(string path){var then=DateTime.UtcNow.AddDays(-1);File.SetCreationTimeUtc(path,then);File.SetLastWriteTimeUtc(path,then);}
    private static void AgeAll(string folder){foreach(var path in Directory.GetFiles(folder))Age(path);}
    private static void Assert(bool value,string message){if(!value)throw new Exception(message);}
    private static byte[] Data(int size,int seed=0)=>Enumerable.Range(0,size).Select(i=>(byte)((i*31+seed)%251)).ToArray();
    private static byte[] Read(VaultEngine engine,string path)
    {var bytes=new byte[checked((int)engine.GetInfo(path)!.Length)];Assert(engine.ReadRange(path,0,bytes)==bytes.Length,"Short read");return bytes;}
    private static VaultUnfinishedCopies Preview(VaultEngine engine)=>engine.PreviewUnfinishedCopiesAsync().GetAwaiter().GetResult();
    private static VaultClearedCopies Clear(VaultEngine engine,string token)=>engine.ClearUnfinishedCopiesAsync(token).GetAwaiter().GetResult();
    private static void Refused(Action action,string message){try{action();}catch(Exception e)when(e is InvalidOperationException or InvalidDataException or System.Security.Cryptography.CryptographicException or IOException){return;}throw new Exception(message);}

    // Parts of every kind of reference, all old enough to qualify by age, must survive; only leftovers go.
    internal static void OnlyLeftoversAreCleared()
    {
        using var fixture=new Fixture();var first=Data(2*MiB,1);var second=Data(2*MiB,2);var pending=Data(300000,3);
        using(var engine=fixture.Create())
        {
            engine.CreateFile("data");engine.WriteRange("data",0,first);engine.SaveVersionAsync("data").GetAwaiter().GetResult();
            engine.WriteRange("data",0,second);engine.FlushAsync().GetAwaiter().GetResult();
            engine.CreateFile("deleted");engine.WriteRange("deleted",0,Data(100000,4));engine.FlushAsync().GetAwaiter().GetResult();engine.Delete("deleted");engine.FlushAsync().GetAwaiter().GetResult();
            // Journaled only: never published, so the cache holds the single copy.
            engine.CreateFile("unpublished");engine.WriteRange("unpublished",0,pending);engine.FlushLocalOnly();
        }
        var held=Path.Combine(fixture.Root,"held");Directory.CreateDirectory(held);
        AgeAll(fixture.CacheParts);
        var needed=Directory.GetFiles(fixture.CacheParts).ToArray();
        var leftover=fixture.Leftover(size:5000);var temporary=fixture.Leftover(Guid.NewGuid().ToString("N")+".mfe.tmp",700);
        var recent=Path.Combine(fixture.CacheParts,Guid.NewGuid().ToString("N")+".mfe");
        var copied=fixture.Leftover();File.Copy(copied,Path.Combine(fixture.Root,"source","parts",Path.GetFileName(copied)));
        using var reopened=fixture.Open();
        // Removing the storage copies of used parts leaves only their references to protect them.
        foreach(var path in Directory.GetFiles(Path.Combine(fixture.Root,"source","parts")).Where(p=>Path.GetFileName(p)!=Path.GetFileName(copied)))File.Move(path,Path.Combine(held,Path.GetFileName(path)));
        File.WriteAllBytes(recent,new byte[10]);
        var preview=Preview(reopened);
        Assert(preview.Files==2&&preview.Bytes==5700,"Preview selected "+preview.Files+" files, "+preview.Bytes+" bytes");
        Assert(File.Exists(leftover)&&File.Exists(temporary),"A preview deleted something");
        var result=Clear(reopened,preview.Token);
        Assert(result.Files==2&&result.Bytes==5700&&!File.Exists(leftover)&&!File.Exists(temporary),"Leftovers were not cleared");
        Assert(needed.All(File.Exists)&&File.Exists(recent)&&File.Exists(copied),"A file that is still needed was deleted");
        foreach(var path in Directory.GetFiles(held))File.Move(path,Path.Combine(fixture.Root,"source","parts",Path.GetFileName(path)),true);
        Assert(Read(reopened,"data").SequenceEqual(second)&&Read(reopened,"unpublished").SequenceEqual(pending),"Current content changed");
        reopened.FlushAsync().GetAwaiter().GetResult();
        using var observer=fixture.Open("observer");
        Assert(observer.Status.PendingIncomingCommits==0&&Read(observer,"data").SequenceEqual(second),"A new computer lost content");
        foreach(var version in observer.ListVersions())Assert(version.IsAvailable,"A saved version was lost");
    }
    internal static void HeldPartsSurvive()
    {
        using var fixture=new Fixture();var bytes=Data(200000,5);
        using(var engine=fixture.Create()){engine.CreateFile("data");engine.WriteRange("data",0,bytes);engine.FlushAsync().GetAwaiter().GetResult();}
        AgeAll(fixture.CacheParts);
        using var reopened=fixture.Open();
        foreach(var path in Directory.GetFiles(Path.Combine(fixture.Root,"source","parts")))File.Delete(path);
        using var snapshot=reopened.AcquireReadSnapshot("data");
        using var open=reopened.AcquireOpen("data");reopened.Delete("data");
        var preview=Preview(reopened);Assert(preview.Files==0,"An exported or open file's parts were selected");
        var actual=new byte[bytes.Length];snapshot.ReadRange(0,actual);Assert(actual.SequenceEqual(bytes),"Snapshot lost content");
    }
    internal static void RefusalsDeleteNothing()
    {
        using var fixture=new Fixture();
        using(var engine=fixture.Create()){engine.CreateFile("data");engine.WriteRange("data",0,Data(1000));engine.FlushAsync().GetAwaiter().GetResult();}
        var leftover=fixture.Leftover();
        using var reopened=fixture.Open();
        Refused(()=>Clear(reopened,"unknown"),"Clearing without a preview was accepted");
        var preview=Preview(reopened);var later=fixture.Leftover();
        var damaged=Path.Combine(fixture.Root,"source","commits",Guid.NewGuid().ToString("N")+".mfe");File.WriteAllBytes(damaged,new byte[80]);
        Refused(()=>Clear(reopened,preview.Token),"An unreadable history entry did not stop clearing");
        Assert(File.Exists(leftover),"Clearing deleted despite unreadable history");File.Delete(damaged);
        Refused(()=>Clear(reopened,preview.Token),"A used preview was accepted again");
        var second=Preview(reopened);File.Delete(later);later=fixture.Leftover();
        Assert(Clear(reopened,second.Token).Files==1&&!File.Exists(leftover)&&File.Exists(later),"A file outside the preview was deleted");
        var storage=Path.Combine(fixture.Root,"source","parts");Directory.Move(storage,storage+".away");
        Refused(()=>Preview(reopened),"A missing storage folder was accepted");Directory.Move(storage+".away",storage);
    }
    internal static void InterruptionLeavesAValidDrive()
    {
        using var fixture=new Fixture();var bytes=Data(500000,6);
        using(var engine=fixture.Create()){engine.CreateFile("data");engine.WriteRange("data",0,bytes);engine.FlushAsync().GetAwaiter().GetResult();}
        for(int index=0;index<4;index++)fixture.Leftover();
        using(var reopened=fixture.Open())
        {
            var preview=Preview(reopened);using var cancellation=new CancellationTokenSource();int seen=0;
            reopened.ClearCopiesTestPoint=()=>{if(++seen==2)cancellation.Cancel();};
            try{reopened.ClearUnfinishedCopiesAsync(preview.Token,cancellation.Token).GetAwaiter().GetResult();}catch(OperationCanceledException){}
            reopened.ClearCopiesTestPoint=null;var rest=Preview(reopened);
            Assert(rest.Files is >0 and <4,"Interruption did not leave a part of the work");Clear(reopened,rest.Token);Assert(Preview(reopened).Files==0,"A second run did not finish");
        }
        using var observer=fixture.Open("observer");Assert(Read(observer,"data").SequenceEqual(bytes),"Interrupted clearing lost content");
    }
    // An unfinished import refers to its parts from nowhere yet; a clock moved backwards makes them look old.
    internal static void RunningImportSurvives()
    {
        using var fixture=new Fixture();using var engine=fixture.Create();var bytes=Data(3*MiB,8);
        using var staged=engine.BeginImport("incoming");staged.Write(0,bytes);
        foreach(var path in Directory.GetFiles(fixture.CacheParts))
        {
            try{Age(path);}catch(IOException){}
        }
        Assert(Preview(engine).Files==0,"A running import's parts were selected");
        staged.Commit();Assert(Read(engine,"incoming").SequenceEqual(bytes),"Import lost content");
    }
    internal static void FailedPackingWaitsForARetry()
    {
        using var fixture=new Fixture();using var engine=fixture.Create();engine.CreateFile("data");engine.WriteRange("data",0,Data(200000));engine.FlushLocalOnly();
        int attempts=0;engine.PackingTestPoint=point=>{if(point=="before-adoption"){Interlocked.Increment(ref attempts);throw new IOException("Injected checkpoint fault");}};
        try{engine.PackAsync("data",4096).GetAwaiter().GetResult();}catch(IOException){}
        for(int tick=0;tick<5;tick++){engine.ResumePacking();Thread.Sleep(100);}
        Assert(attempts==1&&engine.PackingStatus.PendingFiles==1,"A failed packing attempt started again by itself: "+attempts);
        engine.PackAsync("data",4096,automatic:true).GetAwaiter().GetResult();
        Assert(attempts==1,"An automatic request restarted a failed packing attempt");
        engine.PackingTestPoint=null;engine.PackAsync("data",4096).GetAwaiter().GetResult();
        Assert(engine.PackingStatus.PendingFiles==0,"An explicit retry did not run");
    }
}

internal static class FileHistoryTests
{
    internal static void OffKeepsOnlyWhatAPersonAsksFor()
    {
        var root=Path.Combine(Path.GetTempPath(),"mfe-history-off-"+Guid.NewGuid().ToString("N"));
        VaultOptions Options()=>new(){StorageRoot=Path.Combine(root,"source"),CacheRoot=Path.Combine(root,"cache"),PartSizeBytes=4096,FileHistory=false};
        VaultCredentials Credentials()=>VaultCredentials.KeyFile(Enumerable.Range(0,32).Select(i=>(byte)i).ToArray());
        void Assert(bool value,string message){if(!value)throw new Exception(message);}
        try
        {
            using(var c=Credentials())using(var engine=VaultEngine.Create(Options(),c))
            {
                engine.CreateFile("data");engine.WriteRange("data",0,new byte[]{1,2,3});engine.RecordActivity(engine.GetInfo("data")!.EntryId,"edit","data");
                engine.SaveDueVersionsLocal(DateTimeOffset.MaxValue);engine.PackAsync().GetAwaiter().GetResult();engine.FlushAsync().GetAwaiter().GetResult();
                Assert(!engine.FileHistory&&engine.ListVersions().Count==0&&engine.ListActivity().Items.Count==0&&engine.PendingVersionCount==0,"A drive without file history stored versions or activity");
            }
            using(var c=Credentials())using(var engine=VaultEngine.Open(Options(),c))
            {
                Assert(!engine.FileHistory,"The choice did not survive reopening");
                engine.SaveVersionAsync("data").GetAwaiter().GetResult();Assert(engine.ListVersions().Count==1,"A requested version was not saved");
                engine.Delete("data");engine.FlushAsync().GetAwaiter().GetResult();
                var deleted=engine.ListDeleted().Single();engine.RestoreDeletedAsync(new[]{deleted.Id}).GetAwaiter().GetResult();
                Assert(engine.GetInfo("data")?.Length==3,"The Recycle Bin did not restore the file");
                engine.SetFileHistory(true);engine.WriteRange("data",0,new byte[]{9});engine.RecordActivity(engine.GetInfo("data")!.EntryId,"edit","data");
                int before=engine.ListVersions().Count;engine.SaveDueVersionsLocal(DateTimeOffset.MaxValue);
                Assert(engine.ListVersions().Count>before&&engine.ListActivity().Items.Count==1,"Turning file history on did not resume it");
            }
        }
        finally{if(Directory.Exists(root))Directory.Delete(root,true);}
    }
}
