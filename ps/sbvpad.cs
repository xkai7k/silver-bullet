// Silver Bullet helper: the friends' phones as real controllers. It talks to the ViGEm bus (the same driver DS4Windows uses),
// so a game or an emulator sees an ordinary Xbox 360 (or PlayStation 4) controller. One command per line on stdin:
//   + id x|d                              plug controller "id" in (x = Xbox, d = PlayStation 4)
//   - id                                  unplug it
//   r id buttons lt rt lx ly rx ry        its buttons and sticks right now (Xbox numbers: sticks -32768..32767, up is positive)
//   ping n                                answers "pong n"
// It prints: "bus 1" / "bus 0" (is the driver there), "on id slot" (slot 0..3, or -1), "fail id why", "rum id big small" (vibration).
// "test" as an argument: plugs four in, nudges their sticks (too little for any game to notice), reads that back through Windows, and prints how long it took.
// It quits when Silver Bullet closes (its stdin closes), and every controller leaves with it.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
using Microsoft.Win32.SafeHandles;

class SbVPad {
  [StructLayout(LayoutKind.Sequential)] struct IFACE { public int cbSize; public Guid g; public int Flags; public IntPtr Reserved; }
  [DllImport("setupapi.dll", SetLastError = true)] static extern IntPtr SetupDiGetClassDevs(ref Guid g, IntPtr e, IntPtr hwnd, int flags);
  [DllImport("setupapi.dll", SetLastError = true)] static extern bool SetupDiEnumDeviceInterfaces(IntPtr set, IntPtr info, ref Guid g, int i, ref IFACE d);
  [DllImport("setupapi.dll", SetLastError = true, CharSet = CharSet.Unicode)] static extern bool SetupDiGetDeviceInterfaceDetail(IntPtr set, ref IFACE d, IntPtr detail, int size, out int need, IntPtr info);
  [DllImport("setupapi.dll")] static extern bool SetupDiDestroyDeviceInfoList(IntPtr set);
  [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)] static extern SafeFileHandle CreateFile(string n, uint a, uint s, IntPtr sec, uint d, uint f, IntPtr t);
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool DeviceIoControl(SafeFileHandle h, uint code, byte[] i, int il, IntPtr o, int ol, IntPtr got, IntPtr ov);
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool DeviceIoControl(SafeFileHandle h, uint code, IntPtr i, int il, IntPtr o, int ol, IntPtr got, IntPtr ov);
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool GetOverlappedResult(SafeFileHandle h, IntPtr ov, out int got, bool wait);
  [DllImport("kernel32.dll")] static extern IntPtr CreateEvent(IntPtr a, bool manual, bool state, IntPtr name);
  [DllImport("winmm.dll")] static extern uint timeBeginPeriod(uint ms);
  [StructLayout(LayoutKind.Sequential)] struct XState { public uint Packet; public ushort Buttons; public byte LT, RT; public short LX, LY, RX, RY; }
  [DllImport("xinput1_4.dll", EntryPoint = "XInputGetState")] static extern int XGetState(int user, out XState s);

  const uint W = 2, RW = 3;
  static uint Ctl(uint fn, uint access) { return (0x2au << 16) | (access << 14) | ((0x801 + fn) << 2); }
  static SafeFileHandle bus;
  static readonly object say = new object();
  static void Say(string s) { lock (say) { Console.Out.WriteLine(s); Console.Out.Flush(); } }

  // one request to the driver, with memory of its own (several can wait at once: each controller's vibration waits for a long time)
  class Call {
    readonly IntPtr buf, ov; readonly int size;
    public Call(int n) { size = n; buf = Marshal.AllocHGlobal(n); ov = Marshal.AllocHGlobal(32); ev = CreateEvent(IntPtr.Zero, true, false, IntPtr.Zero); }
    readonly IntPtr ev;
    public int Go(uint code, byte[] data) {
      for (int i = 0; i < 32; i += 4) Marshal.WriteInt32(ov, i, 0);
      Marshal.WriteIntPtr(ov, 8 + 2 * IntPtr.Size, ev); // OVERLAPPED.hEvent
      Marshal.Copy(data, 0, buf, size); int got;
      if (!DeviceIoControl(bus, code, buf, size, buf, size, IntPtr.Zero, ov)) { int e = Marshal.GetLastWin32Error(); if (e != 997) return e; }
      if (!GetOverlappedResult(bus, ov, out got, true)) return Marshal.GetLastWin32Error();
      Marshal.Copy(buf, data, 0, size); return 0;
    }
  }
  static byte[] Msg(int size, params int[] head) { byte[] b = new byte[size]; BitConverter.GetBytes(size).CopyTo(b, 0); for (int i = 0; i < head.Length; i++) BitConverter.GetBytes(head[i]).CopyTo(b, 4 + i * 4); return b; }

  static bool Open() {
    Guid g = new Guid("96E42B22-F5E9-42F8-B043-ED0F932F014F");
    IntPtr set = SetupDiGetClassDevs(ref g, IntPtr.Zero, IntPtr.Zero, 0x12); // present, by interface
    if (set == new IntPtr(-1)) return false;
    try {
      for (int i = 0; ; i++) {
        IFACE d = new IFACE(); d.cbSize = Marshal.SizeOf(typeof(IFACE));
        if (!SetupDiEnumDeviceInterfaces(set, IntPtr.Zero, ref g, i, ref d)) return false;
        int need; SetupDiGetDeviceInterfaceDetail(set, ref d, IntPtr.Zero, 0, out need, IntPtr.Zero);
        IntPtr p = Marshal.AllocHGlobal(need); Marshal.WriteInt32(p, IntPtr.Size == 8 ? 8 : 6);
        if (SetupDiGetDeviceInterfaceDetail(set, ref d, p, need, out need, IntPtr.Zero)) {
          bus = CreateFile(Marshal.PtrToStringUni(new IntPtr(p.ToInt64() + 4)), 0xC0000000, 3, IntPtr.Zero, 3, 0xE0000080, IntPtr.Zero);
          if (!bus.IsInvalid && new Call(8).Go(Ctl(2, W), Msg(8, 1)) == 0) { Marshal.FreeHGlobal(p); return true; }
          bus.Dispose();
        }
        Marshal.FreeHGlobal(p);
      }
    } finally { SetupDiDestroyDeviceInfoList(set); }
  }

  class Pad { public int Serial, Slot = -1; public bool Ds4; public volatile bool On; public Call Send = new Call(20); public byte[] Rep; }
  static readonly Dictionary<string, Pad> pads = new Dictionary<string, Pad>();

  static Pad Plug(string id, bool ds4, out int err) {
    Pad p = new Pad(); p.Ds4 = ds4; err = 0; Call c = new Call(16);
    for (int s = 1; s < 64; s++) { byte[] m = Msg(16, s, ds4 ? 2 : 0); err = c.Go(Ctl(0, W), m); if (err == 0) { p.Serial = s; break; } if (err == 5 || err == 6 || err == 31) break; }
    if (p.Serial == 0) return null;
    if (new Call(8).Go(Ctl(3, W), Msg(8, p.Serial)) != 0) Thread.Sleep(700); // (an older driver can't say when it's ready)
    p.On = true; p.Rep = Msg(20, p.Serial);
    if (!ds4) p.Slot = Find(p);
    if (!ds4) Vibration(id, p); return p;
  }
  // which of Windows' four controller places it got: a stick value nobody would notice is sent, and the place that shows it is the one
  static int Find(Pad p) {
    for (int t = 0; t < 120; t++) {
      int a = 101 + p.Serial * 13 + (t & 1) * 7, b = -211 - p.Serial * 11; XState x; Report(p, 0, 0, 0, a, b, 0, 0); Thread.Sleep(12);
      for (int i = 0; i < 4; i++) if (XGetState(i, out x) == 0 && x.LX == a && x.LY == b) return i;
    }
    return -1;
  }
  static void Vibration(string id, Pad p) {
    Thread t = new Thread(delegate() {
      Call c = new Call(12); int last = -1, bad = 0;
      while (p.On) { byte[] m = Msg(12, p.Serial); int e = c.Go(Ctl(0x200, RW), m); if (!p.On) return; if (e != 0) { if (++bad > 20) return; Thread.Sleep(200); continue; } bad = 0; int v = m[8] << 8 | m[9]; if (v != last) { last = v; Say("rum " + id + " " + m[8] + " " + m[9]); } }
    }); t.IsBackground = true; t.Start();
  }
  static void Unplug(Pad p) { p.On = false; new Call(8).Go(Ctl(1, W), Msg(8, p.Serial)); }

  static byte B(int v) { return (byte)(v < 0 ? 0 : v > 255 ? 255 : v); }
  static void S16(byte[] b, int at, int v) { if (v < -32768) v = -32768; if (v > 32767) v = 32767; b[at] = (byte)v; b[at + 1] = (byte)(v >> 8); }
  static int Report(Pad p, int btn, int lt, int rt, int lx, int ly, int rx, int ry) {
    byte[] r = p.Rep;
    BitConverter.GetBytes(20).CopyTo(r, 0); BitConverter.GetBytes(p.Serial).CopyTo(r, 4);
    if (!p.Ds4) { r[8] = (byte)btn; r[9] = (byte)(btn >> 8); r[10] = B(lt); r[11] = B(rt); S16(r, 12, lx); S16(r, 14, ly); S16(r, 16, rx); S16(r, 18, ry); return p.Send.Go(Ctl(0x201, W), r); }
    bool u = (btn & 1) != 0, d = (btn & 2) != 0, l = (btn & 4) != 0, g = (btn & 8) != 0;
    int hat = u ? (g ? 1 : l ? 7 : 0) : d ? (g ? 3 : l ? 5 : 4) : g ? 2 : l ? 6 : 8, w = hat;
    int[] map = { 0x4000, 4, 0x1000, 5, 0x2000, 6, 0x8000, 7, 0x100, 8, 0x200, 9, 0x20, 12, 0x10, 13, 0x40, 14, 0x80, 15 };
    for (int i = 0; i < map.Length; i += 2) if ((btn & map[i]) != 0) w |= 1 << map[i + 1];
    if (lt > 20) w |= 1 << 10; if (rt > 20) w |= 1 << 11;
    r[8] = B((lx + 32768) >> 8); r[9] = B(255 - ((ly + 32768) >> 8)); r[10] = B((rx + 32768) >> 8); r[11] = B(255 - ((ry + 32768) >> 8));
    r[12] = (byte)w; r[13] = (byte)(w >> 8); r[14] = (byte)((btn & 0x400) != 0 ? 1 : 0); r[15] = B(lt); r[16] = B(rt); r[17] = r[18] = r[19] = 0;
    return p.Send.Go(Ctl(0x202, W), r);
  }

  static void Test() {
    int err; Pad[] all = new Pad[4]; for (int i = 0; i < 4; i++) { all[i] = Plug("t" + i, false, out err); Say("pad " + i + (all[i] == null ? " failed " + err : " slot " + all[i].Slot)); }
    Pad p = all[0]; if (p == null) return; Thread.Sleep(600); XState s; Stopwatch w = new Stopwatch(); double sum = 0, max = 0; int bad = 0, n = 0;
    foreach (Pad q in all) { if (q == null || q.Slot < 0) continue; for (int i = 1; i < 60; i++) { int b = 0; w.Restart(); Report(q, b, i % 25, 0, i * 90, -i * 90, 0, 0); bool ok = false; while (w.ElapsedMilliseconds < 100) { if (XGetState(q.Slot, out s) == 0 && s.Buttons == b && s.LT == i % 25 && s.LX == i * 90 && s.LY == -i * 90) { ok = true; break; } } double ms = w.Elapsed.TotalMilliseconds; if (!ok) bad++; else { n++; sum += ms; if (ms > max) max = ms; } Thread.Sleep(4); } }
    Say("read back " + n + " ok, " + bad + " wrong, average " + (sum / Math.Max(1, n)).ToString("0.00") + " ms, slowest " + max.ToString("0.00") + " ms");
    foreach (Pad q in all) if (q != null) Unplug(q);
    p = Plug("d", true, out err); if (p != null) Thread.Sleep(1500); Say("ps4 pad " + (p == null ? "failed " + err : "ok, report " + Report(p, 0, 0, 0, 0, 0, 0, 0))); if (p != null) Unplug(p);
  }

  // a controller coming in takes a moment: it waits its turn beside the others, so nobody's buttons stop for it
  static readonly object turn = new object(); static int queued, served;
  static void Later(ThreadStart f) { int me = queued++; Thread t = new Thread(delegate() { lock (turn) { while (served != me) Monitor.Wait(turn); } try { f(); } catch (Exception e) { Say("fail line " + e.Message); } lock (turn) { served++; Monitor.PulseAll(turn); } }); t.IsBackground = true; t.Start(); }
  static void Take(string id) { Pad p; lock (pads) { if (!pads.TryGetValue(id, out p)) return; pads.Remove(id); } Unplug(p); }
  static void Add(string id, bool ds4) { Take(id); int err; Pad p = Plug(id, ds4, out err); if (p == null) { Say("fail " + id + " " + err); return; } Report(p, 0, 0, 0, 0, 0, 0, 0); lock (pads) pads[id] = p; Say("on " + id + " " + p.Slot); }

  static void Main(string[] a) {
    try { Process.GetCurrentProcess().PriorityClass = ProcessPriorityClass.High; } catch { }
    try { timeBeginPeriod(1); } catch { }
    bool have = false; try { have = Open(); } catch (Exception e) { Say("fail bus " + e.Message); }
    Say("bus " + (have ? 1 : 0)); if (a.Length > 0) { if (have) Test(); return; }
    string l; char[] sp = { ' ' };
    while ((l = Console.In.ReadLine()) != null) {
      try {
        string[] x = l.Split(sp, StringSplitOptions.RemoveEmptyEntries); if (x.Length == 0) continue; Pad p = null;
        if (x[0] == "r") { lock (pads) pads.TryGetValue(x[1], out p); if (p != null) Report(p, int.Parse(x[2]), int.Parse(x[3]), int.Parse(x[4]), int.Parse(x[5]), int.Parse(x[6]), int.Parse(x[7]), int.Parse(x[8])); }
        else if (x[0] == "+") { string id = x[1]; bool d = x[2] == "d"; if (!have) { have = Open(); Say("bus " + (have ? 1 : 0)); } if (!have) { Say("fail " + id + " nobus"); continue; } Later(delegate() { Add(id, d); }); }
        else if (x[0] == "-") { string id = x[1]; Later(delegate() { Take(id); }); }
        else if (x[0] == "ping") Say("pong " + x[1]);
      } catch (Exception e) { Say("fail line " + e.Message); }
    }
    lock (pads) foreach (Pad p in pads.Values) Unplug(p);
  }
}
