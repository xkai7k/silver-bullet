# Silver Bullet: games you downloaded with Retro Project (a game library built on Playnite).
# Its PC games sit in numbered folders ("PC Game\02477"). Their covers in "Playnite\retrolibrary" use OTHER numbers,
# so no cover is taken from there: the app finds the real one by the game's name (Steam store, then Wikipedia)
# For each folder: the game's own .exe and its real name (from the exe, else its _Data folder).
# Only reads; nothing is changed. Prints a JSON list for Silver Bullet's import.
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding($false)
$roots = @('C:\Retro Project', 'D:\Retro Project', 'E:\Retro Project', 'X:\Retro Project') | Where-Object { Test-Path -LiteralPath $_ }
$out = New-Object System.Collections.ArrayList
$skip = 'unins|crash|redist|setup|vc_?redist|dxsetup|dotnet|directx|helper|reporter|launcherpatcher|easyanticheat|eac_|battleye|be_service|ue4prereq|prereq|cefsharp|ffmpeg|7z|quicksfv|update|patch|config|settings|benchmark|server'
$sure = '^(unins|unitycrash|crash_?(report|handler|pad|sender)|ue4?_?prereq|ueprereq|vc_?redist|dxsetup|dxwebsetup|dotnet|setup|easyanticheat|eac_|battleye|be_?service|7z|quicksfv|ffmpeg)'
foreach ($root in $roots) {
  $pc = Join-Path $root 'PC Game'
  foreach ($g in Get-ChildItem -LiteralPath $pc -Directory -Force) {
    # Retro Project renames each launch file to .rpsaexe (it makes the .exe when it starts a game): both count
    $exes = @(Get-ChildItem -LiteralPath $g.FullName -Recurse -File -Force | Where-Object { $_.Extension -in '.exe', '.rpsaexe' } | Where-Object { -not ($_.Extension -eq '.rpsaexe' -and (Test-Path -LiteralPath ([IO.Path]::ChangeExtension($_.FullName, '.exe')))) } | Where-Object { $_.FullName -notmatch '\\(_CommonRedist|Redist|Support|DirectX|Engine\\Binaries\\ThirdParty)\\' })
    $good = @($exes | Where-Object { $_.Name -notmatch $skip })
    # a game whose own name has one of those words ("CrashBandicoot.exe", "ServerSim.exe"): only the sure helpers are left out
    if (-not $good.Count) { $good = @($exes | Where-Object { $_.Name -notmatch $sure }) }
    $exes = $good
    if (-not $exes.Count) { continue }
    # the real game: next to a "<name>_Data" folder (Unity), or the "-Shipping" one (Unreal), else the biggest
    $pick = $exes | Where-Object { Test-Path -LiteralPath (Join-Path $_.DirectoryName ($_.BaseName + '_Data')) } | Select-Object -First 1
    if (-not $pick) { $pick = $exes | Where-Object { $_.Name -match 'Shipping' } | Sort-Object Length -Descending | Select-Object -First 1 }
    if (-not $pick) {
      # Unreal games keep a small starter exe at the top that opens the -Shipping one: prefer the one closest to the top
      $pick = $exes | Sort-Object @{ Expression = { ($_.FullName.Substring($g.FullName.Length) -split '\\').Count } }, @{ Expression = { -$_.Length } } | Select-Object -First 1
    }
    $vi = [Diagnostics.FileVersionInfo]::GetVersionInfo($pick.FullName)
    $name = ''
    foreach ($n in @($vi.ProductName, $vi.FileDescription)) { if ($n -and $n.Trim().Length -gt 2 -and $n -notmatch '^(Unity|UnrealEngine|Unreal Engine|BootstrapPackagedGame|Launcher|Game|Application|Windows)\b') { $name = $n.Trim(); break } }
    if (-not $name) { $data = Get-ChildItem -LiteralPath $g.FullName -Directory -Force | Where-Object { $_.Name -match '_Data$' } | Select-Object -First 1; if ($data) { $name = $data.Name -replace '_Data$', '' } }
    if (-not $name) { $name = $pick.BaseName -replace '-Win64-Shipping$|-Shipping$|_x64$|64$', '' }
    if ($name -notmatch '\s') { $name = ($name -creplace '([a-z0-9])([A-Z])', '$1 $2') -creplace '([A-Z])([A-Z][a-z])', '$1 $2' }
    $name = ($name -replace '_', ' ').Trim()
    $num = $g.Name.TrimStart('0'); if (-not $num) { $num = '0' }
    [void]$out.Add([ordered]@{ name = $name; target = $pick.FullName; image = ''; source = 'Retro Project'; at = [long](($g.CreationTimeUtc - [datetime]'1970-01-01').TotalMilliseconds) })
  }
}
$out | ConvertTo-Json -Depth 3 -Compress
