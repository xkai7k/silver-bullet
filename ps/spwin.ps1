# Spotify's window in Brave (an app window of its own, not a tab): "show" brings it to the front, "hide" tucks it away. Answers with how many there are
param([string]$do = 'show')
Add-Type @'
using System; using System.Text; using System.Diagnostics; using System.Runtime.InteropServices; using System.Collections.Generic;
public static class SbSp {
  delegate bool E(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(E f, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  public static int Go(bool show) {
    var ids = new HashSet<uint>(); foreach (var p in Process.GetProcessesByName("brave")) ids.Add((uint)p.Id);
    int n = 0; EnumWindows((h, l) => {
      uint p; GetWindowThreadProcessId(h, out p); if (!ids.Contains(p) || !IsWindowVisible(h)) return true;
      var s = new StringBuilder(400); GetWindowText(h, s, 400); var t = s.ToString();
      // a tab's window ends with "- Brave"; Spotify's own says "Spotify", or "song \u2022 singer" while it plays
      if (t.EndsWith("Brave") || (t.IndexOf("Spotify", StringComparison.OrdinalIgnoreCase) < 0 && t.IndexOf(" \u2022 ") < 0)) return true;
      n++; ShowWindowAsync(h, show ? 9 : 7); if (show) SetForegroundWindow(h); return true;
    }, IntPtr.Zero); return n;
  }
}
'@
[Console]::Out.WriteLine([SbSp]::Go($do -eq 'show'))
