# Your real browser inside the app's window (the program itself, with your sign-ins and add-ons; nothing about it is changed but where it sits).
# Commands on stdin, one JSON answer per line: list | mark | take <process names> <ms> | show <owner> <x> <y> <w> <h> | hide | state | free | close
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type @'
using System; using System.Text; using System.Diagnostics; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class Bw {
  [DllImport("user32.dll")] public static extern IntPtr SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", EntryPoint="GetWindowLongPtrW")] public static extern IntPtr GetLong(IntPtr h, int i);
  [DllImport("user32.dll", EntryPoint="SetWindowLongPtrW")] public static extern IntPtr SetLong(IntPtr h, int i, IntPtr v);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint f);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
  delegate bool E(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(E f, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowTextLength(IntPtr h);
  [StructLayout(LayoutKind.Sequential)] struct R { public int l, t, r, b; }
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
  static HashSet<IntPtr> old = new HashSet<IntPtr>();
  public static void Mark() { old.Clear(); EnumWindows((h, l) => { old.Add(h); return true; }, IntPtr.Zero); }
  // the window that wasn't there before, of that browser
  public static IntPtr Take(string names) {
    var ids = new HashSet<uint>(); foreach (var n in names.Split(',')) foreach (var p in Process.GetProcessesByName(n)) ids.Add((uint)p.Id);
    IntPtr got = IntPtr.Zero; EnumWindows((h, l) => {
      if (old.Contains(h) || !IsWindowVisible(h) || GetWindowTextLength(h) == 0 || GetWindow(h, 4) != IntPtr.Zero) return true;
      uint p; GetWindowThreadProcessId(h, out p); if (!ids.Contains(p)) return true;
      var s = new StringBuilder(64); GetClassName(h, s, 64); var c = s.ToString(); if (!c.StartsWith("Chrome_WidgetWin") && c != "MozillaWindowClass") return true;
      R r; GetWindowRect(h, out r); if (!IsIconic(h) && (r.r - r.l < 300 || r.b - r.t < 200)) return true;
      got = h; return false; }, IntPtr.Zero); return got;
  }
}
'@
[void][Bw]::SetProcessDpiAwarenessContext([IntPtr](-4))
$h = [IntPtr]::Zero; $st0 = [long]0; $ex0 = [long]0; $in = $false
function Out($o) { [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress -Depth 4)); [Console]::Out.Flush() }
function Here { return ($script:h -ne [IntPtr]::Zero -and [Bw]::IsWindow($script:h)) }
function Free([int]$how) { # its own window again, as it came. how: 5 = shown, 6 = minimised
  if ((Here) -and $script:in) {
    [void][Bw]::SetLong($script:h, -8, [IntPtr]::Zero); [void][Bw]::SetLong($script:h, -16, [IntPtr]$script:st0); [void][Bw]::SetLong($script:h, -20, [IntPtr]$script:ex0)
    [void][Bw]::SetWindowPos($script:h, [IntPtr]::Zero, 140, 90, 1280, 800, 0x0024); [void][Bw]::ShowWindow($script:h, $how); if ($how -eq 5) { [void][Bw]::SetForegroundWindow($script:h) }
  }
  $script:in = $false; $script:h = [IntPtr]::Zero
}
function Browsers {
  $seen = @{}; $l = @()
  foreach ($root in 'HKCU:\SOFTWARE\Clients\StartMenuInternet', 'HKLM:\SOFTWARE\Clients\StartMenuInternet', 'HKLM:\SOFTWARE\WOW6432Node\Clients\StartMenuInternet') {
    foreach ($k in @(Get-ChildItem $root -ErrorAction SilentlyContinue)) {
      $c = (Get-ItemProperty ($k.PSPath + '\shell\open\command') -ErrorAction SilentlyContinue).'(default)'; if (-not $c) { continue }
      $exe = if ($c -match '^"([^"]+)"') { $Matches[1] } elseif ($c -match '^(.+?\.exe)') { $Matches[1] } else { '' }
      if (-not $exe -or $exe -match 'iexplore\.exe$' -or -not (Test-Path -LiteralPath $exe) -or $seen[$exe.ToLower()]) { continue }
      $seen[$exe.ToLower()] = 1; $n = $k.GetValue(''); if (-not $n) { $n = $k.PSChildName }; $l += @{ name = [string]$n; exe = $exe }
    }
  }
  return ,$l
}
while ($true) {
  $line = [Console]::In.ReadLine(); if ($null -eq $line) { Free 6; break }
  try {
    $a = $line.Split(' ')
    switch ($a[0]) {
      'list' { $d = ''; try { $d = (Get-ItemProperty 'HKCU:\SOFTWARE\Microsoft\Windows\Shell\Associations\UrlAssociations\https\UserChoice').ProgId } catch {}; $l = Browsers; Out @{ ok = $true; list = @($l); def = [string]$d } }
      'mark' { [Bw]::Mark(); Out @{ ok = $true } }
      'take' {
        $end = [DateTime]::Now.AddMilliseconds([int]$a[2]); $w = [IntPtr]::Zero
        while ([DateTime]::Now -lt $end) { $w = [Bw]::Take($a[1]); if ($w -ne [IntPtr]::Zero) { break }; Start-Sleep -Milliseconds 120 }
        if ($w -ne [IntPtr]::Zero) { Free 6; $h = $w; Start-Sleep -Milliseconds 250 }; Out @{ ok = ($w -ne [IntPtr]::Zero) }
      }
      'show' {
        if (-not (Here)) { Out @{ ok = $false; gone = $true }; break }
        if ([Bw]::IsIconic($h) -or [Bw]::IsZoomed($h)) { [void][Bw]::ShowWindow($h, 9) }
        if (-not $in) {
          $st0 = [Bw]::GetLong($h, -16).ToInt64(); $ex0 = [Bw]::GetLong($h, -20).ToInt64()
          [void][Bw]::SetLong($h, -16, [IntPtr]($st0 -band (-bnot 0x00CF0000))); [void][Bw]::SetLong($h, -20, [IntPtr](($ex0 -band (-bnot 0x00040000)) -bor 0x80)); $in = $true
        }
        [void][Bw]::SetLong($h, -8, [IntPtr][long]$a[1]); [void][Bw]::SetWindowPos($h, [IntPtr]::Zero, [int]$a[2], [int]$a[3], [int]$a[4], [int]$a[5], 0x0060); Out @{ ok = $true }
      }
      'hide' { if ((Here) -and $in) { [void][Bw]::ShowWindow($h, 0) }; Out @{ ok = $true } }
      'state' { $o = Here; Out @{ ok = $o; small = ($o -and [Bw]::IsIconic($h)); big = ($o -and [Bw]::IsZoomed($h)) } }
      'free' { Free 5; Out @{ ok = $true } }
      'close' { if (Here) { $w = $h; Free 6; [void][Bw]::PostMessage($w, 0x10, [IntPtr]::Zero, [IntPtr]::Zero) }; Out @{ ok = $true } }
      default { Out @{ ok = $false } }
    }
  } catch { Out @{ ok = $false; error = $_.Exception.Message } }
}
