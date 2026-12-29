using MaterialFileEncryptor.Core;

internal static class EncryptedSnapshotTests
{
    internal static void Run()
    {
        string root=Path.Combine(Path.GetTempPath(),"mfe-snapshot-test-"+Guid.NewGuid().ToString("N"));
        using var credential=VaultCredentials.KeyFile(Enumerable.Range(0,32).Select(i=>(byte)i).ToArray());
        var options=new VaultOptions{StorageRoot=Path.Combine(root,"source"),CacheRoot=Path.Combine(root,"cache")};
        try
        {
            using var engine=VaultEngine.Create(options,credential);
            engine.CreateFile("original");engine.WriteRange("original",0,new byte[]{1,2,3});engine.FlushAsync().GetAwaiter().GetResult();
            engine.WriteRange("original",0,new byte[]{4,5,6});engine.FlushLocalOnly();
            using var started=new ManualResetEventSlim();using var release=new ManualResetEventSlim();
            engine.EncryptedSnapshotTestPoint=()=>{started.Set();if(!release.Wait(TimeSpan.FromSeconds(10)))throw new TimeoutException();};
            var pending=Task.Run(()=>engine.StageEncryptedSnapshotAsync());
            if(!started.Wait(TimeSpan.FromSeconds(10)))throw new Exception("Snapshot never froze history");
            try
            {
                var mutation=Task.Run(()=>{engine.Rename("original","later");engine.WriteRange("later",0,new byte[]{7,8,9});engine.FlushLocalOnly();return engine.EvictCache(long.MaxValue);});
                if(!mutation.Wait(TimeSpan.FromSeconds(5)))throw new Exception("Staging held the namespace lock");
                if(mutation.Result!=0)throw new Exception("Pinned snapshot parts were reclaimed");
            }
            finally{release.Set();}
            using var snapshot=pending.GetAwaiter().GetResult();
            engine.EncryptedSnapshotTestPoint=null;
            using(var restored=VaultEngine.Open(new VaultOptions{StorageRoot=snapshot.StorageRoot,CacheRoot=Path.Combine(root,"restore")},credential))
            {
                byte[] result=new byte[3];restored.ReadRange("original",0,result);
                if(!result.SequenceEqual(new byte[]{4,5,6})||restored.GetInfo("later") is not null)throw new Exception("Snapshot mixed later namespace state");
            }
            if(Directory.GetFiles(snapshot.StorageRoot,"*",SearchOption.AllDirectories).Any(p=>Path.GetFileName(p).Contains("journal",StringComparison.OrdinalIgnoreCase)))throw new Exception("Snapshot copied journal state");
            // Progress reports every staged part, ends with all parts and bytes done, and never moves backwards.
            var reports=new List<(int Done,int Total,long Bytes,long BytesTotal)>();
            using(var counted=engine.StageEncryptedSnapshotAsync((done,total,bytes,bytesTotal)=>reports.Add((done,total,bytes,bytesTotal))).GetAwaiter().GetResult())
            {
                if(reports.Count<2||reports[0].Done!=0)throw new Exception("Snapshot progress did not start at zero");
                var last=reports[^1];
                int stagedParts=Directory.Exists(Path.Combine(counted.StorageRoot,"parts"))?Directory.GetFiles(Path.Combine(counted.StorageRoot,"parts")).Length:0;
                long stagedBytes=stagedParts==0?0:Directory.GetFiles(Path.Combine(counted.StorageRoot,"parts")).Sum(p=>new FileInfo(p).Length);
                if(last.Done!=last.Total||last.Total!=stagedParts||last.Bytes!=stagedBytes||last.BytesTotal<last.Bytes)throw new Exception("Snapshot progress did not finish at the staged totals");
                for(int i=1;i<reports.Count;i++)if(reports[i].Done<reports[i-1].Done||reports[i].Bytes<reports[i-1].Bytes)throw new Exception("Snapshot progress moved backwards");
            }
            // Parts already in storage are listed in place instead of copied; only cache-only parts are staged.
            engine.FlushAsync().GetAwaiter().GetResult();
            engine.CreateFile("cache-only");engine.WriteRange("cache-only",0,new byte[]{10,11,12});engine.FlushLocalOnly();
            var sparseReports=new List<(int Done,int Total,long Bytes,long BytesTotal)>();
            using(var sparse=engine.StageEncryptedSnapshotAsync((done,total,bytes,bytesTotal)=>sparseReports.Add((done,total,bytes,bytesTotal)),true).GetAwaiter().GetResult())
            {
                if(sparse.SourceRoot is null||sparse.SourceParts.Count==0)throw new Exception("Storage-resident parts were not listed");
                foreach(var relative in sparse.SourceParts)
                {
                    if(!File.Exists(Path.Combine(sparse.SourceRoot,relative)))throw new Exception("A listed part is not in storage");
                    if(File.Exists(Path.Combine(sparse.StorageRoot,relative)))throw new Exception("A storage-resident part was copied anyway");
                }
                int stagedParts=Directory.Exists(Path.Combine(sparse.StorageRoot,"parts"))?Directory.GetFiles(Path.Combine(sparse.StorageRoot,"parts")).Length:0;
                if(stagedParts==0)throw new Exception("The mixed snapshot has no cache-only part to prepare");
                var first=sparseReports[0];var last=sparseReports[^1];
                if(first.Total!=sparse.SourceParts.Count+stagedParts||first.Bytes>=first.BytesTotal)throw new Exception("Snapshot progress ignored source-resident parts in its whole-drive total");
                if(last.Done!=last.Total||last.Bytes!=last.BytesTotal)throw new Exception("Snapshot progress did not finish at the whole-drive total");
            }
            // A live backup can publish the cache concurrently without staging a second copy.
            using (var pinned = engine.StageEncryptedSnapshotAsync(null, true, leaseCacheParts: true).GetAwaiter().GetResult())
            {
                if (pinned.CacheRoot == null || pinned.CacheParts.Count == 0 || Directory.Exists(Path.Combine(pinned.StorageRoot, "parts")))
                    throw new Exception("Backup copied cache-only parts instead of leasing them");
                var leased = pinned.CacheParts.Select(relative => Path.Combine(pinned.CacheRoot, relative)).ToArray();
                var before = leased.Select(File.ReadAllBytes).ToArray();
                using var another = engine.StageEncryptedSnapshotAsync(null, true, leaseCacheParts: true).GetAwaiter().GetResult();
                engine.CreateFile("during-upload"); engine.WriteRange("during-upload", 0, new byte[]{13,14,15});
                engine.FlushAsync().GetAwaiter().GetResult();
                another.Dispose();
                engine.EvictCache(long.MaxValue);
                for (int i = 0; i < leased.Length; i++)
                    if (!File.ReadAllBytes(leased[i]).SequenceEqual(before[i])) throw new Exception("Active upload lost its frozen data");
                pinned.Dispose();
                engine.EvictCache(long.MaxValue);
                if (leased.Any(File.Exists)) throw new Exception("Released snapshot retained cache pins");
                using var next = engine.StageEncryptedSnapshotAsync().GetAwaiter().GetResult();
                using var reopened = VaultEngine.Open(new VaultOptions{StorageRoot=next.StorageRoot,CacheRoot=Path.Combine(root,"next")},credential);
                var result = new byte[3]; reopened.ReadRange("during-upload", 0, result);
                if (!result.SequenceEqual(new byte[]{13,14,15})) throw new Exception("Next snapshot missed the concurrent write");
            }
            using var cancelled=new CancellationTokenSource();cancelled.Cancel();
            try{engine.StageEncryptedSnapshotAsync(cancelled.Token).GetAwaiter().GetResult();throw new Exception("Cancelled snapshot succeeded");}catch(OperationCanceledException){}
            string staged=snapshot.StorageRoot;snapshot.Dispose();if(Directory.Exists(staged))throw new Exception("Snapshot lease leaked its staging folder");
        }
        finally{if(Directory.Exists(root))Directory.Delete(root,true);}
    }
}
