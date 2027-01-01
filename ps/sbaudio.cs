// Silver Bullet helper: the phone's mixer. Reads one command per line on stdin, answers one line on stdout:
//   list               → JSON: the speakers' volume + every app that plays sound (volume, mute, how loud right now)
//   vol KEY 0..1       set an app's volume (KEY = its program path, lower case; every window of that program follows)
//   mute KEY 0|1       mute / unmute an app
//   hush NAME 1|0|2    a program ("spotify") silent on every speaker and headset, and back again; one you muted yourself stays muted (2: back whatever happened)
//   mvol 0..1          the main volume;  mmute 0|1  mute everything
//   mic t|0|1          the microphone: toggle / unmute / mute (answers whether it's muted now);  micvol 0..1  its level
// It only talks to Windows' own volume controls (the same ones as the Volume Mixer), and quits when Silver Bullet closes.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorCo { }

[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  [PreserveSig] int EnumAudioEndpoints(int dataFlow, int stateMask, out IMMDeviceCollection devices);
  [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice endpoint);
}
[ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceCollection { [PreserveSig] int GetCount(out int n); [PreserveSig] int Item(int i, out IMMDevice d); }
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  [PreserveSig] int Activate(ref Guid iid, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
  [PreserveSig] int OpenPropertyStore(int access, out IPropertyStore store);
}
[StructLayout(LayoutKind.Sequential)] struct PROPERTYKEY { public Guid fmtid; public int pid; }
[StructLayout(LayoutKind.Explicit, Size = 24)] struct PROPVARIANT { [FieldOffset(0)] public ushort vt; [FieldOffset(8)] public IntPtr p; }
[ComImport, Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPropertyStore {
  [PreserveSig] int GetCount(out int n);
  [PreserveSig] int GetAt(int i, out PROPERTYKEY k);
  [PreserveSig] int GetValue(ref PROPERTYKEY k, out PROPVARIANT v);
}
[ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionManager2 {
  [PreserveSig] int GetAudioSessionControl(IntPtr a, int b, out IntPtr c);
  [PreserveSig] int GetSimpleAudioVolume(IntPtr a, int b, out IntPtr c);
  [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator e);
}
[ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionEnumerator {
  [PreserveSig] int GetCount(out int count);
  [PreserveSig] int GetSession(int i, out IAudioSessionControl2 s);
}
[ComImport, Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl2 {
  [PreserveSig] int GetState(out int state);
  [PreserveSig] int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string name);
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
  [PreserveSig] int IsSystemSoundsSession();
}
[ComImport, Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ISimpleAudioVolume {
  [PreserveSig] int SetMasterVolume(float level, ref Guid ctx);
  [PreserveSig] int GetMasterVolume(out float level);
  [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, ref Guid ctx);
  [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
}
[ComImport, Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioMeterInformation {
  [PreserveSig] int GetPeakValue(out float peak);
}
[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  [PreserveSig] int RegisterControlChangeNotify(IntPtr a);
  [PreserveSig] int UnregisterControlChangeNotify(IntPtr a);
  [PreserveSig] int GetChannelCount(out int n);
  [PreserveSig] int SetMasterVolumeLevel(float db, ref Guid ctx);
  [PreserveSig] int SetMasterVolumeLevelScalar(float level, ref Guid ctx);
  [PreserveSig] int GetMasterVolumeLevel(out float db);
  [PreserveSig] int GetMasterVolumeLevelScalar(out float level);
  [PreserveSig] int SetChannelVolumeLevel(int c, float db, ref Guid ctx);
  [PreserveSig] int SetChannelVolumeLevelScalar(int c, float level, ref Guid ctx);
  [PreserveSig] int GetChannelVolumeLevel(int c, out float db);
  [PreserveSig] int GetChannelVolumeLevelScalar(int c, out float level);
  [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, ref Guid ctx);
  [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
}

class SbAudio {
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, int flags, StringBuilder name, ref int size);

  static Guid ctx = Guid.Empty;
  static Guid IID_SessMgr = new Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F");
  static Guid IID_EpVol = new Guid("5CDF2C82-841E-4546-9722-0CF74078229A");
  static Guid IID_Meter = new Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064");
  static Dictionary<string, string> nameCache = new Dictionary<string, string>();

  static IMMDevice Speakers() { return Endpoint(0, 1); } // render, multimedia
  static IMMDevice Endpoint(int flow, int role) {
    var en = (IMMDeviceEnumerator)(new MMDeviceEnumeratorCo());
    IMMDevice dev; if (en.GetDefaultAudioEndpoint(flow, role, out dev) != 0) return null;
    return dev;
  }
  static T Act<T>(IMMDevice dev, Guid iid) where T : class {
    object o; return dev.Activate(ref iid, 23, IntPtr.Zero, out o) == 0 ? o as T : null; // CLSCTX_ALL
  }
  static string ExePath(uint pid) {
    IntPtr h = OpenProcess(0x1000, false, pid); if (h == IntPtr.Zero) return "";
    try { var sb = new StringBuilder(1024); int n = sb.Capacity; return QueryFullProcessImageName(h, 0, sb, ref n) ? sb.ToString() : ""; }
    finally { CloseHandle(h); }
  }
  static string NiceName(string path, uint pid) {
    string n;
    if (nameCache.TryGetValue(path, out n)) return n;
    n = "";
    try { if (path != "") n = FileVersionInfo.GetVersionInfo(path).FileDescription ?? ""; } catch { }
    if (n.Trim() == "" || n.Length > 40) { try { n = path != "" ? Path.GetFileNameWithoutExtension(path) : Process.GetProcessById((int)pid).ProcessName; } catch { n = "?"; } }
    nameCache[path] = n.Trim();
    return n.Trim();
  }

  class App { public string key, name, path; public float vol, peak; public bool mute; public List<ISimpleAudioVolume> vols = new List<ISimpleAudioVolume>(); }

  static List<App> Apps(IMMDevice dev) {
    var list = new List<App>(); var by = new Dictionary<string, App>();
    var mgr = Act<IAudioSessionManager2>(dev, IID_SessMgr); if (mgr == null) return list;
    IAudioSessionEnumerator se; if (mgr.GetSessionEnumerator(out se) != 0) return list;
    int count; se.GetCount(out count);
    for (int i = 0; i < count; i++) {
      IAudioSessionControl2 s; if (se.GetSession(i, out s) != 0 || s == null) continue;
      int state; s.GetState(out state); if (state == 2) continue; // expired
      uint pid; s.GetProcessId(out pid);
      bool sys = s.IsSystemSoundsSession() == 0;
      string path = sys ? "" : ExePath(pid);
      string key = sys ? "system" : (path != "" ? path.ToLowerInvariant() : "pid:" + pid);
      if (!sys && pid == 0) continue;
      App a; if (!by.TryGetValue(key, out a)) { a = new App { key = key, path = path, name = sys ? "@system" : NiceName(path, pid), vol = 1 }; by[key] = a; list.Add(a); }
      var v = s as ISimpleAudioVolume; if (v != null) { a.vols.Add(v); float f; bool m; v.GetMasterVolume(out f); v.GetMute(out m); a.vol = f; a.mute = m; }
      var meter = s as IAudioMeterInformation; if (meter != null) { float p; if (meter.GetPeakValue(out p) == 0 && p > a.peak) a.peak = p; }
    }
    return list;
  }

  static string J(string s) {
    var b = new StringBuilder("\"");
    foreach (char c in s ?? "") { if (c == '"' || c == '\\') b.Append('\\').Append(c); else if (c < 32) b.Append("\\u").Append(((int)c).ToString("x4")); else b.Append(c); }
    return b.Append('"').ToString();
  }
  static string F(float f) { return Math.Round(f, 3).ToString(CultureInfo.InvariantCulture); }

  // the device's name as Windows shows it ("Speakers (G435)", "Microphone (USB)"…)
  static string DevName(IMMDevice d) {
    try {
      IPropertyStore ps; if (d.OpenPropertyStore(0, out ps) != 0 || ps == null) return "";
      var k = new PROPERTYKEY { fmtid = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0"), pid = 14 };
      PROPVARIANT v; if (ps.GetValue(ref k, out v) != 0) return "";
      return v.vt == 31 && v.p != IntPtr.Zero ? Marshal.PtrToStringUni(v.p) : "";
    } catch { return ""; }
  }
  static string MicJson() {
    var dev = Endpoint(1, 0); if (dev == null) return "null";
    var ep = Act<IAudioEndpointVolume>(dev, IID_EpVol); var mm = Act<IAudioMeterInformation>(dev, IID_Meter);
    float v = 0, pk = 0; bool m = false;
    if (ep != null) { ep.GetMasterVolumeLevelScalar(out v); ep.GetMute(out m); }
    if (mm != null) mm.GetPeakValue(out pk);
    return "{\"name\":" + J(DevName(dev)) + ",\"vol\":" + F(v) + ",\"mute\":" + (m ? "true" : "false") + ",\"peak\":" + F(pk) + "}";
  }
  static string List() {
    var dev = Speakers(); if (dev == null) return "{\"ok\":false}";
    var ep = Act<IAudioEndpointVolume>(dev, IID_EpVol); var mm = Act<IAudioMeterInformation>(dev, IID_Meter);
    float mv = 0, mp = 0; bool mmute = false;
    if (ep != null) { ep.GetMasterVolumeLevelScalar(out mv); ep.GetMute(out mmute); }
    if (mm != null) mm.GetPeakValue(out mp);
    var b = new StringBuilder("{\"ok\":true,\"mic\":" + MicJson() + ",\"master\":{\"dev\":" + J(DevName(dev)) + ",\"vol\":" + F(mv) + ",\"mute\":" + (mmute ? "true" : "false") + ",\"peak\":" + F(mp) + "},\"apps\":[");
    bool first = true;
    foreach (var a in Apps(dev)) {
      if (!first) b.Append(','); first = false;
      b.Append("{\"key\":" + J(a.key) + ",\"name\":" + J(a.name) + ",\"path\":" + J(a.path) + ",\"vol\":" + F(a.vol) + ",\"mute\":" + (a.mute ? "true" : "false") + ",\"peak\":" + F(a.peak) + "}");
    }
    return b.Append("]}").ToString();
  }
  static string Set(string key, Action<ISimpleAudioVolume> fn) {
    var dev = Speakers(); if (dev == null) return "{\"ok\":false}";
    int n = 0;
    foreach (var a in Apps(dev)) if (a.key == key) foreach (var v in a.vols) { fn(v); n++; }
    return "{\"ok\":" + (n > 0 ? "true" : "false") + "}";
  }

  // every speaker and headset: the program can play on another one than the default (SteelSeries Sonar)
  static HashSet<string> hushed = new HashSet<string>();
  static string Hush(string name, string how) {
    var en = (IMMDeviceEnumerator)(new MMDeviceEnumeratorCo()); IMMDeviceCollection col; int c, n = 0;
    if (en.EnumAudioEndpoints(0, 1, out col) != 0 || col == null) return "{\"ok\":false}"; col.GetCount(out c);
    for (int i = 0; i < c; i++) {
      IMMDevice dev; if (col.Item(i, out dev) != 0 || dev == null) continue;
      foreach (var a in Apps(dev)) {
        if (a.path == "" || !Path.GetFileNameWithoutExtension(a.path).Equals(name, StringComparison.OrdinalIgnoreCase)) continue;
        string id = i + "|" + a.key; n++;
        if (how == "1") { if (a.mute) continue; hushed.Add(id); foreach (var v in a.vols) v.SetMute(true, ref ctx); }
        else if (how == "2" || hushed.Contains(id)) foreach (var v in a.vols) v.SetMute(false, ref ctx);
      }
    }
    if (how != "1" && n > 0) hushed.Clear();
    return "{\"ok\":" + (n > 0 ? "true" : "false") + "}";
  }

  [MTAThread]
  static void Main() {
    Console.OutputEncoding = new UTF8Encoding(false);
    var input = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false));
    string line;
    while ((line = input.ReadLine()) != null) {
      string outp;
      try {
        var p = line.Trim().Split(new[] { ' ' }, 2);
        string cmd = p[0], rest = p.Length > 1 ? p[1] : "";
        if (cmd == "list") outp = List();
        else if (cmd == "mvol" || cmd == "mmute") {
          var dev = Speakers(); var ep = dev == null ? null : Act<IAudioEndpointVolume>(dev, IID_EpVol);
          if (ep == null) outp = "{\"ok\":false}";
          else { if (cmd == "mvol") ep.SetMasterVolumeLevelScalar(Clamp(rest), ref ctx); else ep.SetMute(rest.Trim() == "1", ref ctx); outp = "{\"ok\":true}"; }
        }
        else if (cmd == "hush") { var q = rest.Split(' '); outp = q.Length == 2 ? Hush(q[0], q[1]) : "{\"ok\":false}"; }
        else if (cmd == "micvol") {
          var dev = Endpoint(1, 0); var ep = dev == null ? null : Act<IAudioEndpointVolume>(dev, IID_EpVol);
          if (ep == null) outp = "{\"ok\":false}"; else { ep.SetMasterVolumeLevelScalar(Clamp(rest), ref ctx); outp = "{\"ok\":true}"; }
        }
        else if (cmd == "mic") {
          var dev = Endpoint(1, 0); var ep = dev == null ? null : Act<IAudioEndpointVolume>(dev, IID_EpVol);
          if (ep == null) outp = "{\"ok\":false}";
          else { bool m; ep.GetMute(out m); bool want = rest.Trim() == "t" ? !m : rest.Trim() == "1"; ep.SetMute(want, ref ctx); outp = "{\"ok\":true,\"mute\":" + (want ? "true" : "false") + "}"; }
        }
        else if (cmd == "vol" || cmd == "mute") {
          int sp = rest.LastIndexOf(' ');
          string key = sp > 0 ? rest.Substring(0, sp) : rest, val = sp > 0 ? rest.Substring(sp + 1) : "";
          if (cmd == "vol") { float f = Clamp(val); outp = Set(key, v => v.SetMasterVolume(f, ref ctx)); }
          else { bool m = val == "1"; outp = Set(key, v => v.SetMute(m, ref ctx)); }
        }
        else outp = "{\"ok\":false}";
      } catch (Exception e) { outp = "{\"ok\":false,\"err\":" + J(e.Message) + "}"; }
      Console.Out.WriteLine(outp); Console.Out.Flush();
    }
  }
  static float Clamp(string s) { float f; if (!float.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out f)) f = 0; return Math.Max(0f, Math.Min(1f, f)); }
}
