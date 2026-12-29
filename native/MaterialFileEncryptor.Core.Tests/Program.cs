using System.Security.Cryptography;
using System.Text;
using MaterialFileEncryptor.Core;

if (args.Length > 0 && args[0] == "--registry-fixture") return await RegistryFixture.RunAsync(args[1..]);
if (args.Length > 0 && args[0] == "--native-child-trace") { await NativeChildTraceTests.RunAsync(args); return 0; }
if (args.Length == 2 && args[0] == "--native-trace-child") { await NativeChildTraceTests.ChildAsync(args[1]); return 0; }

var cases = new (string,Action)[] {
    ("entry addition time survives edits, imports, packing and history",EntryAdditionTime),
    ("duplicate cache reviews exact current and historical copies",DuplicateCacheTests.ReviewAndRelease),
    ("duplicate cache rejects corrupt and longer copies",DuplicateCacheTests.RecheckContents),
    ("duplicate cache protects pins, snapshots, pending and remote copies",DuplicateCacheTests.Protection),
    ("published cache direct reads and offline pins",PublishedCacheTests.DirectReadsAndPins),
    ("published cache preserves history materialization",PublishedCacheTests.HistoryCopies),
    ("published cache protects pinned, open and snapshot copies",PublishedCacheTests.ProtectedCopies),
    ("published cache retries after concurrent writes and snapshot release",PublishedCacheTests.DeferredRelease),
    ("published cache rejects tampering with an unchanged timestamp",PublishedCacheTests.ReauthenticateBeforeRelease),
    ("published cache keeps interrupted and missing source copies",PublishedCacheTests.InterruptedPublication),
    ("conflict review choices preserve history and survive reopen",ConflictReviewTests.Choices),
    ("conflict review rejects stale versions and renamed review paths",ConflictReviewTests.Stale),
    ("conflict review opposite offline choices converge without content loss",ConflictReviewTests.Concurrent),
    ("conflict review acknowledgements require observed causal ancestry and exact pair",ConflictReviewTests.UnobservedAcknowledgement),
    ("conflict review deletion choices preserve edited history and intent",ConflictReviewTests.Unsupported),
    ("conflict review deletion rejects stale and unseen concurrent changes",ConflictReviewTests.DeletionStale),
    ("conflict review opposite deletion choices remain actionable in both orders",ConflictReviewTests.DeletionConcurrent),
    ("conflict review file rename choices retain identity and both histories",ConflictReviewTests.RenameChoices),
    ("conflict review rename rollback preserves names handles and third-party destinations",ConflictReviewTests.RenameRollback),
    ("conflict review bounded pages do not skip or duplicate independent pairs",ConflictReviewTests.Paging),
    ("conflict review recovery survives renamed deleted and occupied historical parents",ConflictReviewTests.RecoveryParents),
    ("encrypted snapshot stages a frozen pending history outside namespace lock",EncryptedSnapshotTests.Run),
    ("filename path index survives cold lookup and namespace mutations",FilenamePathIndexTests.Run),
    ("history batches preserve immutable publication and cancellation",HistoryBatchTests.Run),
    ("packing writer admissions, snapshots and namespace races",PackingTests.Races),
    ("packing cancellation and checkpoint durability",PackingTests.Durability),
    ("packing cancellation stays paused across reopen",PackingTests.PauseResume),
    ("packing older cancellation preserves newer request generation",PackingTests.CancellationGeneration),
    ("packing publication stalls and exact acknowledgement",PackingTests.Publication),
    ("packing authenticates and repairs pre-existing source ciphertext",PackingTests.SourceAuthentication),
    ("packing dense 80 MiB physical caps and bounded records",PackingTests.Dense),
    ("backup packing repacks a 1 MiB drive to 80 MiB parts",PackingTests.BackupRepacksSmallDriveTarget),
    ("a copy in 1 MiB writes fills one part and publishes it once",OpenPartTests.CopyFillsOnePart),
    ("sync now during a copy keeps the copied part open and reports no error",OpenPartTests.SyncNowDuringACopyKeepsTheCopyOpen),
    ("append preparation allocations stay bounded as a copy grows",OpenPartTests.CopyPreparationAllocationsStayBounded),
    ("mounted file information skips encrypted part statistics",OpenPartTests.MountedFileInfoDoesNotCountParts),
    ("sync after one change does not scan the whole drive",OpenPartTests.SyncAfterOneChangeDoesNotScanTheWholeDrive),
    ("repeated records share one encrypted part availability probe",OpenPartTests.RepeatedPartAvailabilityChecksAreCached),
    ("many small files publish together and read back intact",OpenPartTests.ManySmallFilesPublishTogether),
    ("repeated sync does not re-read the whole history",OpenPartTests.RepeatedSyncDoesNotRereadHistory),
    ("open parts seal at the physical cap",OpenPartTests.FullPartsSealAtTheCap),
    ("open parts seal on idle, flush, snapshot and lock",OpenPartTests.SealingAndPublication),
    ("an interrupted open part recovers on reopen",OpenPartTests.InterruptedPartRecovers),
    ("changes after an open part wait for their parents",OpenPartTests.LaterChangesWaitForTheirParents),
    ("an explicit flush seals a stranded part",OpenPartTests.StrandedPartIsSealedByAFlush),
    ("clearing unfinished copies deletes only unused leftovers",ReclaimTests.OnlyLeftoversAreCleared),
    ("clearing keeps exported and open file content",ReclaimTests.HeldPartsSurvive),
    ("clearing refuses without a preview, readable history or storage",ReclaimTests.RefusalsDeleteNothing),
    ("interrupted clearing leaves a complete drive",ReclaimTests.InterruptionLeavesAValidDrive),
    ("a failed packing attempt waits for a retry",ReclaimTests.FailedPackingWaitsForARetry),
    ("clearing keeps a running import's parts",ReclaimTests.RunningImportSurvives),
    ("a drive without file history keeps the Recycle Bin and requested versions",FileHistoryTests.OffKeepsOnlyWhatAPersonAsksFor),
    ("metadata past 32 MiB saves, publishes and reopens",OpenPartTests.LargeMetadata),
    ("encrypted activity snapshots, paging, tamper refusal and upgrade",ActivityTests.Run),
    ("hydration runs outside core and callback locks before atomic mutation",HydrationConcurrency),
    ("independent earlier deletion requires explicit selection",ExplicitDescendants),
    ("separate filesystem child deletions restore with original directory identity",SeparateDeletes),
    ("bulk recycle restore keeps same-path generations independent",BulkGenerations),
    ("recycle restore binds deletion generation and fails atomically",RecycleAtomic),
    ("copy upgrade rejects every original folder overlap before writing",UpgradeIsolation),
    ("metadata discovery never hydrates advertised encrypted chunks",LazyDiscovery),
    ("history restore replaces same logical file and idle timer is inert",HistoryCurrentRestore),
    ("historical restore isolates deleted open-handle identity",()=>RestoreOpenIdentity(false)),
    ("recycle restore isolates deleted open-handle identity",()=>RestoreOpenIdentity(true)),
    ("batched deletion skips recycle entries while retaining earlier history",PermanentDelete),
    ("batch lookup and cached part counts track namespace and content edits",BatchLookupAndPartCounts),
    ("journal mutation batches use one durable flush",JournalBatchFlush),
    ("surviving concurrent edit retains quiet-save scheduling beside an orphan",ConcurrentOrphanDue),
    ("history missing content is unavailable and restore fails closed",MissingHistory),
    ("recycled subtree conflict restores under one new root",SubtreeRestore),
    ("legacy format remains readable and copy upgrades safely",Legacy),
    ("copy upgrade preserves original and recoverable history",CopyUpgrade),
    ("version history, quiet saves and recycle persistence",History),
    ("format 3 bounded authenticated blocks and unchanged block reuse",FixedChunks),
    ("random access, sparse growth, truncate, atomic rename and stable handles",RandomAccess),
    ("credential wrapping, key file and raw master restore",Credentials),
    ("a cache left by another vault is moved aside, never deleted",ForeignCache),
    ("case folding, traversal and Windows reserved names",Paths),
    ("physical ciphertext caps, packed records and explicit resplit",Caps),
    ("authenticated record tamper is rejected",Tamper),
    ("offline pin, dirty journal recovery and queued publication",Offline),
    ("independent devices preserve concurrent file edits",Conflicts),
    ("incomplete incoming version preserves last usable view",Incomplete),
    ("pinned, open and dirty ciphertext cannot be evicted",Eviction),
    ("concurrent directory deletion preserves visible descendant edits",DirectoryConflict),
    ("remote deletion retains open-handle content",RemoteOpen),
    ("root and managed-child symbolic links are rejected",Links),
    ("folder pin inheritance and sparse terabyte lengths",FolderPin),
    ("targeted release removes only selected clean cache parts",TargetedRelease),
    ("targeted release protects pins, open, dirty, pending and offline state",TargetedProtection),
    ("targeted release preserves shared and orphaned ciphertext",TargetedShared),
    ("targeted release authenticates source before deleting cache",TargetedAuthentication),
    ("split storage reads parts held in a folder location",SplitStorageTests.FolderLocation),
    ("split storage names a disconnected location and recovers on reconnect",SplitStorageTests.MissingLocation),
    ("split storage refuses a damaged folder copy",SplitStorageTests.DamagedFolderCopy),
    ("split storage fetches registry parts outside locks and authenticates them",SplitStorageTests.RegistryHydration),
    ("split storage eviction keeps a cached part whose only copy is offline",SplitStorageTests.EvictionKeepsOnlyCopy),
    ("split storage mirror opens as a storage folder and serves reads",SplitStorageTests.MirrorOpensAndServesReads),
    ("split storage rules pin parts by drive path",SplitStorageTests.RulePatterns),
    ("split storage refuses a damaged placement file without deleting",SplitStorageTests.DamagedPlacementFile),
};
if(args.Length==2 && args[0]=="crash-write") {
    var options=Options(args[1]); using var c=VaultCredentials.Password("strong test credential"); var v=VaultEngine.Open(options,c);
    v.CreateFile("recovered.txt");v.WriteRange("recovered.txt",0,Encoding.UTF8.GetBytes("journal survives abrupt termination"));v.FlushAsync().GetAwaiter().GetResult();
    Environment.Exit(0);
}
var failed=0;
if(args.Length==2 && args[0]=="filter") cases=cases.Where(c=>c.Item1.Contains(args[1],StringComparison.OrdinalIgnoreCase)).ToArray();
if(args.Length==2 && args[0]=="filter-exclude") cases=cases.Where(c=>!c.Item1.Contains(args[1],StringComparison.OrdinalIgnoreCase)).ToArray();
foreach(var (name,test) in cases) {try {test();Console.WriteLine("PASS "+name);}catch(Exception e){failed++;Console.Error.WriteLine("FAIL "+name+": "+e);}}
Console.WriteLine($"{cases.Length-failed}/{cases.Length} checks passed");
return failed==0?0:1;

