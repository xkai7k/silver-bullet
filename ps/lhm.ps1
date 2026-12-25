# Processor temperature: sets up LibreHardwareMonitor (open source, from its own GitHub releases) once.
# - kept in Silver Bullet's data folder, started hidden in the tray with Windows (a scheduled task, "highest" so it can read the chip)
# - its small web page answers only on this PC (127.0.0.1:8085); Silver Bullet reads the temperatures from there
# Windows asks once for permission. Last line: OK / CANCELLED / NO_DOWNLOAD / FAILED <why>
param([string]$Dir = "$env:APPDATA\preview\lhm")
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$ProgressPreference = 'SilentlyContinue'
try {
  New-Item -ItemType Directory -Force -Path $Dir | Out-Null
  $exe = Get-ChildItem -Path $Dir -Recurse -Filter 'LibreHardwareMonitor.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $exe) {
    try {
      $rel = Invoke-RestMethod -UseBasicParsing -Uri 'https://api.github.com/repos/LibreHardwareMonitor/LibreHardwareMonitor/releases/latest' -Headers @{ 'User-Agent' = 'SilverBullet' } -TimeoutSec 30
      # names so far: LibreHardwareMonitor-net472.zip (older), LibreHardwareMonitor.zip and LibreHardwareMonitor.NET.10.zip (0.9.5 and up).
      # The plain one runs on what Windows already has; the ".NET.10" one needs a download of its own, so it's the last choice.
      $zips = @($rel.assets | Where-Object { $_.name -match '^LibreHardwareMonitor[.\-\w]*\.zip$' -and $_.name -notmatch 'MonitorLib|Avalonia|linux|macos|arm64|source' })
      $pick = $zips | Where-Object { $_.name -match 'net4\d\d' } | Select-Object -First 1
      if (-not $pick) { $pick = $zips | Where-Object { $_.name -notmatch 'net\.?([5-9]|1\d)' } | Select-Object -First 1 }
      if (-not $pick) { $pick = $zips | Select-Object -First 1 }
      if (-not $pick) { 'NO_DOWNLOAD no zip in ' + $rel.tag_name; exit }
      "release $($rel.tag_name) $($pick.name)"
      $zip = Join-Path $env:TEMP ('sb-lhm-' + [guid]::NewGuid().ToString('N') + '.zip')
      Invoke-WebRequest -UseBasicParsing -Uri $pick.browser_download_url -OutFile $zip -TimeoutSec 180
      Expand-Archive -Path $zip -DestinationPath $Dir -Force
      Remove-Item $zip -Force -ErrorAction SilentlyContinue
    } catch { 'NO_DOWNLOAD ' + $_.Exception.Message; exit }
    $exe = Get-ChildItem -Path $Dir -Recurse -Filter 'LibreHardwareMonitor.exe' | Select-Object -First 1
    if (-not $exe) { 'NO_DOWNLOAD exe missing after unzip'; exit }
    Get-ChildItem -Path $Dir -Recurse | Unblock-File -ErrorAction SilentlyContinue
  }
  # its settings: hidden in the tray, web page on for this PC only
  $cfg = [IO.Path]::ChangeExtension($exe.FullName, '.config')
  $want = [ordered]@{ startMinMenuItem = 'true'; minTrayMenuItem = 'true'; minCloseMenuItem = 'true'; runWebServerMenuItem = 'true'; listenerIp = '127.0.0.1'; listenerPort = '8085'; authenticationEnabled = 'false' }
  $x = New-Object Xml.XmlDocument
  if (Test-Path $cfg) { try { $x.Load($cfg) } catch { $x = New-Object Xml.XmlDocument } }
  if (-not $x.DocumentElement) { $x.LoadXml('<?xml version="1.0" encoding="utf-8"?><configuration><appSettings /></configuration>') }
  $as = $x.SelectSingleNode('/configuration/appSettings')
  if (-not $as) { $as = $x.CreateElement('appSettings'); $x.DocumentElement.AppendChild($as) | Out-Null }
  foreach ($k in $want.Keys) {
    $n = $as.SelectSingleNode("add[@key='$k']")
    if (-not $n) { $n = $x.CreateElement('add'); $n.SetAttribute('key', $k); $as.AppendChild($n) | Out-Null }
    $n.SetAttribute('value', $want[$k])
  }
  $x.Save($cfg)
  "config $cfg"
  # starts with Windows (and now), allowed to read the chip: Windows asks once
  $task = 'Silver Bullet Temps'
  $p = $exe.FullName.Replace("'", "''")
  $cmd = "`$a = New-ScheduledTaskAction -Execute '$p'; `$t = New-ScheduledTaskTrigger -AtLogOn -User '$env:USERDOMAIN\$env:USERNAME'; " +
         "`$s = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -Priority 7; " +
         "`$u = New-ScheduledTaskPrincipal -UserId '$env:USERDOMAIN\$env:USERNAME' -LogonType Interactive -RunLevel Highest; " +
         "Register-ScheduledTask -TaskName '$task' -Action `$a -Trigger `$t -Settings `$s -Principal `$u -Force | Out-Null; Start-ScheduledTask -TaskName '$task'"
  try {
    $pr = Start-Process powershell -Verb RunAs -WindowStyle Hidden -Wait -PassThru -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', $cmd)
  } catch { 'CANCELLED ' + $_.Exception.Message; exit }
  if ($pr.ExitCode -ne 0) { 'FAILED task exit ' + $pr.ExitCode; exit }
  'OK ' + $exe.FullName
} catch { 'FAILED ' + $_.Exception.Message }
