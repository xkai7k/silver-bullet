// Silver Bullet helper: controller batteries, printed once as JSON and then it quits.
//  - Xbox controllers (Bluetooth or the Xbox adapter): Windows' own XInput battery report (empty / low / medium / full)
//  - PlayStation DualSense / DualShock 4: read from the controller's own report (exact %, and whether it's charging)
// It only reads; it never changes anything on the controller.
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

  static readonly List<string> outList = new List<string>();
  static string J(string s) { var b = new StringBuilder("\""); foreach (char c in s ?? "") { if (c == '"' || c == '\\') b.Append('\\').Append(c); else if (c < 32) b.Append(' '); else b.Append(c); } return b.Append('"').ToString(); }
  static void Add(string name, int pct, bool approx, bool wired, bool charging) {
    outList.Add("{\"name\":" + J(name) + ",\"battery\":" + (pct < 0 ? "null" : pct.ToString()) + ",\"approx\":" + (approx ? "true" : "false") + ",\"wired\":" + (wired ? "true" : "false") + ",\"charging\":" + (charging ? "true" : "false") + ",\"pad\":true}");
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

  static void PlayStationPads() {
    Guid g; HidD_GetHidGuid(out g);
    IntPtr set = SetupDiGetClassDevs(ref g, IntPtr.Zero, IntPtr.Zero, 0x12); // present | interface
    if (set == IntPtr.Zero || set == new IntPtr(-1)) return;
    var seen = new HashSet<string>();
    try {
      for (int i = 0; i < 256; i++) {
        var d = new SP_DEVICE_INTERFACE_DATA(); d.cbSize = Marshal.SizeOf(d);
        if (!SetupDiEnumDeviceInterfaces(set, IntPtr.Zero, ref g, i, ref d)) break;
        int need; SetupDiGetDeviceInterfaceDetail(set, ref d, IntPtr.Zero, 0, out need, IntPtr.Zero);
        IntPtr buf = Marshal.AllocHGlobal(need);
        string path;
        try { Marshal.WriteInt32(buf, IntPtr.Size == 8 ? 8 : 6); if (!SetupDiGetDeviceInterfaceDetail(set, ref d, buf, need, out need, IntPtr.Zero)) continue; path = Marshal.PtrToStringUni(new IntPtr(buf.ToInt64() + 4)); }
        finally { Marshal.FreeHGlobal(buf); }
        if (path == null || path.IndexOf("vid_054c", StringComparison.OrdinalIgnoreCase) < 0) continue; // Sony only
        try { ReadSony(path, seen); } catch { }
      }
    } finally { SetupDiDestroyDeviceInfoList(set); }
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

  static void Main() {
    Console.OutputEncoding = new UTF8Encoding(false);
    try { XboxPads(); } catch { }
    var t = new Thread(() => { try { PlayStationPads(); } catch { } }); t.Start(); t.Join(4000);
    Console.Out.Write("[" + string.Join(",", outList) + "]"); Console.Out.Flush();
  }
}
