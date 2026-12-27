# Reads what Spotify (or any player) is playing from Windows' media controls.
# Commands on stdin, one JSON answer per line on stdout:  get [thumb] | spot | seek <seconds> | play | key next/prev/playpause | use <program name>
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Await($op, [Type]$t) { $task = $asTask.MakeGenericMethod($t).Invoke($null, @($op)); $task.Wait(-1) | Out-Null; $task.Result }
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.Streams.IRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.Streams.IContentTypeProvider, Windows.Storage.Streams, ContentType = WindowsRuntime] | Out-Null
$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])

$want = 'Spotify'
function Session {
  $all = $mgr.GetSessions()
  if ($script:want -ne 'Spotify') {
    # another program: by its name ("Apple Music" = AppleMusic...); if Windows calls it something else, whatever is playing now, but never a browser or this app
    foreach ($w in $script:want.Split('|')) {
      $k = ($w -replace '[^A-Za-z0-9]', '').ToLower(); if (-not $k) { continue }
      $m = $all | Where-Object { (($_.SourceAppUserModelId -replace '[^A-Za-z0-9]', '').ToLower()).Contains($k) } | Select-Object -First 1
      if ($m) { return $m }
    }
    $c = $mgr.GetCurrentSession()
    if ($c -and $c.SourceAppUserModelId -notmatch 'spotify|chrome|brave|msedge|firefox|opera|electron|silver') { return $c }
    return $null
  }
  $sp = $all | Where-Object { $_.SourceAppUserModelId -like '*Spotify*' } | Select-Object -First 1
  if ($sp) { return $sp }
  # Spotify's web player playing in Brave (the app can run it there in the background instead of the Spotify app)
  $br = $all | Where-Object { $_.SourceAppUserModelId -like '*brave*' } | Select-Object -First 1
  if ($br) { return $br }
  return $null
}
function Out($o) { [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress -Depth 3)); [Console]::Out.Flush() }

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  # every request starts with an id, and the answer carries it back (answers can't get mixed up)
  $id = ''; if ($line -match '^(\d+) (.*)$') { $id = $Matches[1]; $line = $Matches[2] }
  if ($line -like 'use *') { $script:want = $line.Substring(4).Trim(); continue }
  try {
    $s = if ($line -eq 'spot') { $mgr.GetSessions() | Where-Object { $_.SourceAppUserModelId -like '*Spotify*' } | Select-Object -First 1 } else { Session } # spot = the Spotify program itself, whatever you listen with here
    if (-not $s) { Out @{ id = $id; ok = $true; none = $true }; continue }
    $parts = $line.Split(' ')
    if ($parts[0] -eq 'key') {
      if ($parts[1] -eq 'next') { $r = Await ($s.TrySkipNextAsync()) ([bool]) }
      elseif ($parts[1] -eq 'prev') { $r = Await ($s.TrySkipPreviousAsync()) ([bool]) }
      else { $r = Await ($s.TryTogglePlayPauseAsync()) ([bool]) }
      Out @{ id = $id; ok = $r }; continue
    }
    if ($parts[0] -eq 'play') { $r = Await ($s.TryPlayAsync()) ([bool]); Out @{ id = $id; ok = $r }; continue }
    if ($parts[0] -eq 'seek') {
      $ticks = [long]([double]$parts[1] * 10000000)
      $r = Await ($s.TryChangePlaybackPositionAsync($ticks)) ([bool])
      Out @{ id = $id; ok = $r }; continue
    }
    $p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
    $tl = $s.GetTimelineProperties()
    $pb = $s.GetPlaybackInfo()
    $o = @{
      id = $id; ok = $true; title = $p.Title; artist = $p.Artist; album = $p.AlbumTitle
      pos = $tl.Position.TotalSeconds; dur = $tl.EndTime.TotalSeconds
      updated = $tl.LastUpdatedTime.ToUnixTimeMilliseconds()
      playing = ($pb.PlaybackStatus.ToString() -eq 'Playing')
    }
    if ($parts.Count -gt 1 -and $parts[1] -eq 'thumb') {
      if (-not $p.Thumbnail) { $o.thumbError = 'no thumbnail' }
      else {
        try {
          $st = Await ($p.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
          # the stream comes back as a bare COM object in Windows PowerShell: reach its members through the interface type
          $ras = [Windows.Storage.Streams.IRandomAccessStream]
          $size = [uint32]$ras.GetProperty('Size').GetValue($st)
          $inp = $ras.GetMethod('GetInputStreamAt').Invoke($st, @([uint64]0))
          $reader = [Windows.Storage.Streams.DataReader]::new($inp)
          [void](Await ($reader.LoadAsync($size)) ([uint32]))
          $bytes = New-Object byte[] $size
          $reader.ReadBytes($bytes)
          $type = 'image/jpeg'
          try { $ct = [Windows.Storage.Streams.IContentTypeProvider].GetProperty('ContentType').GetValue($st); if ($ct) { $type = $ct } } catch {}
          $o.thumb = 'data:' + $type + ';base64,' + [Convert]::ToBase64String($bytes)
          $reader.Dispose(); try { [System.IDisposable].GetMethod('Dispose').Invoke($st, @()) } catch {}
        } catch { $o.thumbError = $_.Exception.Message }
      }
    }
    Out $o
  } catch { Out @{ id = $id; ok = $false; error = $_.Exception.Message } }
}
