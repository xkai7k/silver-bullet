// Silver Bullet helper: a few KB of memory, prints one line every 2 seconds:
//   {"fs":3,"fg":"game.exe","idle":12,"alive":1}
// fs = Windows' own "what is the user doing" (3 = a full-screen game, 2 = something full screen / presenting)
// fg = the program in front, idle = minutes since the last key/mouse touch
// alive = is the game we were told about still running (1 / 0), or -1 when no game is being watched.
// Silver Bullet tells it which game to watch by writing a line on its input: "watch game.exe" (or "watch" to stop).
// exe = the full path of the program in front, pid = its number, t = its window's name (only for an emulator: the game's name is there)
// "play a.exe|b.exe" on its input: on = which of those are running (the play clock counts them)
// "up name,name" on its input: it answers {"up":1} when one of them is open.
// It quits by itself when Silver Bullet closes (its input closes).
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;

class SbWatch {
  [DllImport("shell32.dll")] static extern int SHQueryUserNotificationState(out int state);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [StructLayout(LayoutKind.Sequential)] struct LII { public uint cbSize; public uint dwTime; }
  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LII p);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, uint flags, StringBuilder name, ref uint size);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int max);
  static volatile string watchName = "";
  static volatile string playNames = "";
  static readonly Regex Emu = new Regex(@"^(pcsx2[^\\/]*|rpcs3|ryujinx|lichii|eden|citron|sudachi|suyu|torzu|yuzu|dolphin(-emu|qt2)?|cemu|duckstation[^\\/]*|ppsspp[^\\/]*|melonds|desmume[^\\/]*|retroarch|xemu|xenia[^\\/]*|vita3k|citra(-qt)?|lime3ds|azahar|shadps4[^\\/]*|snes9x[^\\/]*|mgba|project64|flycast|redream|mednafen|emuhawk|mesen|simple64[^\\/]*|ares|cxbx[^\\/]*|epsxe|visualboyadvance[^\\/]*)\.exe$", RegexOptions.IgnoreCase);
  static string Esc(string s) { // plain letters only, so no code page can spoil an Arabic folder name
    var b = new StringBuilder();
    foreach (char c in s) { if (c == '"' || c == '\\') b.Append('\\').Append(c); else if (c < 32 || c > 126) b.Append("\\u").Append(((int)c).ToString("x4")); else b.Append(c); }
    return b.ToString();
  }
  static string PathOf(uint pid) { // works for games started as administrator and for Store games too
    IntPtr h = OpenProcess(0x1000, false, pid); if (h == IntPtr.Zero) return "";
    try { var s = new StringBuilder(1024); uint n = 1024; return QueryFullProcessImageName(h, 0, s, ref n) ? s.ToString() : ""; } finally { CloseHandle(h); }
  }
  static void Main() {
    var t = new Thread(() => {
      try {
        string l;
        while ((l = Console.In.ReadLine()) != null) {
          l = l.Trim();
          if (l.StartsWith("watch", StringComparison.OrdinalIgnoreCase)) {
            string n = l.Substring(5).Trim();
            if (n.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) n = n.Substring(0, n.Length - 4);
            watchName = n;
          }
          else if (l.StartsWith("play", StringComparison.OrdinalIgnoreCase)) playNames = l.Substring(4).Trim();
          else if (l.StartsWith("up ", StringComparison.OrdinalIgnoreCase)) { // "up spotify,brave": is one of them open? Looked at only when asked
            int up = 0;
            foreach (string n in l.Substring(3).Split(',')) {
              if (n.Trim().Length == 0) continue;
              try { var ps = Process.GetProcessesByName(n.Trim()); if (ps.Length > 0) up = 1; foreach (var x in ps) x.Dispose(); } catch { up = 1; }
            }
            Console.Out.WriteLine("{\"up\":" + up + "}"); Console.Out.Flush();
          }
        }
      } catch { }
      Environment.Exit(0);
    });
    t.IsBackground = true; t.Start();
    string last = "", title = "", bareTitle = "", full = ""; uint fullOf = 0;
    int same = 0;
    while (true) {
      int st = 0; try { SHQueryUserNotificationState(out st); } catch { }
      string fg = ""; uint pid = 0; IntPtr win = IntPtr.Zero;
      try { win = GetForegroundWindow(); GetWindowThreadProcessId(win, out pid); using (var p = Process.GetProcessById((int)pid)) fg = p.ProcessName + ".exe"; } catch { }
      if (pid != fullOf) { fullOf = pid; full = ""; try { full = PathOf(pid); } catch { } }
      if (fg.Length > 0 && Emu.IsMatch(fg)) { // the frame counter in the name changes all the time: only a real change counts
        var tb = new StringBuilder(400); try { GetWindowText(win, tb, 400); } catch { }
        string b = Regex.Replace(tb.ToString(), @"[\d.,%]+", ""); if (b != bareTitle) { bareTitle = b; title = tb.ToString(); }
      } else { title = bareTitle = ""; }
      string on = "";
      foreach (string n in playNames.Split('|')) {
        if (n.Length == 0) continue; bool up;
        string pn = n.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) ? n.Substring(0, n.Length - 4) : n;
        try { var ps = Process.GetProcessesByName(pn); up = ps.Length > 0; foreach (var x in ps) x.Dispose(); } catch { up = true; }
        if (up) on += (on.Length > 0 ? "|" : "") + n;
      }
      var li = new LII(); li.cbSize = 8; long idle = 0;
      try { if (GetLastInputInfo(ref li)) idle = ((long)(uint)Environment.TickCount - li.dwTime) / 60000; } catch { }
      int alive = -1;
      string w = watchName;
      if (w.Length > 0) {
        try { var ps = Process.GetProcessesByName(w); alive = ps.Length > 0 ? 1 : 0; foreach (var x in ps) x.Dispose(); } catch { alive = 1; }
      }
      string line = "{\"fs\":" + st + ",\"fg\":\"" + fg.Replace("\\", "").Replace("\"", "") + "\",\"idle\":" + (idle < 0 ? 0 : idle) + ",\"alive\":" + alive + ",\"pid\":" + pid + ",\"exe\":\"" + Esc(full) + "\",\"t\":\"" + Esc(title) + "\",\"on\":\"" + Esc(on) + "\"}";
      // only what changed (and a heartbeat every ~30 s), so it costs nothing
      if (line != last || ++same >= 15) { Console.Out.WriteLine(line); Console.Out.Flush(); last = line; same = 0; }
      Thread.Sleep(2000);
    }
  }
}
