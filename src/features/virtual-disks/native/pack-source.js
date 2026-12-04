/**
 * C# copy engine for Quick pack, compiled by Add-Type inside the one administrator PowerShell process that runs a pack.
 *
 * It walks the dropped items in a fixed order, so a copy interrupted by a full volume resumes at the same item index after the
 * disk grows. Every file is streamed once through SHA-256 while it is written, then read back from the new volume and hashed
 * again; a mismatch counts as a failure, never as copied. Names, the folder tree, long paths (\\?\), timestamps, attributes and
 * alternate data streams (including the mark of the web) are kept;
 * The source is C# 5, the language Windows PowerShell 5.1 Add-Type compiles.
 * permissions are copied when asked. Nothing at the source is
 * ever opened for writing, and nothing at the destination is ever overwritten: a name that already exists gets " (n)".
 */
export const PACK_SOURCE = String.raw`
using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using Microsoft.Win32.SafeHandles;

public class MfePackFull : Exception { public int Index; public long Remaining; public MfePackFull(int index, long remaining) : base("The pack volume is full.") { Index = index; Remaining = remaining; } }

public class MfePack {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  struct StreamData { public long Size; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 296)] public string Name; }
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern IntPtr FindFirstStreamW(string path, int level, out StreamData data, int flags);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern bool FindNextStreamW(IntPtr handle, out StreamData data);
  [DllImport("kernel32.dll")] static extern bool FindClose(IntPtr handle);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern SafeFileHandle CreateFileW(string name, uint access, uint share, IntPtr security, uint disposition, uint flags, IntPtr template);

  public string ControlFile, ProgressFile; public bool CopyPermissions;
  public long TotalBytes, Bytes; public int TotalFiles, Files, Verified, Index;
  public List<object> Skipped = new List<object>();
  List<KeyValuePair<string, string>> folders = new List<KeyValuePair<string, string>>();
  DateTime lastProgress = DateTime.MinValue; string current = "";

  static string Long(string p) { return p.StartsWith(@"\\?\") ? p : @"\\?\" + p; }

  string Control() { try { return File.Exists(ControlFile) ? File.ReadAllText(ControlFile).Trim() : "run"; } catch { return "run"; } }
  void Gate() {
    for (;;) {
      string word = Control();
      if (word == "cancel") throw new OperationCanceledException("The pack was cancelled.");
      if (word != "pause") return;
      Report("paused", true);
      System.Threading.Thread.Sleep(400);
    }
  }
  public void Report(string state, bool force) {
    if (!force && (DateTime.UtcNow - lastProgress).TotalMilliseconds < 250) return;
    lastProgress = DateTime.UtcNow;
    string json = "{\"state\":\"" + state + "\",\"bytes\":" + Bytes + ",\"totalBytes\":" + TotalBytes + ",\"files\":" + Files + ",\"totalFiles\":" + TotalFiles + ",\"current\":\"" + current.Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"}";
    try { File.WriteAllText(ProgressFile + ".tmp", json); File.Copy(ProgressFile + ".tmp", ProgressFile, true); } catch { }
  }

  /** Every item in a fixed order: each dropped item, then folders depth first with names in ordinal order. */
  public IEnumerable<KeyValuePair<string, string>> Walk(string[] roots) {
    foreach (string root in roots) {
      string name = Path.GetFileName(root.TrimEnd('\\'));
      if (Directory.Exists(Long(root))) { foreach (var pair in WalkFolder(root, name)) yield return pair; }
      else yield return new KeyValuePair<string, string>(root, name);
    }
  }
  IEnumerable<KeyValuePair<string, string>> WalkFolder(string folder, string relative) {
    yield return new KeyValuePair<string, string>(folder, relative + "\\");
    var attributes = File.GetAttributes(Long(folder));
    if ((attributes & FileAttributes.ReparsePoint) != 0) yield break;
    string[] files, subfolders;
    try { files = Directory.GetFiles(Long(folder)); subfolders = Directory.GetDirectories(Long(folder)); }
    catch (Exception e) { Skip(folder, e.Message); yield break; }
    Array.Sort(files, StringComparer.Ordinal); Array.Sort(subfolders, StringComparer.Ordinal);
    foreach (string f in files) yield return new KeyValuePair<string, string>(f.Substring(4), relative + "\\" + Path.GetFileName(f));
    foreach (string d in subfolders) foreach (var pair in WalkFolder(d.Substring(4), relative + "\\" + Path.GetFileName(d))) yield return pair;
  }

  void Skip(string path, string reason) { Hashtable row = new Hashtable(); row["path"] = path; row["reason"] = reason; Skipped.Add(row); }

  /** Pick a destination name that does not exist yet: "a.txt", "a (1).txt", ... */
  static string Free(string path, bool folder) {
    if (!File.Exists(Long(path)) && !Directory.Exists(Long(path))) return path;
    string dir = Path.GetDirectoryName(path), ext = folder ? "" : Path.GetExtension(path), stem = folder ? Path.GetFileName(path) : Path.GetFileNameWithoutExtension(path);
    for (int n = 1; n < 100000; n++) { string c = Path.Combine(dir, stem + " (" + n + ")" + ext); if (!File.Exists(Long(c)) && !Directory.Exists(Long(c))) return c; }
    throw new IOException("No free name for " + path);
  }

  static bool IsFull(IOException e) { int code = e.HResult & 0xFFFF; return code == 112 || code == 39; }

  Dictionary<string, string> renamed = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
  string Map(string destRoot, string relative) {
    string parent = Path.GetDirectoryName(relative.TrimEnd('\\'));
    string mappedParent = String.IsNullOrEmpty(parent) ? "" : (renamed.ContainsKey(parent) ? renamed[parent] : parent);
    return Path.Combine(destRoot, mappedParent, Path.GetFileName(relative.TrimEnd('\\')));
  }

  /** Copy from item index start. Throws MfePackFull with the index to resume at when the volume runs out of space. */
  public void Run(string[] roots, string destRoot, int start) {
    int index = -1;
    foreach (var pair in Walk(roots)) {
      index++;
      if (index < start) continue; // already copied before a growth; this object still holds its folder records
      Index = index; Gate();
      if (pair.Value.EndsWith("\\")) { MakeFolder(destRoot, pair); continue; }
      current = pair.Value; Report("copying", false);
      CopyOne(pair.Key, Map(destRoot, pair.Value), index);
    }
    current = ""; Report("finishing", true);
    for (int i = folders.Count - 1; i >= 0; i--) {
      try { var src = new DirectoryInfo(Long(folders[i].Key)); var dst = new DirectoryInfo(Long(folders[i].Value));
        dst.Attributes = src.Attributes & ~FileAttributes.ReparsePoint; dst.CreationTimeUtc = src.CreationTimeUtc; dst.LastWriteTimeUtc = src.LastWriteTimeUtc; dst.LastAccessTimeUtc = src.LastAccessTimeUtc;
        if (CopyPermissions) dst.SetAccessControl(src.GetAccessControl(System.Security.AccessControl.AccessControlSections.Access));
      } catch (Exception e) { Skip(folders[i].Key, "Folder details were not kept: " + e.Message); }
    }
  }

  void MakeFolder(string destRoot, KeyValuePair<string, string> pair) {
    string relative = pair.Value.TrimEnd('\\');
    string target = Map(destRoot, relative);
    if (Directory.Exists(Long(target)) && folders.Exists(f => String.Equals(f.Value, target, StringComparison.OrdinalIgnoreCase))) return;
    string free = Free(target, true);
    if (free != target) renamed[relative] = relative.Substring(0, relative.Length - Path.GetFileName(relative).Length) + Path.GetFileName(free);
    if ((File.GetAttributes(Long(pair.Key)) & FileAttributes.ReparsePoint) != 0) { Skip(pair.Key, "Links and junctions are not followed."); return; }
    Directory.CreateDirectory(Long(free));
    folders.Add(new KeyValuePair<string, string>(pair.Key, free));
  }

  void CopyOne(string source, string target, int index) {
    string dest = Free(target, false);
    byte[] buffer = new byte[1 << 20];
    byte[] sourceHash;
    FileStream input;
    try { input = new FileStream(Long(source), FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete, 1 << 16, FileOptions.SequentialScan); }
    catch (Exception e) { Skip(source, e.Message); return; }
    long done = 0;
    try {
      using (input) using (var sha = SHA256.Create()) using (var output = new FileStream(Long(dest), FileMode.CreateNew, FileAccess.Write, FileShare.None, 1 << 16)) {
        int read; int sinceGate = 0;
        while ((read = input.Read(buffer, 0, buffer.Length)) > 0) {
          sha.TransformBlock(buffer, 0, read, null, 0);
          output.Write(buffer, 0, read);
          done += read; Bytes += read; sinceGate += read;
          if (sinceGate >= (4 << 20)) { sinceGate = 0; Gate(); Report("copying", false); }
        }
        sha.TransformFinalBlock(buffer, 0, 0); sourceHash = sha.Hash;
        output.Flush(true);
      }
    } catch (OperationCanceledException) { Bytes -= done; TryDelete(dest); throw; }
    catch (Exception e) {
      Bytes -= done; TryDelete(dest);
      if (e is IOException && IsFull((IOException)e)) throw new MfePackFull(index, TotalBytes - Bytes);
      Skip(source, e.Message); return;
    }
    try { CopyStreams(source, dest); }
    catch (Exception e) {
      if (e is IOException && IsFull((IOException)e)) { Bytes -= done; TryDelete(dest); throw new MfePackFull(index, TotalBytes - Bytes); }
      Skip(source, "Alternate data streams were not kept: " + e.Message);
    }
    Files++;
    byte[] check;
    using (var sha = SHA256.Create()) using (var again = new FileStream(Long(dest), FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 16, FileOptions.SequentialScan)) check = sha.ComputeHash(again);
    if (Convert.ToBase64String(check) == Convert.ToBase64String(sourceHash)) Verified++;
    else Skip(source, "The copy did not match its source by SHA-256.");
    try {
      var src = new FileInfo(Long(source)); var dst = new FileInfo(Long(dest));
      dst.CreationTimeUtc = src.CreationTimeUtc; dst.LastWriteTimeUtc = src.LastWriteTimeUtc; dst.LastAccessTimeUtc = src.LastAccessTimeUtc;
      if (CopyPermissions) dst.SetAccessControl(src.GetAccessControl(System.Security.AccessControl.AccessControlSections.Access));
      dst.Attributes = src.Attributes & ~(FileAttributes.ReparsePoint | FileAttributes.Compressed | FileAttributes.Encrypted | FileAttributes.SparseFile);
    } catch (Exception e) { Skip(source, "File details were not kept: " + e.Message); }
  }

  static void TryDelete(string path) { try { File.Delete(Long(path)); } catch { } }

  /** Named streams such as Zone.Identifier, copied through CreateFileW because .NET paths refuse the colon. */
  static void CopyStreams(string source, string dest) {
    StreamData data;
    IntPtr find = FindFirstStreamW(Long(source), 0, out data, 0);
    if (find == new IntPtr(-1)) return;
    try {
      do {
        if (String.IsNullOrEmpty(data.Name) || data.Name == "::$DATA") continue;
        string name = data.Name.EndsWith(":$DATA") ? data.Name.Substring(0, data.Name.Length - 6) : data.Name;
        using (SafeFileHandle r = CreateFileW(Long(source) + name, 0x80000000, 0x7, IntPtr.Zero, 3, 0, IntPtr.Zero))
        using (SafeFileHandle w = CreateFileW(Long(dest) + name, 0x40000000, 0, IntPtr.Zero, 1, 0, IntPtr.Zero)) {
          if (r.IsInvalid || w.IsInvalid) throw new IOException("Stream " + name + " could not be opened.", Marshal.GetHRForLastWin32Error());
          using (var a = new FileStream(r, FileAccess.Read)) using (var b = new FileStream(w, FileAccess.Write)) a.CopyTo(b);
        }
      } while (FindNextStreamW(find, out data));
    } finally { FindClose(find); }
  }
}
`;
