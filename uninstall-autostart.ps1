# MyBookmarks: stop auto-start at sign-in and stop the running service. Your data is not touched.
# Keep this file ASCII-only.
param([string]$StartupDir = [Environment]::GetFolderPath('Startup'))
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$lnk = Join-Path $StartupDir 'MyBookmarks.lnk'
if (Test-Path $lnk) { Remove-Item $lnk; Write-Host "Auto-start removed: $lnk" } else { Write-Host "Auto-start was not installed." }
& cmd.exe /c ('"' + (Join-Path $dir 'stop-bookmarks.cmd') + '"')
