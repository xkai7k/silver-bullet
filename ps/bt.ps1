# Bluetooth devices through Windows' own API: list the paired ones (connected or not), look for new ones nearby,
# pair and remove. Prints JSON. Usage: bt.ps1 list | scan [-secs 10] | pair -id <id> | unpair -id <id>
param([string]$act = 'list', [string]$id = '', [int]$secs = 10)
$ErrorActionPreference = 'Stop'
function Out-Json($o) { [Console]::OutputEncoding = [Text.Encoding]::UTF8; $o | ConvertTo-Json -Compress -Depth 4 }
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Devices.Enumeration.DeviceInformation, Windows.Devices.Enumeration, ContentType = WindowsRuntime]
  $null = [Windows.Devices.Enumeration.DeviceInformationCollection, Windows.Devices.Enumeration, ContentType = WindowsRuntime]
  $null = [Windows.Devices.Enumeration.DevicePairingResult, Windows.Devices.Enumeration, ContentType = WindowsRuntime]
  $null = [Windows.Devices.Enumeration.DeviceUnpairingResult, Windows.Devices.Enumeration, ContentType = WindowsRuntime]
  $null = [Windows.Devices.Enumeration.DeviceInformationPairing, Windows.Devices.Enumeration, ContentType = WindowsRuntime]
  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
  function Await($op, [Type]$t, [int]$ms = 20000) {
    $task = $asTask.MakeGenericMethod($t).Invoke($null, @($op))
    if (-not $task.Wait($ms)) { return $null }
    $task.Result
  }
  $null = [Windows.Devices.Bluetooth.BluetoothDevice, Windows.Devices.Bluetooth, ContentType = WindowsRuntime]
  $null = [Windows.Devices.Bluetooth.BluetoothLEDevice, Windows.Devices.Bluetooth, ContentType = WindowsRuntime]
  $DI = [Windows.Devices.Enumeration.DeviceInformation]
  $sw = [Diagnostics.Stopwatch]::StartNew(); $notes = New-Object System.Collections.ArrayList
  function Find([bool]$le, [bool]$paired, [int]$ms) {
    $sel = if ($le) { [Windows.Devices.Bluetooth.BluetoothLEDevice]::GetDeviceSelectorFromPairingState($paired) } else { [Windows.Devices.Bluetooth.BluetoothDevice]::GetDeviceSelectorFromPairingState($paired) }
    $t0 = $sw.ElapsedMilliseconds
    $r = Await ($DI::FindAllAsync($sel)) ([Windows.Devices.Enumeration.DeviceInformationCollection]) $ms
    [void]$notes.Add("$(if ($le) {'le'} else {'classic'}) $(if ($paired) {'paired'} else {'new'}): $(if ($null -ne $r) { @($r).Count } else { 0 }) in $($sw.ElapsedMilliseconds - $t0)ms")
    if ($null -ne $r) { @($r) } else { @() }
  }
  function Connected($d, [bool]$le) {
    try {
      if ($le) { $b = Await ([Windows.Devices.Bluetooth.BluetoothLEDevice]::FromIdAsync($d.Id)) ([Windows.Devices.Bluetooth.BluetoothLEDevice]) 3000 }
      else { $b = Await ([Windows.Devices.Bluetooth.BluetoothDevice]::FromIdAsync($d.Id)) ([Windows.Devices.Bluetooth.BluetoothDevice]) 3000 }
      if (-not $b) { return $false }
      $c = "$($b.ConnectionStatus)" -eq 'Connected'; $b.Dispose(); $c
    } catch { $false }
  }
  function Row($d, [bool]$le, [bool]$conn) {
    [pscustomobject]@{ id = $d.Id; name = $d.Name; type = $(if ($le) { 'le' } else { 'classic' }); connected = $conn; paired = [bool]$d.Pairing.IsPaired; canPair = [bool]$d.Pairing.CanPair }
  }
  function Get-Dev([string]$id) { Await ($DI::CreateFromIdAsync($id)) ([Windows.Devices.Enumeration.DeviceInformation]) 10000 }
  switch ($act) {
    'list' {
      $seen = @{}; $rows = @()
      foreach ($le in @($false, $true)) {
        foreach ($d in (Find $le $true 12000)) {
          if (-not $d.Name) { continue }
          $k = $d.Name.ToLower(); $c = Connected $d $le
          if ($seen.ContainsKey($k)) { if ($c) { $seen[$k].connected = $true }; continue } # a headset paired twice (classic + LE): one row
          $r = Row $d $le $c; $seen[$k] = $r; $rows += $r
        }
      }
      Out-Json @{ ok = $true; devices = @($rows); t = "$($notes -join '; ')" }
    }
    'scan' {
      # nearby devices in pairing mode (Windows listens for a few seconds); nameless LE beacons are left out
      $rows = @()
      foreach ($d in (Find $false $false ($secs * 2000))) { if ($d.Name) { $rows += Row $d $false $false } }
      foreach ($d in (Find $true $false ([Math]::Min(15, $secs) * 1000))) { if ($d.Name -and $d.Pairing.CanPair) { $rows += Row $d $true $false } }
      Out-Json @{ ok = $true; devices = @($rows | Sort-Object name -Unique); t = "$($notes -join '; ')" }
    }
    'pair' {
      $d = Get-Dev $id
      if (-not $d) { Out-Json @{ ok = $false; status = 'NotFound' }; break }
      if ($d.Pairing.IsPaired) { Out-Json @{ ok = $true; status = 'AlreadyPaired' }; break }
      $r = Await ($d.Pairing.PairAsync()) ([Windows.Devices.Enumeration.DevicePairingResult]) 60000
      $st = if ($r) { "$($r.Status)" } else { 'Timeout' }
      Out-Json @{ ok = ($st -eq 'Paired' -or $st -eq 'AlreadyPaired'); status = $st }
    }
    'unpair' {
      $d = Get-Dev $id
      if (-not $d) { Out-Json @{ ok = $false; status = 'NotFound' }; break }
      $r = Await ($d.Pairing.UnpairAsync()) ([Windows.Devices.Enumeration.DeviceUnpairingResult]) 20000
      $st = if ($r) { "$($r.Status)" } else { 'Timeout' }
      Out-Json @{ ok = ($st -eq 'Unpaired' -or $st -eq 'AlreadyUnpaired'); status = $st }
    }
    default { Out-Json @{ ok = $false; status = 'BadAction' } }
  }
} catch {
  Out-Json @{ ok = $false; status = 'Error'; error = "$($_.Exception.Message)" }
}
