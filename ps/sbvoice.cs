// Silver Bullet helper: is somebody talking in Discord right now? Prints one line when it changes: "1" talking, "0" quiet,
// and "in 0|1" when Discord's sound shows up or goes. It reads how loud Discord is from Windows' own volume meters
// (the moving bars in the Volume Mixer): never the sound itself, and nothing is recorded or kept.
// Every speaker and headset is looked at, because Discord can play on another one than the default (SteelSeries Sonar's "Chat", a headset).
// It quits when Silver Bullet closes it (its input ends).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorCo { }
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { [PreserveSig] int EnumAudioEndpoints(int dataFlow, int stateMask, out IMMDeviceCollection devices); }
[ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceCollection { [PreserveSig] int GetCount(out int n); [PreserveSig] int Item(int i, out IMMDevice d); }
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { [PreserveSig] int Activate(ref Guid iid, int clsCtx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object iface); }
[ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionManager2 {
  [PreserveSig] int GetAudioSessionControl(IntPtr a, int b, out IntPtr c);
  [PreserveSig] int GetSimpleAudioVolume(IntPtr a, int b, out IntPtr c);
  [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator e);
}
[ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionEnumerator { [PreserveSig] int GetCount(out int count); [PreserveSig] int GetSession(int i, out IAudioSessionControl2 s); }
[ComImport, Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl2 {
  [PreserveSig] int GetState(out int state);
  [PreserveSig] int GetDisplayName(IntPtr a);
  [PreserveSig] int SetDisplayName(IntPtr a, IntPtr b);
  [PreserveSig] int GetIconPath(IntPtr a);
  [PreserveSig] int SetIconPath(IntPtr a, IntPtr b);
  [PreserveSig] int GetGroupingParam(IntPtr a);
  [PreserveSig] int SetGroupingParam(IntPtr a, IntPtr b);
  [PreserveSig] int RegisterAudioSessionNotification(IntPtr a);
  [PreserveSig] int UnregisterAudioSessionNotification(IntPtr a);
  [PreserveSig] int GetSessionIdentifier(IntPtr a);
  [PreserveSig] int GetSessionInstanceIdentifier(IntPtr a);
  [PreserveSig] int GetProcessId(out uint pid);
}
[ComImport, Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioMeterInformation { [PreserveSig] int GetPeakValue(out float peak); }

// when it counts as talking: louder than a breath, for longer than a "ding" (Discord's own short sounds don't touch your song)
class Talk {
  public bool On; int loud, quiet;
  public bool Hear(float peak, int ms) { // true when it changed
    if (peak > (On ? 0.008f : 0.02f)) { loud += ms; quiet = 0; } else { quiet += ms; if (quiet > 160) loud = 0; }
    if (!On && loud >= 180) { On = true; return true; }
    if (On && quiet >= 900) { On = false; loud = 0; return true; }
    return false;
  }
}
class SbVoice {
  static Guid mgrId = new Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F");
  static readonly List<IAudioMeterInformation> meters = new List<IAudioMeterInformation>(); static readonly List<object> held = new List<object>();
  static void Look() {
    foreach (var o in held) try { Marshal.ReleaseComObject(o); } catch { }
    held.Clear(); meters.Clear();
    var pids = new HashSet<uint>(); foreach (var n in new[] { "Discord", "DiscordPTB", "DiscordCanary", "Vesktop" }) foreach (var p in Process.GetProcessesByName(n)) { pids.Add((uint)p.Id); p.Dispose(); }
    if (pids.Count == 0) return;
    var en = (IMMDeviceEnumerator)(object)new MMDeviceEnumeratorCo(); held.Add(en); IMMDeviceCollection col; if (en.EnumAudioEndpoints(0, 1, out col) != 0) return; held.Add(col); int c; col.GetCount(out c);
    for (int i = 0; i < c; i++) {
      IMMDevice d; if (col.Item(i, out d) != 0 || d == null) continue; held.Add(d); object o; if (d.Activate(ref mgrId, 23, IntPtr.Zero, out o) != 0 || o == null) continue; held.Add(o);
      IAudioSessionEnumerator se; if (((IAudioSessionManager2)o).GetSessionEnumerator(out se) != 0) continue; held.Add(se); int k; se.GetCount(out k);
      for (int j = 0; j < k; j++) { IAudioSessionControl2 s; if (se.GetSession(j, out s) != 0 || s == null) continue; uint pid; int st; bool ours = s.GetProcessId(out pid) >= 0 && pids.Contains(pid) && s.GetState(out st) == 0 && st != 2; var m = ours ? s as IAudioMeterInformation : null; if (m != null) { meters.Add(m); held.Add(s); } else Marshal.ReleaseComObject(s); }
    }
  }
  static void Say(string s) { Console.Out.WriteLine(s); Console.Out.Flush(); }
  [MTAThread]
  static void Main() {
    var t = new Thread(() => { try { while (Console.In.ReadLine() != null) { } } catch { } Environment.Exit(0); }); t.IsBackground = true; t.Start();
    var talk = new Talk(); int since = 100000, step = 60; string was = "";
    while (true) {
      if (since >= (meters.Count == 0 ? 4000 : 6000) && !(talk.On && since < 20000)) { since = 0; try { Look(); } catch { meters.Clear(); } string now = meters.Count > 0 ? "in 1" : "in 0"; if (now != was) Say(was = now); }
      float peak = 0; foreach (var m in meters) { float p; try { if (m.GetPeakValue(out p) == 0 && p > peak) peak = p; } catch { } }
      if (talk.Hear(peak, step)) Say(talk.On ? "1" : "0");
      int nap = meters.Count == 0 ? 500 : step; Thread.Sleep(nap); since += nap;
    }
  }
}
