// Silver Bullet helper: controller batteries, printed once as JSON and then it quits.
//  - Xbox controllers (Bluetooth or the Xbox adapter): Windows' own XInput battery report (empty / low / medium / full)
//  - PlayStation DualSense / DualShock 4: read from the controller's own report (exact %, and whether it's charging)
//  - Logitech headsets, mice and keyboards on their wireless dongle (LIGHTSPEED / Unifying) or cable: asked over
//    Logitech's own protocol (HID++), the same way G HUB does. Windows itself never sees these batteries.
// It only reads; it never changes anything on a device.
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using Microsoft.Win32.SafeHandles;

class SbPad {
  // ---- XInput ----
  [StructLayout(LayoutKind.Sequential)] struct XBatt { public byte Type; public byte Level; }
  [StructLayout(LayoutKind.Sequential)] struct XState { public uint Packet; public ushort Buttons; public byte LT, RT; public short LX, LY, RX, RY; }
  [DllImport("xinput1_4.dll", EntryPoint = "XInputGetBatteryInformation")] static extern int XBattery(int user, byte devType, out XBatt b);
  [DllImport("xinput1_4.dll", EntryPoint = "XInputGetState")] static extern int XGetState(int user, out XState s);

  // ---- HID ----
  [StructLayout(LayoutKind.Sequential)] struct SP_DEVICE_INTERFACE_DATA { public int cbSize; public Guid InterfaceClassGuid; public int Flags; public IntPtr Reserved; }
  [StructLayout(LayoutKind.Sequential)] struct HIDD_ATTRIBUTES { public int Size; public ushort VendorID; public ushort ProductID; public ushort VersionNumber; }
  [DllImport("hid.dll")] static extern void HidD_GetHidGuid(out Guid g);
  [DllImport("hid.dll")] static extern bool HidD_GetAttributes(SafeFileHandle h, ref HIDD_ATTRIBUTES a);
  [DllImport("hid.dll")] static extern bool HidD_GetFeature(SafeFileHandle h, byte[] buf, int len);
  [DllImport("hid.dll", CharSet = CharSet.Unicode)] static extern bool HidD_GetProductString(SafeFileHandle h, StringBuilder s, int len);
  [DllImport("setupapi.dll", SetLastError = true)] static extern IntPtr SetupDiGetClassDevs(ref Guid g, IntPtr e, IntPtr hwnd, int flags);
  [DllImport("setupapi.dll", SetLastError = true)] static extern bool SetupDiEnumDeviceInterfaces(IntPtr set, IntPtr info, ref Guid g, int i, ref SP_DEVICE_INTERFACE_DATA d);
  [DllImport("setupapi.dll", SetLastError = true, CharSet = CharSet.Unicode)] static extern bool SetupDiGetDeviceInterfaceDetail(IntPtr set, ref SP_DEVICE_INTERFACE_DATA d, IntPtr detail, int size, out int need, IntPtr info);
  [DllImport("setupapi.dll")] static extern bool SetupDiDestroyDeviceInfoList(IntPtr set);
  [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)] static extern SafeFileHandle CreateFile(string name, uint access, uint share, IntPtr sec, uint disp, uint flags, IntPtr tmpl);
  [StructLayout(LayoutKind.Sequential)] struct HIDP_CAPS {
    public ushort Usage; public ushort UsagePage; public ushort InputReportByteLength; public ushort OutputReportByteLength; public ushort FeatureReportByteLength;
    [MarshalAs(UnmanagedType.ByValArray, SizeConst = 17)] public ushort[] Reserved;
    public ushort NumberLinkCollectionNodes, NumberInputButtonCaps, NumberInputValueCaps, NumberInputDataIndices, NumberOutputButtonCaps, NumberOutputValueCaps, NumberOutputDataIndices, NumberFeatureButtonCaps, NumberFeatureValueCaps, NumberFeatureDataIndices;
  }
  [DllImport("hid.dll")] static extern bool HidD_GetPreparsedData(SafeFileHandle h, out IntPtr pp);
  [DllImport("hid.dll")] static extern bool HidD_FreePreparsedData(IntPtr pp);
  [DllImport("hid.dll")] static extern int HidP_GetCaps(IntPtr pp, ref HIDP_CAPS caps);
  [DllImport("hid.dll")] static extern bool HidD_SetOutputReport(SafeFileHandle h, byte[] buf, int len);

  static readonly List<string> outList = new List<string>();
  static string J(string s) { var b = new StringBuilder("\""); foreach (char c in s ?? "") { if (c == '"' || c == '\\') b.Append('\\').Append(c); else if (c < 32) b.Append(' '); else b.Append(c); } return b.Append('"').ToString(); }
  static void Add(string name, int pct, bool approx, bool wired, bool charging) { Add(name, pct, approx, wired, charging, "pad"); }
  static void Add(string name, int pct, bool approx, bool wired, bool charging, string kind) {
    lock (outList) outList.Add("{\"name\":" + J(name) + ",\"battery\":" + (pct < 0 ? "null" : pct.ToString()) + ",\"approx\":" + (approx ? "true" : "false") + ",\"wired\":" + (wired ? "true" : "false") + ",\"charging\":" + (charging ? "true" : "false") + ",\"kind\":" + J(kind) + (kind == "pad" ? ",\"pad\":true" : "") + "}");
  }

  static void XboxPads() {
    for (int u = 0; u < 4; u++) {
      XState st; try { if (XGetState(u, out st) != 0) continue; } catch { return; } // nothing on this slot (or no XInput)
      XBatt b; if (XBattery(u, 0, out b) != 0) continue;
      if (b.Type == 0) continue;                     // disconnected
      if (b.Type == 1) { Add("Xbox Controller" + (u > 0 ? " " + (u + 1) : ""), -1, false, true, false); continue; } // on the cable
      if (b.Type == 0xFF) continue;                  // doesn't say (often a PlayStation pad shown as Xbox by a tool: read below instead)
      int pct = b.Level == 0 ? 5 : b.Level == 1 ? 30 : b.Level == 2 ? 65 : 100;
      Add("Xbox Controller" + (u > 0 ? " " + (u + 1) : ""), pct, true, false, false);
    }
  }

  // every HID device path of one maker ("vid_054c" = Sony, "vid_046d" = Logitech)
  static List<string> HidPaths(string vid) {
    var list = new List<string>();
    Guid g; HidD_GetHidGuid(out g);
    IntPtr set = SetupDiGetClassDevs(ref g, IntPtr.Zero, IntPtr.Zero, 0x12); // present | interface
    if (set == IntPtr.Zero || set == new IntPtr(-1)) return list;
    try {
      for (int i = 0; i < 512; i++) {
        var d = new SP_DEVICE_INTERFACE_DATA(); d.cbSize = Marshal.SizeOf(d);
        if (!SetupDiEnumDeviceInterfaces(set, IntPtr.Zero, ref g, i, ref d)) break;
        int need; SetupDiGetDeviceInterfaceDetail(set, ref d, IntPtr.Zero, 0, out need, IntPtr.Zero);
        if (need <= 0) continue;
        IntPtr buf = Marshal.AllocHGlobal(need);
        try {
          Marshal.WriteInt32(buf, IntPtr.Size == 8 ? 8 : 6);
          if (!SetupDiGetDeviceInterfaceDetail(set, ref d, buf, need, out need, IntPtr.Zero)) continue;
          string path = Marshal.PtrToStringUni(new IntPtr(buf.ToInt64() + 4));
          if (path != null && path.IndexOf(vid, StringComparison.OrdinalIgnoreCase) >= 0) list.Add(path);
        } finally { Marshal.FreeHGlobal(buf); }
      }
    } finally { SetupDiDestroyDeviceInfoList(set); }
    return list;
  }

  static void PlayStationPads() {
    var seen = new HashSet<string>();
    foreach (var path in HidPaths("vid_054c")) { try { ReadSony(path, seen); } catch { } }
  }

  static void ReadSony(string path, HashSet<string> seen) {
    using (var h = CreateFile(path, 0xC0000000, 3, IntPtr.Zero, 3, 0x40000000, IntPtr.Zero)) { // read+write, shared, overlapped
      if (h.IsInvalid) return;
      var a = new HIDD_ATTRIBUTES(); a.Size = Marshal.SizeOf(a);
      if (!HidD_GetAttributes(h, ref a) || a.VendorID != 0x054C) return;
      bool ds5 = a.ProductID == 0x0CE6 || a.ProductID == 0x0DF2;
      bool ds4 = a.ProductID == 0x05C4 || a.ProductID == 0x09CC;
      if (!ds5 && !ds4) return;
      string name = ds5 ? (a.ProductID == 0x0DF2 ? "DualSense Edge" : "DualSense") : "DualShock 4";
      if (seen.Contains(name)) return;
      // over Bluetooth the pad starts with a short report without the battery; asking for its calibration switches it to the full one
      try { var f = new byte[64]; f[0] = (byte)(ds5 ? 0x05 : 0x02); HidD_GetFeature(h, f, f.Length); } catch { }
      using (var fs = new FileStream(h, FileAccess.Read, 1, true)) {
        var rb = new byte[547];
        for (int tries = 0; tries < 12; tries++) {
          var ar = fs.BeginRead(rb, 0, rb.Length, null, null);
          if (!ar.AsyncWaitHandle.WaitOne(400)) return;
          int n = fs.EndRead(ar); if (n < 10) continue;
          int id = rb[0], st = -1;
          if (ds5) { if (id == 0x01 && n >= 54) st = rb[53]; else if (id == 0x31 && n >= 55) st = rb[54]; }
          else { if (id == 0x01 && n >= 31) st = rb[30]; else if (id == 0x11 && n >= 33) st = rb[32]; }
          if (st < 0) continue;
          int level = st & 0x0F; bool usb = id == 0x01 && n > 63;
          bool charging, full = false;
          if (ds5) { int s = (st >> 4) & 0x0F; charging = s == 1; full = s == 2; }
          else { charging = (st & 0x10) != 0; if (charging) level = Math.Min(level, 10); }
          int pct = full ? 100 : Math.Max(0, Math.Min(100, level * 10 + 5));
          seen.Add(name);
          Add(name, pct, false, false, charging);
          return;
        }
      }
    }
  }


  // ---- Logitech (HID++ 2.0): headsets, mice, keyboards ----
  class Hpp {
    public SafeFileHandle h; public FileStream fs; IAsyncResult pend; readonly byte[] rb = new byte[64];
    byte[] Read(int ms) {
      try {
        if (pend == null) pend = fs.BeginRead(rb, 0, rb.Length, null, null);
        if (!pend.AsyncWaitHandle.WaitOne(ms)) return null;
        int n = fs.EndRead(pend); pend = null;
        if (n <= 0) return null;
        var r = new byte[n]; Array.Copy(rb, r, n); return r;
      } catch { pend = null; return null; }
    }
    // one request; the 16 answer bytes, or null (no answer, or the device said no)
    public byte[] Call(byte dev, byte feat, int func, int ms, params byte[] args) {
      var b = new byte[20]; b[0] = 0x11; b[1] = dev; b[2] = feat; b[3] = (byte)((func << 4) | 0x0A);
      Array.Copy(args, 0, b, 4, Math.Min(args.Length, 16));
      try { fs.Write(b, 0, 20); fs.Flush(); } catch { if (!HidD_SetOutputReport(h, b, 20)) return null; }
      var until = DateTime.UtcNow.AddMilliseconds(ms);
      while (DateTime.UtcNow < until) {
        var r = Read(Math.Max(1, (int)(until - DateTime.UtcNow).TotalMilliseconds));
        if (r == null) return null;
        if (r.Length < 7 || r[1] != dev) continue;
        if (r[2] == 0xFF && r[3] == feat && r[4] == b[3]) return null; // HID++ 2.0 error
        if (r[0] == 0x10 && r[2] == 0x8F && r[3] == feat) return null; // HID++ 1.0 error (nothing at that slot)
        if (r[0] == 0x11 && r.Length >= 20 && r[2] == feat && r[3] == b[3]) { var p = new byte[16]; Array.Copy(r, 4, p, 0, 16); return p; }
      }
      return null;
    }
    public byte Feature(byte dev, int id, int ms) { var p = Call(dev, 0x00, 0, ms, (byte)(id >> 8), (byte)(id & 0xFF)); return p == null ? (byte)0 : p[0]; }
  }
  // a Li-ion cell's voltage to a rough percentage (what Logitech's own software does for headsets)
  static int VoltPct(int mv) {
    int[,] t = { { 4186, 100 }, { 4067, 90 }, { 3989, 80 }, { 3922, 70 }, { 3859, 60 }, { 3811, 50 }, { 3778, 40 }, { 3751, 30 }, { 3717, 20 }, { 3671, 10 }, { 3500, 0 } };
    if (mv >= t[0, 0]) return 100;
    for (int i = 1; i < t.GetLength(0); i++) if (mv >= t[i, 0]) { double f = (double)(mv - t[i, 0]) / (t[i - 1, 0] - t[i, 0]); return (int)Math.Round(t[i, 1] + f * (t[i - 1, 1] - t[i, 1])); }
    return 0;
  }
  static string KindOf(string n) {
    string x = (n ?? "").ToLowerInvariant();
    if (x.Contains("headset") || x.Contains("g435") || x.Contains("g535") || x.Contains("g733") || x.Contains("g933") || x.Contains("g935") || x.Contains("pro x") || x.Contains("astro") || x.Contains("audio")) return "audio";
    if (x.Contains("keyboard") || x.Contains("keys") || x.Contains("k8") || x.Contains("g915") || x.Contains("g715") || x.Contains("g815")) return "keyboard";
    return "mouse";
  }
  static void LogitechDevices() {
    var seen = new HashSet<string>();
    foreach (var path in HidPaths("vid_046d")) {
      try {
        using (var h = CreateFile(path, 0xC0000000, 3, IntPtr.Zero, 3, 0x40000000, IntPtr.Zero)) {
          if (h.IsInvalid) continue;
          IntPtr pp; if (!HidD_GetPreparsedData(h, out pp)) continue;
          var caps = new HIDP_CAPS(); caps.Reserved = new ushort[17];
          try { HidP_GetCaps(pp, ref caps); } finally { HidD_FreePreparsedData(pp); }
          if (caps.UsagePage < 0xFF00 || caps.OutputReportByteLength != 20) continue; // only the HID++ "long report" door
          var prod = new StringBuilder(128); HidD_GetProductString(h, prod, 256);
          string pname = prod.ToString().Trim();
          bool receiver = pname.IndexOf("receiver", StringComparison.OrdinalIgnoreCase) >= 0;
          using (var fs = new FileStream(h, FileAccess.ReadWrite, 1, true)) {
            var q = new Hpp(); q.h = h; q.fs = fs;
            var devs = receiver ? new byte[] { 1, 2, 3, 4, 5, 6 } : new byte[] { 0xFF, 1 };
            foreach (byte dev in devs) {
              int ms = receiver ? 250 : 450;
              string name = DeviceName(q, dev, ms);
              if (name == null) continue; // nothing at that slot, or it's switched off
              if (name == "") name = receiver || pname.Length == 0 ? "Logitech" : pname;
              if (seen.Contains(name.ToLowerInvariant())) continue;
              int pct = -1; bool charging = false, approx = false, any = false;
              byte f;
              if ((f = q.Feature(dev, 0x1004, ms)) != 0) { var p = q.Call(dev, f, 1, ms); if (p != null) { any = true; pct = p[0]; if (pct == 0 && p[1] != 0) { pct = (p[1] & 8) != 0 ? 100 : (p[1] & 4) != 0 ? 60 : (p[1] & 2) != 0 ? 20 : 5; approx = true; } charging = p[2] == 1 || p[2] == 2; if (p[2] == 3) { pct = 100; } } }
              if (!any && (f = q.Feature(dev, 0x1000, ms)) != 0) { var p = q.Call(dev, f, 0, ms); if (p != null && p[0] > 0) { any = true; pct = p[0]; charging = p[2] == 1 || p[2] == 2 || p[2] == 4; } }
              if (!any && (f = q.Feature(dev, 0x1001, ms)) != 0) { var p = q.Call(dev, f, 0, ms); if (p != null) { int mv = (p[0] << 8) | p[1]; if (mv > 2500) { any = true; approx = true; pct = VoltPct(mv); charging = (p[2] & 0x80) != 0; } } }
              if (!any && (f = q.Feature(dev, 0x1F20, ms)) != 0) { var p = q.Call(dev, f, 0, ms); if (p != null) { int mv = (p[0] << 8) | p[1]; if (mv > 2500) { any = true; approx = true; pct = VoltPct(mv); charging = p[2] == 3 || p[2] == 2; } } }
              if (!any) continue; // switched off, or doesn't tell
              seen.Add(name.ToLowerInvariant());
              Add(name, Math.Max(0, Math.Min(100, pct)), approx, false, charging, KindOf(name + " " + pname));
            }
          }
        }
      } catch { }
    }
  }
  // the device's own name ("G435 Wireless Gaming Headset", "G502 X LIGHTSPEED"…), or null when nothing answers at that slot
  static string DeviceName(Hpp q, byte dev, int ms) {
    var r = q.Call(dev, 0x00, 0, ms, 0x00, 0x05); // "where is your name?": no answer at all = nothing there
    if (r == null) return null;
    byte f = r[0]; if (f == 0) return "";        // there, but keeps no name
    var p = q.Call(dev, f, 0, ms); if (p == null) return "";
    int len = p[0]; var sb = new StringBuilder();
    for (int off = 0; off < len && off < 64; off += 16) {
      var c = q.Call(dev, f, 1, ms, (byte)off); if (c == null) break;
      for (int i = 0; i < 16 && off + i < len; i++) if (c[i] != 0) sb.Append((char)c[i]);
    }
    string n = sb.ToString().Trim();
    return n.Length > 0 ? n : "";
  }

  static void Main() {
    Console.OutputEncoding = new UTF8Encoding(false);
    try { XboxPads(); } catch { }
    var t = new Thread(() => { try { PlayStationPads(); } catch { } }); t.IsBackground = true; t.Start();
    var lg = new Thread(() => { try { LogitechDevices(); } catch { } }); lg.IsBackground = true; lg.Start();
    var until = DateTime.UtcNow.AddMilliseconds(6000);
    t.Join(4000); lg.Join(Math.Max(0, (int)(until - DateTime.UtcNow).TotalMilliseconds));
    string json; lock (outList) json = "[" + string.Join(",", outList) + "]";
    Console.Out.Write(json); Console.Out.Flush();
    Environment.Exit(0);
  }
}
