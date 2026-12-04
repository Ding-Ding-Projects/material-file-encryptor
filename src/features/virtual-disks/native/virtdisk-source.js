/**
 * C# source compiled by PowerShell Add-Type at run time. It wraps the VirtDisk API (virtdisk.dll), which exists on every
 * Windows edition from Windows 7, Home included, so differencing chains, merges, VHD Sets, identity, metadata, change tracking,
 * mirroring and resizing never depend on the Hyper-V module.
 *
 * Structure layouts follow virtdisk.h for 64-bit Windows. The union in each versioned structure starts at offset 8 when it
 * holds a pointer or a 64-bit field, so the helper writes those structures into zeroed unmanaged buffers at explicit offsets
 * instead of relying on managed layout. Every call opens its own handle and closes it before returning.
 *
 * Experimental calls stay in a separate process: every operation runs in its own PowerShell process.
 */
export const VIRTDISK_SOURCE = String.raw`
using System;
using System.Collections;
using System.Collections.Generic;
using System.ComponentModel;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;

public static class MfeVirtDisk {
  public static readonly Guid Microsoft = new Guid("EC984AEC-A0F9-47e9-901F-71415A66345B");
  public const int ERROR_IO_PENDING = 997;

  [StructLayout(LayoutKind.Sequential)]
  public struct StorageType { public uint DeviceId; public Guid VendorId; }

  [DllImport("virtdisk.dll", CharSet = CharSet.Unicode)]
  static extern int OpenVirtualDisk(ref StorageType type, string path, uint access, uint flags, IntPtr parameters, out SafeFileHandle handle);
  [DllImport("virtdisk.dll", CharSet = CharSet.Unicode)]
  static extern int CreateVirtualDisk(ref StorageType type, string path, uint access, IntPtr securityDescriptor, uint flags, uint providerFlags, IntPtr parameters, IntPtr overlapped, out SafeFileHandle handle);
  [DllImport("virtdisk.dll")]
  static extern int GetVirtualDiskInformation(SafeFileHandle handle, ref uint size, IntPtr info, out uint used);
  [DllImport("virtdisk.dll")]
  static extern int SetVirtualDiskInformation(SafeFileHandle handle, IntPtr info);
  [DllImport("virtdisk.dll")]
  static extern int MergeVirtualDisk(SafeFileHandle handle, uint flags, IntPtr parameters, IntPtr overlapped);
  [DllImport("virtdisk.dll")]
  static extern int ResizeVirtualDisk(SafeFileHandle handle, uint flags, IntPtr parameters, IntPtr overlapped);
  [DllImport("virtdisk.dll")]
  static extern int EnumerateVirtualDiskMetadata(SafeFileHandle handle, ref uint count, [Out] Guid[] items);
  [DllImport("virtdisk.dll")]
  static extern int GetVirtualDiskMetadata(SafeFileHandle handle, ref Guid item, ref uint size, IntPtr buffer);
  [DllImport("virtdisk.dll")]
  static extern int SetVirtualDiskMetadata(SafeFileHandle handle, ref Guid item, uint size, IntPtr buffer);
  [DllImport("virtdisk.dll")]
  static extern int DeleteVirtualDiskMetadata(SafeFileHandle handle, ref Guid item);
  [DllImport("virtdisk.dll")]
  static extern int TakeSnapshotVhdSet(SafeFileHandle handle, IntPtr parameters, uint flags);
  [DllImport("virtdisk.dll")]
  static extern int ApplySnapshotVhdSet(SafeFileHandle handle, IntPtr parameters, uint flags);
  [DllImport("virtdisk.dll")]
  static extern int DeleteSnapshotVhdSet(SafeFileHandle handle, IntPtr parameters, uint flags);
  [DllImport("virtdisk.dll")]
  static extern int ModifyVhdSet(SafeFileHandle handle, IntPtr parameters, uint flags);
  [DllImport("virtdisk.dll")]
  static extern int AttachVirtualDisk(SafeFileHandle handle, IntPtr securityDescriptor, uint flags, uint providerFlags, IntPtr parameters, IntPtr overlapped);
  [DllImport("virtdisk.dll")]
  static extern int MirrorVirtualDisk(SafeFileHandle handle, uint flags, IntPtr parameters, IntPtr overlapped);
  [DllImport("virtdisk.dll")]
  static extern int BreakMirrorVirtualDisk(SafeFileHandle handle);
  [DllImport("virtdisk.dll")]
  static extern int GetVirtualDiskOperationProgress(SafeFileHandle handle, IntPtr overlapped, IntPtr progress);
  [DllImport("virtdisk.dll", CharSet = CharSet.Unicode)]
  static extern int QueryChangesVirtualDisk(SafeFileHandle handle, string changeTrackingId, ulong offset, ulong length, uint flags, IntPtr ranges, ref uint rangeCount, out ulong processed);

  static void Check(int code, string what) {
    if (code == 0) return;
    string text = new Win32Exception(code).Message;
    throw new InvalidOperationException(what + " failed with " + unchecked((uint)code).ToString("X8") + ": " + text);
  }

  public static uint DeviceFor(string path) {
    string p = path.ToLowerInvariant();
    if (p.EndsWith(".vhds")) return 4;
    if (p.EndsWith(".iso")) return 1;
    if (p.EndsWith(".vhd") || p.EndsWith(".avhd")) return 2;
    return 3;
  }

  static StorageType TypeFor(string path) { StorageType t = new StorageType(); t.DeviceId = DeviceFor(path); t.VendorId = Microsoft; return t; }

  static IntPtr Zeroed(int size) { IntPtr p = Marshal.AllocHGlobal(size); for (int i = 0; i < size; i++) Marshal.WriteByte(p, i, 0); return p; }
  static void WriteGuid(IntPtr p, int offset, Guid g) { Marshal.Copy(g.ToByteArray(), 0, IntPtr.Add(p, offset), 16); }
  static Guid ReadGuid(IntPtr p, int offset) { byte[] b = new byte[16]; Marshal.Copy(IntPtr.Add(p, offset), b, 0, 16); return new Guid(b); }

  // OPEN_VIRTUAL_DISK_PARAMETERS version 2 (28 bytes) or version 3 (44 bytes, adds SnapshotId). Access mask must be NONE.
  public static SafeFileHandle Open(string path, uint flags, bool readOnly, Guid snapshot) {
    StorageType type = TypeFor(path);
    bool v3 = snapshot != Guid.Empty;
    IntPtr parameters = Zeroed(48);
    try {
      Marshal.WriteInt32(parameters, 0, v3 ? 3 : 2);
      Marshal.WriteInt32(parameters, 8, readOnly ? 1 : 0);
      if (v3) WriteGuid(parameters, 28, snapshot);
      SafeFileHandle handle;
      Check(OpenVirtualDisk(ref type, path, 0, flags, parameters, out handle), "OpenVirtualDisk");
      return handle;
    } finally { Marshal.FreeHGlobal(parameters); }
  }
  public static SafeFileHandle Open(string path) { return Open(path, 0, false, Guid.Empty); }

  // CREATE_VIRTUAL_DISK_PARAMETERS version 2, 128 bytes on 64-bit Windows.
  public static Hashtable Create(string path, string kind, ulong size, uint blockSize, uint logicalSector, uint physicalSector, string parent, string source, string sddl) {
    StorageType type = TypeFor(path);
    uint flags = 0;
    if (kind == "fixed") flags |= 0x1;
    if (DeviceFor(path) == 4) flags |= 0x8;
    if (!String.IsNullOrEmpty(source) && source.StartsWith(@"\\.\PhysicalDrive")) flags |= 0x2;
    IntPtr parameters = Zeroed(128);
    IntPtr parentText = IntPtr.Zero, sourceText = IntPtr.Zero, sd = IntPtr.Zero;
    try {
      Marshal.WriteInt32(parameters, 0, 2);
      WriteGuid(parameters, 4, Guid.NewGuid());
      Marshal.WriteInt64(parameters, 24, unchecked((long)size));
      Marshal.WriteInt32(parameters, 32, unchecked((int)blockSize));
      Marshal.WriteInt32(parameters, 36, unchecked((int)logicalSector));
      Marshal.WriteInt32(parameters, 40, unchecked((int)physicalSector));
      if (!String.IsNullOrEmpty(parent)) { parentText = Marshal.StringToHGlobalUni(parent); Marshal.WriteIntPtr(parameters, 48, parentText); }
      if (!String.IsNullOrEmpty(source)) { sourceText = Marshal.StringToHGlobalUni(source); Marshal.WriteIntPtr(parameters, 56, sourceText); }
      if (!String.IsNullOrEmpty(sddl)) {
        var raw = new System.Security.AccessControl.RawSecurityDescriptor(sddl);
        byte[] bytes = new byte[raw.BinaryLength]; raw.GetBinaryForm(bytes, 0);
        sd = Marshal.AllocHGlobal(bytes.Length); Marshal.Copy(bytes, 0, sd, bytes.Length);
      }
      SafeFileHandle handle;
      Check(CreateVirtualDisk(ref type, path, 0, sd, flags, 0, parameters, IntPtr.Zero, out handle), "CreateVirtualDisk");
      handle.Dispose();
      Hashtable result = new Hashtable(); result["path"] = path; result["route"] = "virtdisk"; result["flags"] = flags;
      return result;
    } finally {
      Marshal.FreeHGlobal(parameters);
      if (parentText != IntPtr.Zero) Marshal.FreeHGlobal(parentText);
      if (sourceText != IntPtr.Zero) Marshal.FreeHGlobal(sourceText);
      if (sd != IntPtr.Zero) Marshal.FreeHGlobal(sd);
    }
  }

  // GET_VIRTUAL_DISK_INFO: Version at 0, union at 8.
  static IntPtr Info(SafeFileHandle handle, int version, out int code) {
    uint size = 65536; uint used;
    IntPtr buffer = Zeroed((int)size);
    Marshal.WriteInt32(buffer, 0, version);
    code = GetVirtualDiskInformation(handle, ref size, buffer, out used);
    return buffer;
  }

  public static Hashtable Describe(string path) {
    Hashtable o = new Hashtable();
    o["path"] = path;
    using (SafeFileHandle h = Open(path, 0x1 /* NO_PARENTS */, true, Guid.Empty)) {
      int code; IntPtr b;
      b = Info(h, 1, out code); if (code == 0) { o["sizeBytes"] = Marshal.ReadInt64(b, 8); o["fileBytes"] = Marshal.ReadInt64(b, 16); o["blockSize"] = Marshal.ReadInt32(b, 24); o["logicalSectorSize"] = Marshal.ReadInt32(b, 28); } Marshal.FreeHGlobal(b);
      b = Info(h, 2, out code); if (code == 0) o["diskIdentifier"] = ReadGuid(b, 8).ToString(); Marshal.FreeHGlobal(b);
      b = Info(h, 7, out code); if (code == 0) { int sub = Marshal.ReadInt32(b, 8); o["type"] = sub == 2 ? "fixed" : sub == 3 ? "dynamic" : sub == 4 ? "differencing" : "unknown"; } Marshal.FreeHGlobal(b);
      b = Info(h, 6, out code); if (code == 0) { uint dev = unchecked((uint)Marshal.ReadInt32(b, 8)); o["format"] = dev == 2 ? "vhd" : dev == 3 ? "vhdx" : dev == 4 ? "vhdset" : dev == 1 ? "iso" : "unknown"; } Marshal.FreeHGlobal(b);
      b = Info(h, 3, out code); if (code == 0) { o["parentResolved"] = Marshal.ReadInt32(b, 8) != 0; o["parentLocations"] = MultiString(IntPtr.Add(b, 12)); } Marshal.FreeHGlobal(b);
      b = Info(h, 4, out code); if (code == 0) o["parentIdentifier"] = ReadGuid(b, 8).ToString(); Marshal.FreeHGlobal(b);
      b = Info(h, 5, out code); if (code == 0) o["parentTimestamp"] = unchecked((uint)Marshal.ReadInt32(b, 8)); Marshal.FreeHGlobal(b);
      b = Info(h, 8, out code); if (code == 0) o["aligned4k"] = Marshal.ReadInt32(b, 8) != 0; Marshal.FreeHGlobal(b);
      b = Info(h, 10, out code); if (code == 0) o["physicalSectorSize"] = Marshal.ReadInt32(b, 8); Marshal.FreeHGlobal(b);
      b = Info(h, 11, out code); if (code == 0) o["minimumBytes"] = Marshal.ReadInt64(b, 8); Marshal.FreeHGlobal(b);
      b = Info(h, 12, out code); if (code == 0) o["fragmentation"] = Marshal.ReadInt32(b, 8); Marshal.FreeHGlobal(b);
      b = Info(h, 13, out code); if (code == 0) o["loaded"] = Marshal.ReadInt32(b, 8) != 0; Marshal.FreeHGlobal(b);
      b = Info(h, 14, out code); if (code == 0) o["virtualDiskId"] = ReadGuid(b, 8).ToString(); Marshal.FreeHGlobal(b);
      b = Info(h, 15, out code);
      if (code == 0) { o["changeTracking"] = Marshal.ReadInt32(b, 8) != 0; o["changeTrackingNewer"] = Marshal.ReadInt32(b, 12) != 0; o["changeTrackingId"] = Marshal.PtrToStringUni(IntPtr.Add(b, 16)); }
      else o["changeTrackingUnavailable"] = new Win32Exception(code).Message;
      Marshal.FreeHGlobal(b);
    }
    return o;
  }

  static string[] MultiString(IntPtr p) {
    List<string> items = new List<string>();
    for (int guard = 0; guard < 64; guard++) {
      string s = Marshal.PtrToStringUni(p);
      if (String.IsNullOrEmpty(s)) break;
      items.Add(s);
      p = IntPtr.Add(p, (s.Length + 1) * 2);
    }
    return items.ToArray();
  }

  /** Walk the chain from a child to its base, reading each parent's resolved location. */
  public static object[] Chain(string path) {
    List<object> chain = new List<object>();
    string current = path;
    for (int depth = 0; depth < 64 && !String.IsNullOrEmpty(current); depth++) {
      Hashtable item;
      try { item = Describe(current); } catch (Exception e) { item = new Hashtable(); item["path"] = current; item["error"] = e.Message; chain.Add(item); break; }
      item["depth"] = depth + 1;
      item["lastWriteUtc"] = System.IO.File.GetLastWriteTimeUtc(current).ToString("o");
      chain.Add(item);
      string[] parents = item["parentLocations"] as string[];
      if ((string)item["type"] != "differencing" || parents == null || parents.Length == 0) break;
      string next = null;
      foreach (string candidate in parents) if (System.IO.File.Exists(candidate)) { next = candidate; break; }
      if (next == null) { item["parentMissing"] = true; break; }
      current = next;
    }
    return chain.ToArray();
  }

  // SET_VIRTUAL_DISK_INFO: Version at 0, union at 8, 32 bytes.
  static void SetInfo(SafeFileHandle h, int version, Action<IntPtr> fill, string what) {
    IntPtr info = Zeroed(32);
    try { Marshal.WriteInt32(info, 0, version); fill(info); Check(SetVirtualDiskInformation(h, info), what); }
    finally { Marshal.FreeHGlobal(info); }
  }

  /** Reconnect a moved parent. childDepth 1 is the leaf; with a leaf path the chain may stay attached. */
  public static void SetParent(string child, string parent, int childDepth) {
    IntPtr text = Marshal.StringToHGlobalUni(parent);
    try {
      using (SafeFileHandle h = Open(child, 0x1 /* NO_PARENTS */, false, Guid.Empty)) {
        if (childDepth <= 1) SetInfo(h, 1, p => Marshal.WriteIntPtr(p, 8, text), "SetVirtualDiskInformation(parent)");
        else SetInfo(h, 3, p => { Marshal.WriteInt32(p, 8, childDepth); Marshal.WriteIntPtr(p, 16, text); }, "SetVirtualDiskInformation(parent with depth)");
      }
    } finally { Marshal.FreeHGlobal(text); }
  }

  public static string ResetIdentifier(string path) {
    Guid id = Guid.NewGuid();
    using (SafeFileHandle h = Open(path)) SetInfo(h, 2, p => WriteGuid(p, 8, id), "SetVirtualDiskInformation(identifier)");
    return id.ToString();
  }

  public static void SetChangeTracking(string path, bool enabled) {
    using (SafeFileHandle h = Open(path)) SetInfo(h, 6, p => Marshal.WriteInt32(p, 8, enabled ? 1 : 0), "SetVirtualDiskInformation(change tracking)");
  }

  public static void SetPhysicalSector(string path, int bytes) {
    using (SafeFileHandle h = Open(path)) SetInfo(h, 4, p => Marshal.WriteInt32(p, 8, bytes), "SetVirtualDiskInformation(physical sector size)");
  }

  // MERGE_VIRTUAL_DISK_PARAMETERS version 2: {Version, MergeSourceDepth, MergeTargetDepth}. The leaf is depth 1.
  public static void Merge(string child, int sourceDepth, int targetDepth) {
    IntPtr parameters = Zeroed(16);
    try {
      Marshal.WriteInt32(parameters, 0, 2); Marshal.WriteInt32(parameters, 4, sourceDepth); Marshal.WriteInt32(parameters, 8, targetDepth);
      using (SafeFileHandle h = Open(child)) Check(MergeVirtualDisk(h, 0, parameters, IntPtr.Zero), "MergeVirtualDisk");
    } finally { Marshal.FreeHGlobal(parameters); }
  }

  // RESIZE_VIRTUAL_DISK_PARAMETERS version 1: NewSize at 8. Flag 0x2 shrinks to the smallest safe size, 0x1 skips the check.
  public static long Resize(string path, ulong newSize, uint flags) {
    IntPtr parameters = Zeroed(16);
    try {
      Marshal.WriteInt32(parameters, 0, 1); Marshal.WriteInt64(parameters, 8, unchecked((long)newSize));
      using (SafeFileHandle h = Open(path)) {
        Check(ResizeVirtualDisk(h, flags, parameters, IntPtr.Zero), "ResizeVirtualDisk");
        int code; IntPtr b = Info(h, 1, out code); long size = code == 0 ? Marshal.ReadInt64(b, 8) : -1; Marshal.FreeHGlobal(b); return size;
      }
    } finally { Marshal.FreeHGlobal(parameters); }
  }

  public static object[] ListMetadata(string path) {
    List<object> rows = new List<object>();
    using (SafeFileHandle h = Open(path, 0, true, Guid.Empty)) {
      uint count = 0;
      int code = EnumerateVirtualDiskMetadata(h, ref count, null);
      if (code != 0 && code != 234 && code != 122) Check(code, "EnumerateVirtualDiskMetadata");
      Guid[] items = new Guid[count];
      if (count > 0) Check(EnumerateVirtualDiskMetadata(h, ref count, items), "EnumerateVirtualDiskMetadata");
      foreach (Guid item in items) {
        Guid key = item; uint size = 0;
        GetVirtualDiskMetadata(h, ref key, ref size, IntPtr.Zero);
        IntPtr buffer = Zeroed((int)Math.Max(size, 1));
        try {
          Check(GetVirtualDiskMetadata(h, ref key, ref size, buffer), "GetVirtualDiskMetadata");
          byte[] bytes = new byte[size]; Marshal.Copy(buffer, bytes, 0, (int)size);
          Hashtable row = new Hashtable(); row["id"] = item.ToString(); row["size"] = size; row["base64"] = Convert.ToBase64String(bytes);
          rows.Add(row);
        } finally { Marshal.FreeHGlobal(buffer); }
      }
    }
    return rows.ToArray();
  }

  public static void SetMetadata(string path, string id, string base64) {
    byte[] bytes = Convert.FromBase64String(base64);
    Guid key = new Guid(id);
    IntPtr buffer = Zeroed(Math.Max(bytes.Length, 1));
    try {
      Marshal.Copy(bytes, 0, buffer, bytes.Length);
      using (SafeFileHandle h = Open(path)) Check(SetVirtualDiskMetadata(h, ref key, (uint)bytes.Length, buffer), "SetVirtualDiskMetadata");
    } finally { Marshal.FreeHGlobal(buffer); }
  }

  public static void DeleteMetadata(string path, string id) {
    Guid key = new Guid(id);
    using (SafeFileHandle h = Open(path)) Check(DeleteVirtualDiskMetadata(h, ref key), "DeleteVirtualDiskMetadata");
  }

  // VHD Set checkpoints. TAKE: {Version, SnapshotId} with the union at 4. APPLY: {Version, SnapshotId, LeafSnapshotId}.
  public static string TakeCheckpoint(string set, bool writeable) {
    Guid id = Guid.NewGuid();
    IntPtr parameters = Zeroed(24);
    try {
      Marshal.WriteInt32(parameters, 0, 1); WriteGuid(parameters, 4, id);
      using (SafeFileHandle h = Open(set)) Check(TakeSnapshotVhdSet(h, parameters, writeable ? 1u : 0u), "TakeSnapshotVhdSet");
    } finally { Marshal.FreeHGlobal(parameters); }
    return id.ToString();
  }

  public static void ApplyCheckpoint(string set, string id, string leafId, bool writeable) {
    IntPtr parameters = Zeroed(40);
    try {
      Marshal.WriteInt32(parameters, 0, 1); WriteGuid(parameters, 4, new Guid(id));
      if (!String.IsNullOrEmpty(leafId)) WriteGuid(parameters, 20, new Guid(leafId));
      using (SafeFileHandle h = Open(set)) Check(ApplySnapshotVhdSet(h, parameters, writeable ? 1u : 0u), "ApplySnapshotVhdSet");
    } finally { Marshal.FreeHGlobal(parameters); }
  }

  public static void DeleteCheckpoint(string set, string id, bool persistChangeTracking) {
    IntPtr parameters = Zeroed(24);
    try {
      Marshal.WriteInt32(parameters, 0, 1); WriteGuid(parameters, 4, new Guid(id));
      using (SafeFileHandle h = Open(set)) Check(DeleteSnapshotVhdSet(h, parameters, persistChangeTracking ? 1u : 0u), "DeleteSnapshotVhdSet");
    } finally { Marshal.FreeHGlobal(parameters); }
  }

  // MODIFY_VHDSET_PARAMETERS: Version at 0, union at 8. Version 3 sets the default (active) file path.
  public static void SetActiveLeaf(string set, string leafPath) {
    IntPtr parameters = Zeroed(32); IntPtr text = Marshal.StringToHGlobalUni(leafPath);
    try {
      Marshal.WriteInt32(parameters, 0, 3); Marshal.WriteIntPtr(parameters, 8, text);
      using (SafeFileHandle h = Open(set)) Check(ModifyVhdSet(h, parameters, 0), "ModifyVhdSet(default path)");
    } finally { Marshal.FreeHGlobal(parameters); Marshal.FreeHGlobal(text); }
  }

  public static void RepairCheckpointPath(string set, string id, string file) {
    IntPtr parameters = Zeroed(32); IntPtr text = Marshal.StringToHGlobalUni(file);
    try {
      Marshal.WriteInt32(parameters, 0, 1); WriteGuid(parameters, 8, new Guid(id)); Marshal.WriteIntPtr(parameters, 24, text);
      using (SafeFileHandle h = Open(set)) Check(ModifyVhdSet(h, parameters, 0), "ModifyVhdSet(checkpoint path)");
    } finally { Marshal.FreeHGlobal(parameters); Marshal.FreeHGlobal(text); }
  }

  /** Attach one checkpoint of a set, kept attached after this process ends (PERMANENT_LIFETIME). */
  public static void AttachCheckpoint(string set, string id, bool readOnly) {
    IntPtr parameters = Zeroed(8);
    try {
      Marshal.WriteInt32(parameters, 0, 1);
      using (SafeFileHandle h = Open(set, 0, readOnly, new Guid(id))) Check(AttachVirtualDisk(h, IntPtr.Zero, (readOnly ? 0x1u : 0u) | 0x4u, 0, parameters, IntPtr.Zero), "AttachVirtualDisk");
    } finally { Marshal.FreeHGlobal(parameters); }
  }

  // MIRROR_VIRTUAL_DISK_PARAMETERS version 1: path pointer at 8. Parameters, path and OVERLAPPED stay in unmanaged memory until
  // the progress query reports the end; the mirror is then broken so the new file becomes the active disk.
  public static Hashtable MirrorAndBreak(string path, string destination, string progressFile) {
    IntPtr parameters = Zeroed(16), text = Marshal.StringToHGlobalUni(destination), overlapped = Zeroed(32), progress = Zeroed(24);
    var done = new System.Threading.ManualResetEvent(false);
    try {
      Marshal.WriteInt32(parameters, 0, 1); Marshal.WriteIntPtr(parameters, 8, text);
      Marshal.WriteIntPtr(overlapped, 24, done.SafeWaitHandle.DangerousGetHandle());
      using (SafeFileHandle h = Open(path)) {
        int code = MirrorVirtualDisk(h, 0, parameters, overlapped);
        if (code != 0 && code != ERROR_IO_PENDING) Check(code, "MirrorVirtualDisk");
        for (;;) {
          Check(GetVirtualDiskOperationProgress(h, overlapped, progress), "GetVirtualDiskOperationProgress");
          int status = Marshal.ReadInt32(progress, 0);
          long current = Marshal.ReadInt64(progress, 8), total = Marshal.ReadInt64(progress, 16);
          if (!String.IsNullOrEmpty(progressFile)) System.IO.File.WriteAllText(progressFile, "{\"done\":" + current + ",\"total\":" + total + "}");
          if (status == 0) break;
          if (status != ERROR_IO_PENDING) Check(status, "MirrorVirtualDisk");
          System.Threading.Thread.Sleep(500);
        }
        Check(BreakMirrorVirtualDisk(h), "BreakMirrorVirtualDisk");
      }
      Hashtable result = new Hashtable(); result["active"] = destination; result["previous"] = path; return result;
    } finally { Marshal.FreeHGlobal(parameters); Marshal.FreeHGlobal(text); Marshal.FreeHGlobal(overlapped); Marshal.FreeHGlobal(progress); done.Dispose(); }
  }

  // QUERY_CHANGES_VIRTUAL_DISK_RANGE is {ByteOffset, ByteLength, Reserved}, 24 bytes.
  public static Hashtable QueryChanges(string path, string sinceId, ulong offset, ulong length, int maxRanges) {
    IntPtr ranges = Zeroed(24 * maxRanges);
    try {
      using (SafeFileHandle h = Open(path, 0, true, Guid.Empty)) {
        uint count = (uint)maxRanges; ulong processed;
        Check(QueryChangesVirtualDisk(h, sinceId, offset, length, 0, ranges, ref count, out processed), "QueryChangesVirtualDisk");
        List<object> rows = new List<object>();
        for (int i = 0; i < count; i++) { Hashtable r = new Hashtable(); r["offset"] = Marshal.ReadInt64(ranges, i * 24); r["length"] = Marshal.ReadInt64(ranges, i * 24 + 8); rows.Add(r); }
        Hashtable result = new Hashtable(); result["ranges"] = rows.ToArray(); result["processed"] = processed; result["more"] = processed < length; return result;
      }
    } finally { Marshal.FreeHGlobal(ranges); }
  }
}
`;