static void EntryAdditionTime()
{
    var root = Temp();
    try
    {
        DateTimeOffset? added;
        DateTimeOffset? imported;
        using (var vault = Create(root))
        {
            var before = DateTimeOffset.UtcNow;
            vault.CreateFile("first");
            added = vault.GetInfo("first")!.AddedUtc;
            Assert(added is { } instant && instant >= before && instant <= DateTimeOffset.UtcNow && instant.Offset == TimeSpan.Zero);
            vault.SetBasicInfo("first", createdUtc: DateTimeOffset.UnixEpoch, modifiedUtc: DateTimeOffset.UnixEpoch);
            vault.Rename("first", "renamed");
            vault.FlushLocalOnly();
            // Reopen the journal before disposal or a full checkpoint can mask a replay omission.
            var replayCache = Directory.CreateDirectory(Path.Combine(root, "replay")).FullName;
            foreach (var file in Directory.GetFiles(Path.Combine(root, "cache"), "journal*.mfe"))
                File.Copy(file, Path.Combine(replayCache, Path.GetFileName(file)));
            using (var replayed = Open(root, "replay"))
                Assert(replayed.GetInfo("renamed")!.AddedUtc == added);
            vault.WriteRange("renamed", 0, "new data"u8);
            vault.FlushLocalOnly();
            Assert(vault.EnumerateFiles().Single().AddedUtc == added);
            var id = vault.GetInfo("renamed")!.EntryId;
            vault.SaveVersionAsync("renamed").GetAwaiter().GetResult();
            var saved = vault.ListVersions(id).Single();
            vault.PackAsync("renamed", 4096).GetAwaiter().GetResult();
            Assert(vault.GetInfo("renamed")!.AddedUtc == added);
            vault.RestoreVersionAsync(saved.Id).GetAwaiter().GetResult();
            Assert(vault.GetInfo("renamed")!.AddedUtc == added);

            using var staging = vault.BeginImport("imported");
            staging.Write(0, "sample"u8);
            Assert(vault.GetInfo("imported") is null);
            before = DateTimeOffset.UtcNow;
            staging.Commit();
            imported = vault.GetInfo("imported")!.AddedUtc;
            Assert(imported >= before && imported <= DateTimeOffset.UtcNow);
            vault.FlushAsync().GetAwaiter().GetResult();
        }
        using var reopened = Open(root, "fresh-cache");
        Assert(reopened.GetInfo("renamed")!.AddedUtc == added);
        Assert(reopened.GetInfo("imported")!.AddedUtc == imported);
        var legacy = VaultCrypto.Deserialize<Entry>("{}"u8.ToArray());
        Assert(legacy.AddedUtc is null);
        Assert(!Encoding.UTF8.GetString(VaultCrypto.Serialize(legacy)).Contains("AddedUtc"));
    }
    finally { Directory.Delete(root, true); }
}

