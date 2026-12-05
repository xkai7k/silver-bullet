# Commits everything in the GitHub copy and pushes it, so the phone's "from anywhere" page updates.
# Run through the app: drop a snap-request.txt that says "ps:gitpush". Output is written to the app log.
$ErrorActionPreference = 'Continue'
$repo = 'C:\Users\xkill\OneDrive\Desktop\preview\_GitHub (Silver Bullet)'
if (-not (Test-Path $repo)) { Write-Output "NO_REPO: $repo"; exit }

# find git: PATH first, then the copy GitHub Desktop bundles
$git = (Get-Command git -ErrorAction SilentlyContinue).Source
if (-not $git) {
  $c = Get-ChildItem 'C:\ProgramData\xkill\GitHubDesktop\app-*\resources\app\git\cmd\git.exe' -ErrorAction SilentlyContinue | Sort-Object FullName | Select-Object -Last 1
  if ($c) { $git = $c.FullName }
}
if (-not $git) {
  $c = Get-ChildItem "$env:LOCALAPPDATA\GitHubDesktop\app-*\resources\app\git\cmd\git.exe" -ErrorAction SilentlyContinue | Sort-Object FullName | Select-Object -Last 1
  if ($c) { $git = $c.FullName }
}
if (-not $git) { Write-Output 'NO_GIT'; exit }
Write-Output ("GIT: " + $git)

# use GitHub Desktop's credential helper so the push is authenticated without a prompt
$env:GIT_TERMINAL_PROMPT = '0'
& $git -C $repo add -A 2>&1 | Out-String | Write-Output
$st = (& $git -C $repo status --porcelain 2>&1 | Out-String)
if (-not $st.Trim()) { Write-Output 'NOTHING_TO_COMMIT'; & $git -C $repo push 2>&1 | Out-String | Write-Output; exit }
& $git -C $repo -c user.name='xkai7k' -c user.email='xkai7k@users.noreply.github.com' commit -m 'Phone: remove music; watch: autoplay next, no resume jump, remember server; accurate playtime; honest battery' 2>&1 | Out-String | Write-Output
& $git -C $repo push 2>&1 | Out-String | Write-Output
Write-Output ('HEAD: ' + (& $git -C $repo log --oneline -1 2>&1 | Out-String).Trim())
