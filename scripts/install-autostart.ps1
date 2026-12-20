# Cockpit: start the service automatically (hidden) every time you sign in to Windows.
# Keep this file ASCII-only.
param([string]$StartupDir = [Environment]::GetFolderPath('Startup'))
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "Node.js not found. Install the LTS version from https://nodejs.org first, then run this again."
  exit 1
}
$lnk = Join-Path $StartupDir 'MyBookmarks.lnk'   # the old name is kept, so installing again replaces the shortcut of an earlier version
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
$s.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
$s.Arguments = '"' + (Join-Path $dir 'autostart.vbs') + '"'
$s.WorkingDirectory = $dir
$s.Description = 'Cockpit local service (starts hidden at sign-in)'
$s.Save()
Write-Host "Auto-start installed: $lnk"
Write-Host "Starting the service now..."
& (Join-Path $env:WINDIR 'System32\wscript.exe') (Join-Path $dir 'autostart.vbs')
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 1
  try { if ((Invoke-RestMethod 'http://127.0.0.1:8790/api/health' -TimeoutSec 2).ok) { $up = $true; break } } catch {}
}
if ($up) {
  Write-Host ""
  Write-Host "Service is running. Add these to your browser bookmarks:"
  Write-Host "  Home:      http://127.0.0.1:8790/home"
  Write-Host "  Bookmarks: http://127.0.0.1:8790/"
  Write-Host "  Notes:     http://127.0.0.1:8790/notes"
  Write-Host "  Timeline:  http://127.0.0.1:8790/timeline"
} else {
  Write-Host "Service did not start within 30 seconds. See logs\server-error.log"
}