static VaultOptions Options(string root,string cache="cache",long cap=1024) => new() { StorageRoot=Path.Combine(root,"source"),CacheRoot=Path.Combine(root,cache),PartSizeBytes=cap };
static void Assert(bool result,string message="Assertion failed") {if(!result)throw new Exception(message);}
static void Equal(byte[] expected,byte[] actual) => Assert(expected.SequenceEqual(actual),"Bytes differ.");
static void Throws<T>(Action action) where T:Exception {try{action();}catch(T){return;}throw new Exception("Expected "+typeof(T).Name);}
static string Temp() {var p=Path.Combine(Path.GetTempPath(),"mfe-tests-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(p);return p;}
static VaultEngine Create(string root,long cap=1024) {using var c=VaultCredentials.Password("strong test credential");return VaultEngine.Create(Options(root,cap:cap),c);}
static VaultEngine Open(string root,string cache="cache") {using var c=VaultCredentials.Password("strong test credential");return VaultEngine.Open(Options(root,cache),c);}
static byte[] Read(VaultEngine v,string path) {var bytes=new byte[v.GetInfo(path)!.Length];Assert(v.ReadRange(path,0,bytes)==bytes.Length);return bytes;}
static void RandomAccess() {
    var root=Temp();try {using var v=Create(root);v.CreateDirectory("docs");v.CreateFile("docs/a.txt");var a=RandomNumberGenerator.GetBytes(12000);v.WriteRange("docs/a.txt",0,a);Equal(a,Read(v,"DOCS/A.TXT"));
        var patch=Encoding.UTF8.GetBytes("offset patch");v.WriteRange("docs/a.txt",981,patch);patch.CopyTo(a,981);Equal(a,Read(v,"docs/a.txt"));
        v.SetLength("docs/a.txt",15000);var extended=Read(v,"docs/a.txt");Equal(a,extended[..a.Length]);Assert(extended[a.Length..].All(b=>b==0));
        v.SetLength("docs/a.txt",997);v.SetLength("docs/a.txt",1100);Assert(Read(v,"docs/a.txt")[997..].All(b=>b==0),"Truncated bytes reappeared.");
        v.CreateFile("docs/b.txt");v.WriteRange("docs/b.txt",0,"old destination"u8);var id=v.GetInfo("docs/b.txt")!.EntryId;using var lease=v.AcquireOpenById(id);v.Rename("docs/a.txt","docs/b.txt",true);var old=new byte[15];Assert(v.ReadRangeById(id,0,old)==15);Equal("old destination"u8.ToArray(),old);Assert(v.GetInfo("docs/a.txt")==null);v.FlushAsync().GetAwaiter().GetResult();
        using var restored=Open(root,"second");Assert(restored.GetInfo("docs/b.txt")!.Length==1100);Assert(restored.GetInfoById(restored.VaultId).IsDirectory);using var rootLease=restored.AcquireOpenById(restored.VaultId);
        v.Rename("docs","DOCS",false);v.FlushAsync().GetAwaiter().GetResult();using var again=Open(root,"third");Assert(again.Enumerate("").Single().Name=="DOCS","Local "+v.Enumerate("").Single().Name+" remote "+again.Enumerate("").Single().Name);
    } finally{Directory.Delete(root,true);}}
static void Credentials() {
    var root=Temp();try {byte[] master;using(var v=Create(root)){v.CreateFile("secret-name.txt");v.WriteRange("secret-name.txt",0,"secret plaintext marker"u8);v.FlushAsync().GetAwaiter().GetResult();master=v.ExportMasterKey();}
        using(var c=VaultCredentials.Password("wrong"))Throws<VaultCredentialException>(()=>VaultEngine.Open(Options(root),c));
        using(var v=VaultEngine.OpenWithMasterKey(Options(root,"master"),master))Equal("secret plaintext marker"u8.ToArray(),Read(v,"secret-name.txt"));
        Throws<CryptographicException>(()=>VaultEngine.OpenWithMasterKey(Options(root,"bad-master"),RandomNumberGenerator.GetBytes(32)));
        foreach(var file in Directory.EnumerateFiles(root,"*",SearchOption.AllDirectories)) {var raw=File.ReadAllBytes(file);Assert(!Encoding.UTF8.GetString(raw).Contains("secret-name.txt")&&!Encoding.UTF8.GetString(raw).Contains("secret plaintext marker"),"Plaintext leaked to filesystem.");}
        var keyRoot=Path.Combine(root,"keyvault");var bytes=VaultCredentials.GenerateKeyFile();using var cred=VaultCredentials.KeyFile(bytes);using(var v=VaultEngine.Create(Options(keyRoot),cred)){v.CreateFile("key.bin");v.FlushAsync().GetAwaiter().GetResult();}using var opened=VaultEngine.Open(Options(keyRoot),cred);Assert(opened.GetInfo("key.bin")!=null);Throws<ArgumentException>(()=>VaultCredentials.KeyFile(new byte[31]));
    } finally{Directory.Delete(root,true);}}
static void ForeignCache() {
    var root=Temp();
    VaultOptions At(string storage,string cache)=>new(){StorageRoot=Path.Combine(root,storage),CacheRoot=Path.Combine(root,cache),PartSizeBytes=1024};
    VaultEngine New(string storage,string cache){using var c=VaultCredentials.Password("strong test credential");return VaultEngine.Create(At(storage,cache),c);}
    VaultEngine Reopen(string storage,string cache){using var c=VaultCredentials.Password("strong test credential");return VaultEngine.Open(At(storage,cache),c);}
    try {
        // Vault A writes through the shared cache folder.
        using(var a=New("a-source","cache")){Assert(a.PreviousCacheMovedTo==null,"a clean cache is not moved");a.CreateFile("a.txt");a.WriteRange("a.txt",0,"vault a"u8);a.FlushAsync().GetAwaiter().GetResult();}
        // A new vault B on the same cache folder succeeds; A's cache is kept beside it.
        string? keptA;
        using(var b=New("b-source","cache")){keptA=b.PreviousCacheMovedTo;Assert(keptA!=null&&File.Exists(Path.Combine(keptA,"vault.json")),"the earlier vault cache is kept aside");b.CreateFile("b.txt");b.WriteRange("b.txt",0,"vault b"u8);b.FlushAsync().GetAwaiter().GetResult();}
        // Reopening A on the cache that now belongs to B also recovers, and A's data comes back from its storage.
        using(var a=Reopen("a-source","cache")){Assert(a.PreviousCacheMovedTo!=null&&a.PreviousCacheMovedTo!=keptA,"the other vault cache is moved aside on open");Equal("vault a"u8.ToArray(),Read(a,"a.txt"));}
        // A configuration too damaged to identify is moved aside rather than reported as damage.
        var damaged=Path.Combine(root,"damaged");Directory.CreateDirectory(damaged);File.WriteAllText(Path.Combine(damaged,"vault.json"),"not a vault");
        using(var c=New("c-source","damaged"))Assert(c.PreviousCacheMovedTo!=null&&File.ReadAllText(Path.Combine(c.PreviousCacheMovedTo,"vault.json"))=="not a vault","damaged cache is preserved, not deleted");
        // A folder with only unrelated files is used as before and never moved.
        var plain=Path.Combine(root,"plain");Directory.CreateDirectory(plain);File.WriteAllText(Path.Combine(plain,"notes.txt"),"keep me");
        using(var d=New("d-source","plain"))Assert(d.PreviousCacheMovedTo==null&&File.ReadAllText(Path.Combine(plain,"notes.txt"))=="keep me","unrelated files stay in place");
    } finally{Directory.Delete(root,true);}}
static void Paths() {foreach(var path in new[]{"../a","a/../b","a//b","C:/a","con.txt","LPT1","com².dat","a.","a ","a?b","//server/a"})Throws<ArgumentException>(()=>VaultPath.Normalize(path));Assert(VaultPath.Normalize("\\docs\\a")=="docs/a");var root=Temp();try{using var v=Create(root);v.CreateFile("Readme.txt");Throws<IOException>(()=>v.CreateFile("README.TXT"));}finally{Directory.Delete(root,true);}}
static void Caps() {var root=Temp();try{using var v=Create(root,140000);v.CreateFile("cap.bin");var bytes=RandomNumberGenerator.GetBytes(300000);v.WriteRange("cap.bin",0,bytes);v.FlushAsync().GetAwaiter().GetResult();Assert(v.GetInfo("cap.bin")!.PartCount<5,"Records were not packed.");foreach(var p in Directory.EnumerateFiles(Path.Combine(root,"source","parts")))Assert(new FileInfo(p).Length<=140000);v.SetPartSize(1024);Assert(v.GetInfo("cap.bin")!.PartSizeBytes==140000);v.WriteRange("cap.bin",0,new byte[]{42});bytes[0]=42;Assert(v.GetInfo("cap.bin")!.PartSizeBytes==140000,"Lazy cap change must retain legacy part metadata until resplit.");v.FlushAsync().GetAwaiter().GetResult();Equal(bytes,Read(v,"cap.bin"));var prior=Directory.GetFiles(Path.Combine(root,"source","parts")).Length;v.ResplitAsync("cap.bin",4096).GetAwaiter().GetResult();Assert(v.GetInfo("cap.bin")!.PartSizeBytes==4096);Equal(bytes,Read(v,"cap.bin"));Assert(Directory.GetFiles(Path.Combine(root,"source","parts")).Length>prior,"Previous objects were deleted.");foreach(var p in Directory.EnumerateFiles(Path.Combine(root,"source","parts")))Assert(new FileInfo(p).Length<=140000);Throws<ArgumentOutOfRangeException>(()=>v.SetPartSize(1023));Throws<ArgumentOutOfRangeException>(()=>v.SetPartSize(1073741825));}finally{Directory.Delete(root,true);}}
static void Tamper() {var root=Temp();try{using var v=Create(root);v.CreateFile("t.bin");v.WriteRange("t.bin",0,RandomNumberGenerator.GetBytes(2000));v.FlushAsync().GetAwaiter().GetResult();foreach(var p in Directory.EnumerateFiles(Path.Combine(root,"cache","parts"))){var bytes=File.ReadAllBytes(p);bytes[^1]^=1;File.WriteAllBytes(p,bytes);}Assert(Read(v,"t.bin").Length==2000,"Clean cache did not recover from authenticated source."); foreach(var folder in new[]{"cache","source"})foreach(var p in Directory.EnumerateFiles(Path.Combine(root,folder,"parts"))){var bytes=File.ReadAllBytes(p);bytes[^1]^=1;File.WriteAllBytes(p,bytes);} Throws<CryptographicException>(()=>Read(v,"t.bin"));}finally{Directory.Delete(root,true);}}
static void Offline() {var root=Temp();try{using(var v=Create(root)){v.CreateFile("offline.txt");v.WriteRange("offline.txt",0,"available offline"u8);v.FlushAsync().GetAwaiter().GetResult();v.SetPinnedAsync("offline.txt",true).GetAwaiter().GetResult();}Directory.Move(Path.Combine(root,"source"),Path.Combine(root,"away"));
        var executable=Environment.ProcessPath!;var assembly=System.Reflection.Assembly.GetExecutingAssembly().Location;var psi=new System.Diagnostics.ProcessStartInfo(executable){UseShellExecute=false};if(Path.GetFileNameWithoutExtension(executable)=="dotnet")psi.ArgumentList.Add(assembly);psi.ArgumentList.Add("crash-write");psi.ArgumentList.Add(root);using(var child=System.Diagnostics.Process.Start(psi)!){child.WaitForExit();Assert(child.ExitCode==0);}
        using(var v=Open(root)){Equal("available offline"u8.ToArray(),Read(v,"offline.txt"));Equal("journal survives abrupt termination"u8.ToArray(),Read(v,"recovered.txt"));Assert(v.Status.PendingCommits>0&&!v.Status.IsSourceAvailable);Directory.Move(Path.Combine(root,"away"),Path.Combine(root,"source"));v.SyncAsync().GetAwaiter().GetResult();Assert(v.Status.PendingCommits==0&&v.Status.IsSourceAvailable);}using var remote=Open(root,"remote");Assert(remote.GetInfo("recovered.txt")!=null);
    }finally{Directory.Delete(root,true);}}
static void Conflicts() {var root=Temp();try{using(var initial=Create(root)){initial.CreateFile("shared.txt");initial.WriteRange("shared.txt",0,"base"u8);initial.FlushAsync().GetAwaiter().GetResult();}using var a=Open(root,"a");using var b=Open(root,"b");a.WriteRange("shared.txt",0,"AAAA"u8);b.WriteRange("shared.txt",0,"BBBB"u8);a.FlushAsync().GetAwaiter().GetResult();b.FlushAsync().GetAwaiter().GetResult();a.SyncAsync().GetAwaiter().GetResult();b.SyncAsync().GetAwaiter().GetResult();var views=a.Enumerate("").Select(i=>Encoding.UTF8.GetString(Read(a,i.Path))).Order().ToArray();Assert(views.SequenceEqual(new[]{"AAAA","BBBB"}));Assert(a.Enumerate("").Select(x=>x.Path).SequenceEqual(b.Enumerate("").Select(x=>x.Path)),"Devices diverged."); Assert(a.Enumerate("").Select(x=>x.EntryId).Distinct().Count()==2,"Conflicts share a handle identity."); foreach(var info in a.Enumerate("")){var bytes=new byte[4];Assert(a.ReadRangeById(info.EntryId,0,bytes)==4);Equal(Read(a,info.Path),bytes);}}finally{Directory.Delete(root,true);}}
static void Incomplete() {var root=Temp();try{using(var initial=Create(root)){initial.CreateFile("version.txt");initial.WriteRange("version.txt",0,"old"u8);initial.FlushAsync().GetAwaiter().GetResult();}using var reader=Open(root,"reader");var oldParts=Directory.GetFiles(Path.Combine(root,"source","parts")).ToHashSet();using(var writer=Open(root,"writer")){writer.WriteRange("version.txt",0,"new version"u8);writer.FlushAsync().GetAwaiter().GetResult();}var newest=Directory.GetFiles(Path.Combine(root,"source","parts")).Single(p=>!oldParts.Contains(p));var held=newest+".held";File.Move(newest,held);reader.SyncAsync().GetAwaiter().GetResult();Equal("old"u8.ToArray(),Read(reader,"version.txt"));Assert(reader.Status.PendingIncomingCommits>0);File.Move(held,newest);reader.SyncAsync().GetAwaiter().GetResult();Equal("new version"u8.ToArray(),Read(reader,"version.txt"));}finally{Directory.Delete(root,true);}}
static void Eviction() {var root=Temp();try{using var v=Create(root);v.CreateFile("pinned");v.WriteRange("pinned",0,"keep"u8);v.FlushAsync().GetAwaiter().GetResult();v.SetPinnedAsync("pinned",true).GetAwaiter().GetResult();Assert(v.EvictCache(long.MaxValue)==0);v.SetPinnedAsync("pinned",false).GetAwaiter().GetResult();using(var lease=v.AcquireOpen("pinned"))Assert(v.EvictCache(long.MaxValue)==0);v.WriteRange("pinned",0,"dirty"u8);Assert(v.EvictCache(long.MaxValue)>=0);Equal("dirty"u8.ToArray(),Read(v,"pinned"));v.FlushAsync().GetAwaiter().GetResult();Assert(v.EvictCache(long.MaxValue)>0);Equal("dirty"u8.ToArray(),Read(v,"pinned"));}finally{Directory.Delete(root,true);}}

static void DirectoryConflict() {var root=Temp();try{using(var initial=Create(root)){initial.CreateDirectory("d");initial.CreateFile("d/f");initial.WriteRange("d/f",0,"base"u8);initial.FlushAsync().GetAwaiter().GetResult();}using var a=Open(root,"a");using var b=Open(root,"b");a.Delete("d",true);b.WriteRange("d/f",0,"edit"u8);a.FlushAsync().GetAwaiter().GetResult();b.FlushAsync().GetAwaiter().GetResult();a.SyncAsync().GetAwaiter().GetResult();b.SyncAsync().GetAwaiter().GetResult();Assert(a.Enumerate("").Any(i=>i.Name=="d"),"Surviving edit parent is missing.");Equal("edit"u8.ToArray(),Read(a,"d/f"));Equal(Read(a,"d/f"),Read(b,"d/f"));}finally{Directory.Delete(root,true);}}
static void RemoteOpen() {var root=Temp();try{using(var initial=Create(root)){initial.CreateFile("open");initial.WriteRange("open",0,"open bytes"u8);initial.FlushAsync().GetAwaiter().GetResult();}using var a=Open(root,"a");using var b=Open(root,"b");var id=a.GetInfo("open")!.EntryId;using var lease=a.AcquireOpenById(id);b.Delete("open");b.FlushAsync().GetAwaiter().GetResult();a.SyncAsync().GetAwaiter().GetResult();Assert(a.GetInfo("open")==null);var bytes=new byte[10];Assert(a.ReadRangeById(id,0,bytes)==10);Equal("open bytes"u8.ToArray(),bytes);}finally{Directory.Delete(root,true);}}
static void Links() {var root=Temp();try{Directory.CreateDirectory(Path.Combine(root,"source"));CreateDirectoryLink(Path.Combine(root,"cache"),Path.Combine(root,"source"));Throws<ArgumentException>(()=>Create(root));Directory.Delete(Path.Combine(root,"cache"));Directory.CreateDirectory(Path.Combine(root,"cache"));Directory.CreateDirectory(Path.Combine(root,"source","parts"));CreateDirectoryLink(Path.Combine(root,"cache","parts"),Path.Combine(root,"source","parts"));Throws<ArgumentException>(()=>Create(root));}finally{var child=Path.Combine(root,"cache","parts");if(Directory.Exists(child)&&(File.GetAttributes(child)&FileAttributes.ReparsePoint)!=0)Directory.Delete(child);Directory.Delete(root,true);}}
static void FolderPin() {var root=Temp();try{using var v=Create(root);v.CreateDirectory("p");v.SetPinnedAsync("p",true).GetAwaiter().GetResult();v.CreateFile("p/new");v.WriteRange("p/new",0,"pinned child"u8);v.SetLength("p/new",1L<<40);Assert(v.GetInfo("p/new")!.IsPinned);var tail=new byte[20];Assert(v.ReadRange("p/new",(1L<<40)-20,tail)==20);Assert(tail.All(b=>b==0));v.FlushAsync().GetAwaiter().GetResult();Assert(v.EvictCache(long.MaxValue)==0);v.SetPinnedAsync("p",false).GetAwaiter().GetResult();Assert(!v.GetInfo("p/new")!.IsPinned);}finally{Directory.Delete(root,true);}}

static HashSet<string> CachedParts(string root,string cache="cache") => Directory.GetFiles(Path.Combine(root,cache,"parts"),"*.mfe").ToHashSet(StringComparer.Ordinal);
static void TargetedRelease() {
    var root=Temp();try {
        using var v=Create(root);v.CreateDirectory("selected");v.CreateFile("selected/a");v.WriteRange("selected/a",0,RandomNumberGenerator.GetBytes(1300));v.CreateFile("selected/b");v.WriteRange("selected/b",0,"subtree"u8);
        var selected=CachedParts(root);var expectedBytes=selected.Sum(p=>new FileInfo(p).Length);
        v.CreateFile("unrelated");v.WriteRange("unrelated",0,"retain unrelated cached bytes"u8);v.FlushAsync().GetAwaiter().GetResult();
        var all=CachedParts(root);var unrelated=all.Except(selected).ToHashSet();var sourceParts=Directory.GetFiles(Path.Combine(root,"source","parts")).ToHashSet();var journal=File.ReadAllBytes(Path.Combine(root,"cache","journal.mfe"));
        v.SetPinnedAsync("selected",true).GetAwaiter().GetResult();Assert(v.EvictEntryCache("selected")==0);v.SetPinnedAsync("selected",false).GetAwaiter().GetResult();journal=File.ReadAllBytes(Path.Combine(root,"cache","journal.mfe"));
        Assert(v.EvictEntryCache("SELECTED")==expectedBytes,"Removed-byte count is not the selected ciphertext size.");Assert(CachedParts(root).SetEquals(unrelated),"Unrelated cache content was evicted.");
        Assert(Directory.GetFiles(Path.Combine(root,"source","parts")).ToHashSet().SetEquals(sourceParts),"Source ciphertext changed during cache release.");Equal(journal,File.ReadAllBytes(Path.Combine(root,"cache","journal.mfe")));Assert(v.GetInfo("selected/a")!.Length==1300);Equal("subtree"u8.ToArray(),Read(v,"selected/b"));
        Throws<FileNotFoundException>(()=>v.EvictEntryCache("absent"));Throws<ArgumentException>(()=>v.EvictEntryCache("../selected"));
    }finally{Directory.Delete(root,true);}
}
static void TargetedProtection() {
    var root=Temp();try {
        using var v=Create(root);v.CreateDirectory("p");v.CreateFile("p/file");v.WriteRange("p/file",0,RandomNumberGenerator.GetBytes(1300));v.FlushAsync().GetAwaiter().GetResult();
        v.SetPinnedAsync("p",true).GetAwaiter().GetResult();Assert(v.EvictEntryCache("p/file")==0,"An inherited folder pin was ignored.");v.SetPinnedAsync("p",false).GetAwaiter().GetResult();
        using(var lease=v.AcquireOpen("p/file"))Assert(v.EvictEntryCache("p/file")==0,"An open file was evicted.");
        v.WriteRange("p/file",0,"dirty"u8);var dirty=CachedParts(root);Assert(v.EvictEntryCache("p/file")==0,"Dirty file's unchanged published chunks were evicted.");Assert(CachedParts(root).SetEquals(dirty));
        Directory.Move(Path.Combine(root,"source"),Path.Combine(root,"away"));Assert(v.EvictEntryCache("p")==0,"Offline cache release returned removed bytes.");v.FlushAsync().GetAwaiter().GetResult();Assert(v.Status.PendingCommits>0);Assert(v.EvictEntryCache("p/file")==0);Assert(CachedParts(root).SetEquals(dirty));
        Directory.Move(Path.Combine(root,"away"),Path.Combine(root,"source"));Assert(v.EvictEntryCache("p/file")==0,"Unpublished commit chunks were evicted.");Assert(CachedParts(root).SetEquals(dirty));v.SyncAsync().GetAwaiter().GetResult();Assert(v.Status.PendingCommits==0);Assert(v.EvictEntryCache("p/file")>0);
    }finally{Directory.Delete(root,true);}
}
static void TargetedShared() {
    var root=Temp();try {
        using(var initial=Create(root)){initial.CreateFile("shared");initial.WriteRange("shared",0,RandomNumberGenerator.GetBytes(1500));initial.FlushAsync().GetAwaiter().GetResult();}
        using var a=Open(root,"a");using var b=Open(root,"b");a.WriteRange("shared",0,"AAAA"u8);b.WriteRange("shared",0,"BBBB"u8);a.FlushAsync().GetAwaiter().GetResult();b.FlushAsync().GetAwaiter().GetResult();a.SyncAsync().GetAwaiter().GetResult();
        var files=a.Enumerate("");Assert(files.Count==2);var target=files[0];var other=files[1];var otherBytes=Read(a,other.Path);var targetBytes=Read(a,target.Path);var before=CachedParts(root,"a");
        Assert(a.EvictEntryCache(target.Path)>0);var removed=before.Except(CachedParts(root,"a")).ToArray();Assert(removed.Length==1,"A shared part or unrelated historical part was evicted.");
        Equal(otherBytes,Read(a,other.Path));Assert(before.Except(CachedParts(root,"a")).SequenceEqual(removed),"Reading the other entry had to refetch its shared cache content.");Equal(targetBytes,Read(a,target.Path));
        using var lease=a.AcquireOpenById(other.EntryId);a.Delete(other.Path);a.FlushAsync().GetAwaiter().GetResult();var withOrphan=CachedParts(root,"a");Assert(a.EvictEntryCache(target.Path)>0);var after=CachedParts(root,"a");Assert(withOrphan.Except(after).Count()==1,"An orphaned open handle's shared part was evicted.");var openedBytes=new byte[other.Length];Assert(a.ReadRangeById(other.EntryId,0,openedBytes)==openedBytes.Length);Equal(otherBytes,openedBytes);Assert(CachedParts(root,"a").SetEquals(after),"Orphaned content had to be refetched after targeted release.");
    }finally{Directory.Delete(root,true);}
}
static void TargetedAuthentication() {
    var root=Temp();try {
        using var v=Create(root);v.CreateFile("verified");v.WriteRange("verified",0,RandomNumberGenerator.GetBytes(2000));v.FlushAsync().GetAwaiter().GetResult();var before=CachedParts(root);var sourcePart=Directory.GetFiles(Path.Combine(root,"source","parts")).Last();var bytes=File.ReadAllBytes(sourcePart);bytes[^1]^=1;File.WriteAllBytes(sourcePart,bytes);
        Throws<CryptographicException>(()=>v.EvictEntryCache("verified"));Assert(CachedParts(root).SetEquals(before),"Cache changed before all source copies authenticated.");Assert(Read(v,"verified").Length==2000);
    }finally{Directory.Delete(root,true);}
}

static void FixedChunks() {
    var root=Temp();try {using var v=Create(root,4096);v.CreateFile("a");v.CreateFile("b");var bytes=RandomNumberGenerator.GetBytes(9000);v.WriteRange("a",0,bytes);v.WriteRange("b",0,bytes);v.FlushAsync().GetAwaiter().GetResult();Assert(v.GetInfo("a")!.PartCount==3);var before=Directory.GetFiles(Path.Combine(root,"source","parts")).Select(Path.GetFileName).ToHashSet();Assert(before.Count==6);Assert(before.All(p=>p!.Length==36),"Packed immutable part identifiers must be 32 hex characters.");v.WriteRange("a",4500,new byte[]{42});v.FlushAsync().GetAwaiter().GetResult();var after=Directory.GetFiles(Path.Combine(root,"source","parts"));Assert(after.Length==7,"Unchanged chunks were rewritten.");Assert(after.All(p=>new FileInfo(p).Length<=4096));Throws<ArgumentOutOfRangeException>(()=>v.SetPartSize(90000001));bytes[4500]=42;Equal(bytes,Read(v,"a"));}finally{Directory.Delete(root,true);}
}
static void RestoreOpenIdentity(bool recycled)
{
    var root=Temp();
    try
    {
        using(var v=Create(root))
        {
            v.CreateFile("held");v.WriteRange("held",0,"old"u8);v.SaveVersionAsync("held").GetAwaiter().GetResult();
            var version=v.ListVersions().Single().Id;var original=v.GetInfo("held")!.EntryId;
            var first=v.AcquireOpenById(original);var second=v.AcquireOpenById(original);
            try
            {
                v.Delete("held");v.FlushAsync().GetAwaiter().GetResult();
                if(recycled)v.RestoreDeletedAsync(new[]{v.ListDeleted().Single().Id}).GetAwaiter().GetResult();
                else v.RestoreVersionAsync(version).GetAwaiter().GetResult();
                v.WriteRangeById(original,0,"new"u8);
                Equal("old"u8.ToArray(),Read(v,"held"));
                Assert(v.GetInfo("held")!.EntryId!=original,"Restored live entry reused an orphaned handle identity.");
                var held=new byte[3];Assert(v.ReadRangeById(original,0,held)==3);Equal("new"u8.ToArray(),held);
                first.Dispose();v.SetLengthById(original,2);Assert(v.GetInfoById(original).Length==2);Assert(v.GetInfo("held")!.Length==3);
                v.DeleteById(original);Assert(v.GetInfo("held")!=null,"Deleted orphan handle removed the restored live entry.");
                var versionCount=v.ListVersions().Count;
                v.SaveDueVersionsAsync(DateTimeOffset.MaxValue).GetAwaiter().GetResult();
                Assert(v.PendingVersionCount==0,"Orphan write left an impossible quiet-save version pending.");
                Assert(v.ListVersions().Count==versionCount,"Orphan write produced a version without a live path.");
                v.FlushAsync().GetAwaiter().GetResult();
                second.Dispose();Throws<FileNotFoundException>(()=>v.GetInfoById(original));
                v.SaveDueVersionsAsync(DateTimeOffset.MaxValue).GetAwaiter().GetResult();
                Assert(v.PendingVersionCount==0,"Closed orphan left an impossible quiet-save version pending.");
            }
            finally {first.Dispose();second.Dispose();}
        }
        using var reopened=Open(root,"replica");Equal("old"u8.ToArray(),Read(reopened,"held"));
    }
    finally {Directory.Delete(root,true);}
}
static void PermanentDelete()
{
    var root=Temp();
    try
    {
        string entryId,earlierVersion;int historyCount;
        using(var v=Create(root))
        {
            v.CreateFile("record.txt");entryId=v.GetInfo("record.txt")!.EntryId;
            v.WriteRange("record.txt",0,"earlier contents"u8);v.SaveVersionAsync("record.txt").GetAwaiter().GetResult();
            earlierVersion=v.ListVersions(entryId).Single().Id;
            v.WriteRange("record.txt",0,"current contents"u8);v.SaveVersionAsync("record.txt").GetAwaiter().GetResult();
            historyCount=v.ListVersions(entryId).Count;
            v.DeleteById(entryId,false,false);
            Assert(v.GetInfo("record.txt")==null,"The selected live file remains.");
            Assert(v.ListDeleted().Count==0,"A skip-Recycle-Bin delete created a deleted entry.");
            Assert(v.ListVersions(entryId).Count==historyCount,"Earlier saved versions were removed.");
            v.FlushAsync().GetAwaiter().GetResult();
        }
        using(var reopened=Open(root))
        {
            Assert(reopened.ListDeleted().Count==0,"The Recycle Bin entry appeared after reopen.");
            Assert(reopened.ListVersions(entryId).Count==historyCount,"Earlier saved versions did not survive reopen.");
            reopened.RestoreVersionAsync(earlierVersion).GetAwaiter().GetResult();
            Equal("earlier contents"u8.ToArray(),Read(reopened,"record.txt"));
        }
    }
    finally{Directory.Delete(root,true);}
}
static void BatchLookupAndPartCounts()
{
    var root=Temp();
    try
    {
        using var v=Create(root,cap:1024);
        v.CreateDirectory("Folder");
        v.CreateDirectory("Folder/Nested");
        foreach(var path in new[]{"z.txt","a.txt","Folder/m.txt","Folder/Nested/n.txt"})
        {
            v.CreateFile(path);
            v.WriteRange(path,0,RandomNumberGenerator.GetBytes(4200));
        }
        var recursive=new List<string>();
        void Walk(string parent)
        {
            foreach(var entry in v.Enumerate(parent))
            {
                if(entry.IsDirectory)Walk(entry.Path);
                else recursive.Add(entry.Path);
            }
        }
        Walk("");
        Assert(v.EnumerateFiles().Select(entry=>entry.Path).SequenceEqual(recursive),"Flat enumeration changed the per-folder file order.");
        var a=v.GetInfo("a.txt")!;
        var selected=v.GetInfoByIds(new[]{a.EntryId,"missing-entry"});
        Assert(selected.Count==1&&selected.TryGetValue(a.EntryId,out var selectedInfo)&&selectedInfo.Path=="a.txt"&&selectedInfo.PartCount==a.PartCount,"Batch lookup did not resolve exactly the requested live entry.");
        Assert(v.GetInfoById(a.EntryId).PartCount==a.PartCount,"Cached part count did not match the initial entry.");
        var before=a.PartCount;
        v.WriteRange("a.txt",a.Length,RandomNumberGenerator.GetBytes(6000));
        var after=v.GetInfo("a.txt")!;
        Assert(after.VersionId!=a.VersionId&&after.PartCount>before,"Part count cache did not refresh after a content edit replaced the entry version.");
    }
    finally{Directory.Delete(root,true);}
}
static void JournalBatchFlush()
{
    var root=Temp();
    try
    {
        using(var v=Create(root))
        {
            string[] ids=["batch-a.txt","batch-b.txt","batch-c.txt"];
            foreach(var path in ids)v.CreateFile(path);
            v.FlushLocalOnly();
            var before=v.DurableJournalFlushCount;
            foreach(var path in ids)v.DeleteById(v.GetInfo(path)!.EntryId,false,false);
            v.FlushLocalOnly();
            Assert(v.DurableJournalFlushCount==before+1,"One local journal flush must durably append the complete mutation batch.");
            foreach(var path in ids)Assert(v.GetInfo(path)==null,"A batched deletion remains in the live namespace.");
        }
        using(var reopened=Open(root))
            foreach(var path in new[]{"batch-a.txt","batch-b.txt","batch-c.txt"})Assert(reopened.GetInfo(path)==null,"A batched deletion reappeared after reopen.");
    }
    finally{Directory.Delete(root,true);}
}
static void ConcurrentOrphanDue()
{
    var root=Temp();
    try
    {
        using(var initial=Create(root)){initial.CreateFile("shared");initial.WriteRange("shared",0,"base"u8);initial.SaveVersionAsync().GetAwaiter().GetResult();}
        using var a=Open(root,"a");using var b=Open(root,"b");
        var original=a.GetInfo("shared")!.EntryId;var lease=a.AcquireOpenById(original);
        try
        {
            a.Delete("shared");a.FlushAsync().GetAwaiter().GetResult();
            b.WriteRange("shared",0,"edit"u8);b.FlushAsync().GetAwaiter().GetResult();
            a.SyncAsync().GetAwaiter().GetResult();
            Equal("edit"u8.ToArray(),Read(a,"shared"));
            var liveId=a.GetInfo("shared")!.EntryId;
            Assert(liveId!=original,"Surviving concurrent live entry reused held orphan identity.");
            using var liveLease=a.AcquireOpenById(liveId);
            a.WriteRangeById(original,0,"held"u8);Equal("edit"u8.ToArray(),Read(a,"shared"));
            a.SyncAsync().GetAwaiter().GetResult();b.SyncAsync().GetAwaiter().GetResult();a.SyncAsync().GetAwaiter().GetResult();
            Assert(a.GetInfo("shared")!.EntryId==liveId&&b.GetInfo("shared")!.EntryId==liveId,"Persisted live identity changed during repeated device replay.");
            var heldBytes=new byte[4];Assert(a.ReadRangeById(original,0,heldBytes)==4);Equal("held"u8.ToArray(),heldBytes);
            var liveBytes=new byte[4];Assert(a.ReadRangeById(liveId,0,liveBytes)==4);Equal("edit"u8.ToArray(),liveBytes);
            a.WriteRange("shared",0,"live"u8);
            Assert(a.PendingVersionCount>0,"Live concurrent edit was mistaken for an orphan and lost its quiet-save schedule.");
            lease.Dispose();
            Assert(a.PendingVersionCount>0,"Closing the old orphan removed the live quiet-save schedule.");
            a.SaveDueVersionsAsync(DateTimeOffset.MaxValue).GetAwaiter().GetResult();
            Assert(a.PendingVersionCount==0);Assert(a.ListVersions().Any(v=>!v.Deleted&&v.Path=="shared"),"Live concurrent edit has no saved version.");
            Equal("live"u8.ToArray(),Read(a,"shared"));
            a.SyncAsync().GetAwaiter().GetResult();b.SyncAsync().GetAwaiter().GetResult();
            Assert(a.GetInfo("shared")!.EntryId==liveId&&b.GetInfo("shared")!.EntryId==liveId);
            using var reopened=Open(root,"reopened");Assert(reopened.GetInfo("shared")!.EntryId==liveId);Equal("live"u8.ToArray(),Read(reopened,"shared"));
        }
        finally{lease.Dispose();}
    }
    finally{Directory.Delete(root,true);}
}
static void History() {
    var root=Temp();try {using(var v=Create(root)){v.CreateDirectory("folder");v.CreateFile("folder/a");v.WriteRange("folder/a",0,"first"u8);v.SaveDueVersionsAsync(DateTimeOffset.UtcNow.AddSeconds(29)).GetAwaiter().GetResult();Assert(v.ListVersions().Count==0);v.SaveDueVersionsAsync(DateTimeOffset.UtcNow.AddSeconds(31)).GetAwaiter().GetResult();Assert(v.ListVersions().Count==1);var first=v.ListVersions().Single();v.WriteRange("folder/a",0,"later"u8);v.SaveVersionAsync("folder/a").GetAwaiter().GetResult();v.RestoreVersionAsync(first.Id).GetAwaiter().GetResult();Assert(v.Enumerate("folder").Count==1,"History restore must replace the same logical file.");Equal("first"u8.ToArray(),Read(v,"folder/a"));v.Delete("folder",true);v.FlushAsync().GetAwaiter().GetResult();Assert(v.ListDeleted().Count==2);var dir=v.ListDeleted().Single(x=>x.IsDirectory);v.RestoreDeletedAsync(new[]{dir.Id}).GetAwaiter().GetResult();Assert(v.GetInfo("folder/a")!=null);v.Delete("folder",true);v.FlushAsync().GetAwaiter().GetResult();v.EmptyRecycleBinAsync().GetAwaiter().GetResult();Assert(v.ListDeleted().Count==0);Assert(v.ListVersions().Any(x=>x.Deleted));}using var replica=Open(root,"replica");Assert(replica.ListDeleted().Count==0);Assert(replica.ListVersions().Any(x=>x.Deleted));}finally{Directory.Delete(root,true);}
}

static void CopyUpgrade() {
    var root=Temp();var dest=Temp();try{using var v=Create(root);v.CreateFile("original");v.WriteRange("original",0,"old bytes"u8);v.SaveVersionAsync().GetAwaiter().GetResult();var old=v.ListVersions().Single();v.WriteRange("original",0,"new bytes"u8);v.SaveVersionAsync().GetAwaiter().GetResult();using var credentials=VaultCredentials.Password("different upgrade credential");using(var upgraded=v.CopyUpgradeAsync(Options(dest),credentials).GetAwaiter().GetResult()){Equal("new bytes"u8.ToArray(),Read(upgraded,"original"));Assert(upgraded.ListVersions().Count==2);upgraded.RestoreVersionAsync(old.Id).GetAwaiter().GetResult();Assert(upgraded.Enumerate("").Count==1);Equal("old bytes"u8.ToArray(),Read(upgraded,"original"));}Equal("new bytes"u8.ToArray(),Read(v,"original"));using var second=VaultEngine.Open(Options(dest,"second"),credentials);Assert(second.ListVersions().Count==4);}finally{Directory.Delete(root,true);Directory.Delete(dest,true);}
}

static void Legacy() {
    var root=Temp();var dest=Temp();try{using(var v=Create(root)){}foreach(var folder in new[]{"source","cache"}){var config=Path.Combine(root,folder,"vault.json");var json=System.Text.Json.Nodes.JsonNode.Parse(File.ReadAllText(config))!;json["Format"]=1;File.WriteAllText(config,json.ToJsonString());}using var legacy=Open(root);Assert(legacy.StorageFormat==1);legacy.CreateFile("v1");var bytes=RandomNumberGenerator.GetBytes(4000);legacy.WriteRange("v1",0,bytes);legacy.SaveVersionAsync().GetAwaiter().GetResult();using var cred=VaultCredentials.Password("upgrade credential");using var converted=legacy.CopyUpgradeAsync(Options(dest),cred).GetAwaiter().GetResult();Assert(converted.StorageFormat==3);Equal(bytes,Read(converted,"v1"));Equal(bytes,Read(legacy,"v1"));using var replica=Open(root,"legacyreplica");Equal(bytes,Read(replica,"v1"));}finally{Directory.Delete(root,true);Directory.Delete(dest,true);}
}

static void MissingHistory() {
    var root=Temp();try{using var v=Create(root);v.CreateFile("file");v.WriteRange("file",0,"bytes"u8);v.SaveVersionAsync().GetAwaiter().GetResult();var version=v.ListVersions().Single();foreach(var folder in new[]{"source","cache"})foreach(var path in Directory.GetFiles(Path.Combine(root,folder,"parts")))File.Delete(path);Assert(!v.ListVersions().Single().IsAvailable);Throws<IOException>(()=>v.RestoreVersionAsync(version.Id).GetAwaiter().GetResult());Assert(v.Enumerate("").Count==1);}finally{Directory.Delete(root,true);}
}
static void SubtreeRestore() {
    var root=Temp();try{using var v=Create(root);v.CreateDirectory("folder");v.CreateFile("folder/a");v.WriteRange("folder/a",0,"saved"u8);v.Delete("folder",true);var dir=v.ListDeleted().Single(x=>x.IsDirectory);v.CreateDirectory("folder");v.CreateFile("folder/occupied");v.RestoreDeletedAsync(new[]{dir.Id}).GetAwaiter().GetResult();var restored=v.Enumerate("").Single(x=>x.Name!="folder");Equal("saved"u8.ToArray(),Read(v,restored.Path+"/a"));Assert(v.GetInfo("folder/occupied")!=null);}finally{Directory.Delete(root,true);}
}

static void HistoryCurrentRestore() {
    var root=Temp();try{using var v=Create(root);v.CreateFile("file");var id=v.GetInfo("file")!.EntryId;v.WriteRange("file",0,"old bytes"u8);v.SaveVersionAsync("file").GetAwaiter().GetResult();var old=v.ListVersions(id).Single();v.WriteRange("file",0,"new bytes"u8);v.RestoreVersionAsync(old.Id).GetAwaiter().GetResult();Equal("old bytes"u8.ToArray(),Read(v,"file"));Assert(v.GetInfo("file")!.EntryId==id);Assert(v.Enumerate("").Count==1);var preserved=v.ListVersions(id).First(x=>x.Id!=old.Id&&x.Id!=v.ListVersions(id).First().Id);v.RestoreVersionAsync(preserved.Id).GetAwaiter().GetResult();Equal("new bytes"u8.ToArray(),Read(v,"file"));var files=Directory.GetFiles(root,"*",SearchOption.AllDirectories).ToDictionary(p=>p,p=>(File.GetLastWriteTimeUtc(p),File.ReadAllBytes(p)));var events=0;v.HistoryChanged+=()=>events++;v.SaveDueVersionsAsync(DateTimeOffset.UtcNow.AddDays(1)).GetAwaiter().GetResult();Assert(events==0);Assert(Directory.GetFiles(root,"*",SearchOption.AllDirectories).Length==files.Count);foreach(var pair in files){Assert(File.GetLastWriteTimeUtc(pair.Key)==pair.Value.Item1);Equal(pair.Value.Item2,File.ReadAllBytes(pair.Key));}}finally{Directory.Delete(root,true);}
}

static void LazyDiscovery() {
    var root=Temp();try{using(var writer=Create(root)){writer.CreateFile("a");writer.WriteRange("a",0,RandomNumberGenerator.GetBytes(2000));writer.SaveVersionAsync().GetAwaiter().GetResult();writer.CreateFile("b");writer.WriteRange("b",0,RandomNumberGenerator.GetBytes(2000));writer.SaveVersionAsync().GetAwaiter().GetResult();}var held=Path.Combine(root,"held");Directory.CreateDirectory(held);foreach(var path in Directory.GetFiles(Path.Combine(root,"source","parts")))File.Move(path,Path.Combine(held,Path.GetFileName(path)));using var reader=Open(root,"lazy");Assert(reader.Enumerate("").Count==0);var calls=0;reader.IsEncryptedFileAvailable=path=>File.Exists(Path.Combine(held,Path.GetFileName(path)));reader.HydrateEncryptedFileAsync=(path,token)=>{calls++;File.Copy(Path.Combine(held,Path.GetFileName(path)),Path.Combine(root,"source",path),true);return Task.CompletedTask;};reader.SyncAsync().GetAwaiter().GetResult();Assert(calls==0,"Discovery hydrated content.");Assert(reader.Enumerate("").Count==2);Assert(reader.ListVersions().Count==3);Assert(calls==0,"History listing hydrated content.");var one=new byte[1];reader.PrepareReadRangeAsync(reader.GetInfo("a")!.EntryId,0,1).GetAwaiter().GetResult();Assert(reader.ReadRange("a",0,one)==1);Assert(calls==1,"A selected chunk read must hydrate one chunk.");reader.HydrateEncryptedFileAsync=(path,token)=>Task.CompletedTask;Throws<IOException>(()=>reader.PrepareReadRangeAsync(reader.GetInfo("b")!.EntryId,0,1).GetAwaiter().GetResult());}finally{Directory.Delete(root,true);}
}

static void CreateDirectoryLink(string link,string target) {
    try{Directory.CreateSymbolicLink(link,target);}
    catch(IOException) when(OperatingSystem.IsWindows()) {
        using var powershell=System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("powershell.exe") {UseShellExecute=false,RedirectStandardError=true,RedirectStandardOutput=true,ArgumentList={"-NoProfile","-NonInteractive","-Command","New-Item -ItemType Junction -Path '"+link.Replace("'","''")+"' -Target '"+target.Replace("'","''")+"' -ErrorAction Stop | Out-Null"}})!;
        powershell.WaitForExit();Assert(powershell.ExitCode==0,"Junction fixture unavailable: "+powershell.StandardError.ReadToEnd());Assert((File.GetAttributes(link)&FileAttributes.ReparsePoint)!=0,"Fixture is not a reparse point.");
    }
}
static void UpgradeIsolation() {
    var root=Temp();var safe=Temp();try{using var v=Create(root);v.CreateFile("keep");v.WriteRange("keep",0,"untouched"u8);v.SaveVersionAsync().GetAwaiter().GetResult();using var cred=VaultCredentials.Password("upgrade password");var before=Directory.GetFiles(root,"*",SearchOption.AllDirectories).ToDictionary(p=>p,File.ReadAllBytes);foreach(var original in new[]{Path.Combine(root,"source"),Path.Combine(root,"cache")})foreach(var collision in new[]{original,Path.Combine(original,"child"),root})foreach(var storageCollision in new[]{true,false}){var options=new VaultOptions {StorageRoot=storageCollision?collision:Path.Combine(safe,"destination"),CacheRoot=storageCollision?Path.Combine(safe,"cache"):collision};Throws<ArgumentException>(()=>v.CopyUpgradeAsync(options,cred).GetAwaiter().GetResult());}Assert(Directory.GetFiles(root,"*",SearchOption.AllDirectories).Length==before.Count);foreach(var pair in before)Equal(pair.Value,File.ReadAllBytes(pair.Key));Assert(Directory.GetFileSystemEntries(safe).Length==0);var link=Path.Combine(safe,"linked");CreateDirectoryLink(link,Path.Combine(root,"cache"));try{Throws<ArgumentException>(()=>v.CopyUpgradeAsync(new VaultOptions {StorageRoot=Path.Combine(safe,"destination"),CacheRoot=Path.Combine(link,"child")},cred).GetAwaiter().GetResult());}finally{Directory.Delete(link);}Equal("untouched"u8.ToArray(),Read(v,"keep"));}finally{Directory.Delete(root,true);Directory.Delete(safe,true);}
}

static void RecycleAtomic() {
    var root=Temp();try{using var v=Create(root);v.CreateDirectory("d");v.CreateFile("d/old");v.WriteRange("d/old",0,"old"u8);v.Delete("d",true);v.FlushAsync().GetAwaiter().GetResult();var oldRoot=v.ListDeleted().Single(x=>x.IsDirectory);v.CreateDirectory("d");v.CreateFile("d/new");v.WriteRange("d/new",0,"new"u8);v.Delete("d",true);v.FlushAsync().GetAwaiter().GetResult();var newRoot=v.ListDeleted().First(x=>x.IsDirectory&&x.Id!=oldRoot.Id);v.RestoreDeletedAsync(new[]{newRoot.Id}).GetAwaiter().GetResult();Assert(v.GetInfo("d/new")!=null&&v.GetInfo("d/old")==null);Assert(v.ListDeleted().Count==2,"Restoring one generation hid another generation.");}finally{Directory.Delete(root,true);}
    root=Temp();try{int binCount,historyCount;using(var v=Create(root)){v.CreateDirectory("d");v.CreateFile("d/a");v.WriteRange("d/a",0,"a"u8);var before=Directory.GetFiles(Path.Combine(root,"cache","parts")).ToHashSet();v.CreateFile("d/b");v.WriteRange("d/b",0,"b"u8);var missing=Directory.GetFiles(Path.Combine(root,"cache","parts")).Single(p=>!before.Contains(p));v.Delete("d",true);v.FlushAsync().GetAwaiter().GetResult();var name=Path.GetFileName(missing);File.Delete(missing);File.Delete(Path.Combine(root,"source","parts",name));var dir=v.ListDeleted().Single(x=>x.IsDirectory);binCount=v.ListDeleted().Count;historyCount=v.ListVersions().Count;var pending=v.Status.PendingCommits;Throws<IOException>(()=>v.RestoreDeletedAsync(new[]{dir.Id}).GetAwaiter().GetResult());Assert(v.Enumerate("").Count==0);Assert(v.ListDeleted().Count==binCount&&v.ListVersions().Count==historyCount&&v.Status.PendingCommits==pending);}using var reopened=Open(root);Assert(reopened.Enumerate("").Count==0&&reopened.ListDeleted().Count==binCount&&reopened.ListVersions().Count==historyCount);}finally{Directory.Delete(root,true);}
}

static void BulkGenerations() {
    var root=Temp();try{using var v=Create(root);v.CreateDirectory("d");v.CreateFile("d/same");v.WriteRange("d/same",0,"first generation"u8);v.Delete("d/same");v.Delete("d");v.CreateDirectory("d");v.CreateFile("d/same");v.WriteRange("d/same",0,"other generation"u8);v.Delete("d/same");v.Delete("d");v.FlushAsync().GetAwaiter().GetResult();var roots=v.ListDeleted().Where(x=>x.IsDirectory).SelectMany(x=>new[]{x.Id}.Concat(x.DescendantIds??[])).ToArray();v.RestoreDeletedAsync(roots).GetAwaiter().GetResult();var restored=v.Enumerate("");Assert(restored.Count==2&&restored.All(x=>x.IsDirectory));var content=restored.Select(x=>{Assert(v.Enumerate(x.Path).Count==1);return Encoding.UTF8.GetString(Read(v,x.Path+"/same"));}).ToHashSet();Assert(content.SetEquals(new[]{"first generation","other generation"}));Assert(v.ListDeleted().Count==0);using var reopened=Open(root,"second");Assert(reopened.Enumerate("").Count==2);}finally{Directory.Delete(root,true);}
}

static void SeparateDeletes() {
    var root=Temp();try{using var v=Create(root);v.CreateDirectory("d");v.CreateDirectory("d/nested");v.CreateFile("d/nested/a");v.WriteRange("d/nested/a",0,"saved"u8);v.CreateFile("d/nested/b");v.WriteRange("d/nested/b",0,"second"u8);v.Delete("d/nested/a");v.Delete("d/nested/b");v.Delete("d/nested");v.Delete("d");v.FlushAsync().GetAwaiter().GetResult();var dir=v.ListDeleted().Single(x=>x.Path=="d");Assert(dir.DescendantIds!.Count==3);v.RestoreDeletedAsync(new[]{dir.Id}.Concat(dir.DescendantIds!).ToArray()).GetAwaiter().GetResult();Equal("saved"u8.ToArray(),Read(v,"d/nested/a"));Equal("second"u8.ToArray(),Read(v,"d/nested/b"));Assert(v.ListDeleted().Count==0);}finally{Directory.Delete(root,true);}
}

static void ExplicitDescendants() {
    var root=Temp();try{using var v=Create(root);v.CreateDirectory("d");v.CreateFile("d/old");v.WriteRange("d/old",0,"earlier"u8);v.Delete("d/old");v.CreateFile("d/chosen");v.WriteRange("d/chosen",0,"selected"u8);v.Delete("d/chosen");v.Delete("d");v.FlushAsync().GetAwaiter().GetResult();var rows=v.ListDeleted();var dir=rows.Single(x=>x.Path=="d");var old=rows.Single(x=>x.Path=="d/old");var chosen=rows.Single(x=>x.Path=="d/chosen");Assert(dir.DescendantIds!.ToHashSet().SetEquals(new[]{old.Id,chosen.Id}));v.RestoreDeletedAsync(new[]{dir.Id,chosen.Id}).GetAwaiter().GetResult();Assert(v.GetInfo("d/old")==null);Equal("selected"u8.ToArray(),Read(v,"d/chosen"));Assert(v.ListDeleted().Single().Id==old.Id);}finally{Directory.Delete(root,true);}
    root=Temp();try{using var v=Create(root);v.CreateDirectory("d");v.CreateFile("d/old");v.WriteRange("d/old",0,"earlier"u8);v.Delete("d/old");v.Delete("d");var dir=v.ListDeleted().Single(x=>x.IsDirectory);v.RestoreDeletedAsync(new[]{dir.Id}).GetAwaiter().GetResult();Assert(v.Enumerate("d").Count==0);Assert(v.ListDeleted().Single().Path=="d/old");}finally{Directory.Delete(root,true);}
}

static void HydrationConcurrency() {
    var root=Temp();var upgradeRoot=Temp();try{using(var writer=Create(root)){writer.CreateFile("cached");writer.WriteRange("cached",0,"cached bytes"u8);writer.CreateFile("remote");writer.WriteRange("remote",0,RandomNumberGenerator.GetBytes(2500));writer.SaveVersionAsync().GetAwaiter().GetResult();}using var reader=Open(root,"concurrent");Equal("cached bytes"u8.ToArray(),Read(reader,"cached"));var held=Path.Combine(root,"held");Directory.CreateDirectory(held);foreach(var path in Directory.GetFiles(Path.Combine(root,"source","parts")))File.Move(path,Path.Combine(held,Path.GetFileName(path)));reader.IsEncryptedFileAvailable=path=>File.Exists(Path.Combine(held,Path.GetFileName(path)));var callbackGate=new object();var calls=0;reader.HydrateEncryptedFileAsync=async(path,token)=>{calls++;await Task.Run(()=>{lock(callbackGate){_=reader.Status;Equal("cached bytes"u8.ToArray(),Read(reader,"cached"));}},token).WaitAsync(TimeSpan.FromSeconds(3),token);File.Copy(Path.Combine(held,Path.GetFileName(path)),Path.Combine(root,"source",path),true);};var id=reader.GetInfo("remote")!.EntryId;reader.PrepareReadRangeAsync(id,0,1).GetAwaiter().GetResult();lock(callbackGate){var b=new byte[1];Assert(reader.ReadRangeById(id,0,b)==1);}Assert(calls==1,"Range preparation hydrated untouched chunks.");reader.WriteRangeById(id,0,new byte[]{42});reader.FlushAsync().GetAwaiter().GetResult();Assert(calls==1,"Publication hydrated unchanged remote chunks.");var before=reader.GetInfoById(id);Throws<VaultHydrationRequiredException>(()=>reader.SetLengthById(id,1500));Assert(reader.GetInfoById(id)==before,"Missing resize boundary partially changed metadata.");reader.HydrateEncryptedFileAsync=(path,token)=>Task.CompletedTask;Throws<IOException>(()=>reader.PrepareSetLengthAsync(id,1500).GetAwaiter().GetResult());Assert(reader.GetInfoById(id)==before);using var cred=VaultCredentials.Password("upgrade password");Throws<VaultHydrationRequiredException>(()=>reader.CopyUpgradeAsync(Options(upgradeRoot),cred).GetAwaiter().GetResult());Assert(Directory.GetFileSystemEntries(upgradeRoot).Length==0,"Missing upgrade content created a partial destination.");}finally{Directory.Delete(root,true);Directory.Delete(upgradeRoot,true);}
}
