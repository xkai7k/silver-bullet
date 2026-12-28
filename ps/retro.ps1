# Silver Bullet: games you downloaded with Retro Project (a game library built on Playnite).
# Its PC games sit in numbered folders ("PC Game\02477"). Their covers in "Playnite\retrolibrary" use OTHER numbers,
# so no cover is taken from there: the app finds the real one by the game's name (Steam store, then Wikipedia)
# For each folder: the game's own .exe and its real name (from the exe, else its _Data folder).
# Only reads; nothing is changed. Prints a JSON list for Silver Bullet's import.
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding($false)
$roots = @([IO.DriveInfo]::GetDrives() | Where-Object { $_.IsReady } | ForEach-Object { $_.Name + 'Retro Project' } | Where-Object { Test-Path -LiteralPath $_ })
if ($env:SB_RETRO) { $roots = @($env:SB_RETRO) }
# an exe that only opens the game is not the game's name ("AmericasLauncher", "Game", "Play")
$poor = 'launcher|^(game|play|start|run|app|application|main|client|bootstrap\w*|electron|nw|unity|unreal ?engine|windows)$|^[\d\s._-]+$'
function ExeName($f) {
  $vi = [Diagnostics.FileVersionInfo]::GetVersionInfo($f.FullName)
  foreach ($n in @($vi.ProductName, $vi.FileDescription)) { if ($n -and $n.Trim().Length -gt 2 -and $n -notmatch '^(Unity|UnrealEngine|Unreal Engine|BootstrapPackagedGame|Launcher|Game|Application|Windows)\b') { return $n.Trim() } }
  return ''
}
function Nice($n) {
  if ($n -notmatch '\s') { $n = ($n -creplace '([a-z0-9])([A-Z])', '$1 $2') -creplace '([A-Z])([A-Z][a-z])', '$1 $2' }
  return ($n -replace '_', ' ').Trim()
}
# the name the game's own files give it: its Xbox / Microsoft Store page, or GOG's
function OwnName($all) {
  foreach ($f in $all) {
    if ($f.Name -eq 'MicrosoftGame.Config') {
      $x = $null; try { $x = [xml][IO.File]::ReadAllText($f.FullName) } catch {}
      $n = [string]$x.Game.ShellVisuals.DefaultDisplayName
      if ($n.Trim() -and $n -notmatch '^ms-resource') { return $n.Trim() }
    }
    if ($f.Name -match '^goggame-\d+\.info$') {
      $j = $null; try { $j = [IO.File]::ReadAllText($f.FullName) | ConvertFrom-Json } catch {}
      if ($j.name -and (-not $j.rootGameId -or $j.rootGameId -eq $j.gameId)) { return ([string]$j.name).Trim() }
    }
  }
  return ''
}
$out = New-Object System.Collections.ArrayList
$skip = 'arabi[csz]|unins|crash|redist|setup|vc_?redist|dxsetup|dotnet|directx|helper|reporter|launcherpatcher|easyanticheat|eac_|battleye|be_service|ue4prereq|prereq|cefsharp|ffmpeg|7z|quicksfv|update|patch|config|settings|benchmark|server'
$sure = '^(arabi[csz]\w*|unins|unitycrash|crash_?(report|handler|pad|sender)|ue4?_?prereq|ueprereq|vc_?redist|dxsetup|dxwebsetup|dotnet|setup|easyanticheat|eac_|battleye|be_?service|7z|quicksfv|ffmpeg)'
foreach ($root in $roots) {
  $pc = Join-Path $root 'PC Game'
  foreach ($g in Get-ChildItem -LiteralPath $pc -Directory -Force) {
    # Retro Project renames each launch file to .rpsaexe (it makes the .exe when it starts a game): both count
    $all = @(Get-ChildItem -LiteralPath $g.FullName -Recurse -File -Force)
    # still being unpacked (its newest file is open for writing): next round, when every file is there
    $new = $all | Sort-Object CreationTimeUtc -Descending | Select-Object -First 1
    if ($new -and ([datetime]::UtcNow - $new.CreationTimeUtc).TotalHours -lt 6) {
      try { ([IO.File]::Open($new.FullName, 'Open', 'Read', 'Read')).Close() } catch { [void]$out.Add([ordered]@{ skip = $g.FullName; why = 'still being written' }); continue }
    }
    $exes = @($all | Where-Object { $_.Extension -in '.exe', '.rpsaexe' } | Where-Object { -not ($_.Extension -eq '.rpsaexe' -and (Test-Path -LiteralPath ([IO.Path]::ChangeExtension($_.FullName, '.exe')))) } | Where-Object { $_.FullName -notmatch '\\(_CommonRedist|Redist|Support|DirectX|Engine\\Binaries\\ThirdParty)\\' })
    $good = @($exes | Where-Object { $_.Name -notmatch $skip })
    # a game whose own name has one of those words ("CrashBandicoot.exe", "ServerSim.exe"): only the sure helpers are left out
    if (-not $good.Count) { $good = @($exes | Where-Object { $_.Name -notmatch $sure }) }
    $exes = $good
    # no .exe at all: a start file (.bat, .cmd, a shortcut) next to the game
    if (-not $exes.Count) { $exes = @($all | Where-Object { $_.Extension -in '.bat', '.cmd', '.lnk' -and $_.Name -notmatch $sure -and ($_.FullName.Substring($g.FullName.Length) -split '\\').Count -le 3 }) }
    if (-not $exes.Count) { [void]$out.Add([ordered]@{ skip = $g.FullName; why = 'no file that starts it' }); continue }
    # the real game: next to a "<name>_Data" folder (Unity), or the "-Shipping" one (Unreal), else the biggest
    $pick = $exes | Where-Object { Test-Path -LiteralPath (Join-Path $_.DirectoryName ($_.BaseName + '_Data')) } | Select-Object -First 1
    if (-not $pick) { $pick = $exes | Where-Object { $_.Name -match 'Shipping' } | Sort-Object Length -Descending | Select-Object -First 1 }
    if (-not $pick) {
      # Unreal games keep a small starter exe at the top that opens the -Shipping one: prefer the one closest to the top
      $pick = $exes | Sort-Object @{ Expression = { ($_.FullName.Substring($g.FullName.Length) -split '\\').Count } }, @{ Expression = { -$_.Length } } | Select-Object -First 1
    }
    $name = ExeName $pick
    if (-not $name) { $data = Get-ChildItem -LiteralPath $g.FullName -Directory -Force | Where-Object { $_.Name -match '_Data$' } | Select-Object -First 1; if ($data) { $name = $data.Name -replace '_Data$', '' } }
    if (-not $name) { $name = $pick.BaseName -replace '-Win64-Shipping$|-Shipping$|_x64$|64$', '' }
    $name = Nice $name
    $was = $name; $sid = ''
    $own = OwnName $all
    if ($own) { $name = $own }
    elseif ($name -match $poor) {
      # only a launcher's name: the biggest other exe that says what it is, and Steam's number for the app to look up
      foreach ($e in @($exes | Where-Object { $_.FullName -ne $pick.FullName } | Sort-Object Length -Descending | Select-Object -First 8)) { $n = ExeName $e; if ($n) { $n = Nice $n; if ($n -notmatch $poor) { $name = $n; break } } }
      $id = $all | Where-Object { $_.Name -eq 'steam_appid.txt' } | Select-Object -First 1
      if ($id) { $t = ([IO.File]::ReadAllText($id.FullName)).Trim(); if ($t -match '^\d{3,8}$' -and $t -ne '480') { $sid = $t } }
    }
    [void]$out.Add([ordered]@{ name = $name; target = $pick.FullName; image = ''; source = 'Retro Project'; was = $was; sid = $sid; at = [long](($g.CreationTimeUtc - [datetime]'1970-01-01').TotalMilliseconds) })
  }
}
ConvertTo-Json -InputObject @($out) -Depth 3 -Compress
