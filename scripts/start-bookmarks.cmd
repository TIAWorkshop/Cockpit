@echo off
rem Cockpit launcher: start app\bookmark-server.mjs (if not running) then open the home page.
rem   start-bookmarks.cmd           start service + open browser
rem   start-bookmarks.cmd /silent   start service only (used at Windows sign-in)
rem Keep this file ASCII-only: cmd.exe misparses UTF-8 text in batch files.
setlocal
rem This file is in the scripts folder; the service runs from the Cockpit folder above it.
cd /d "%~dp0.."
set "URL=http://127.0.0.1:8790"

rem Program files of version 0.26.3 or earlier were in the top folder. Left there, they are an old copy of the program.
if exist "bookmark-server.mjs" if /i not "%~1"=="/silent" (
  echo Old program files from an earlier version are still in the Cockpit folder.
  echo See "Upgrading from v0.26.3 or earlier" in InstallGuide\en.md, then delete them.
  echo.
  pause
)

curl -sf -o nul -m 2 "%URL%/api/health" && goto open

where node >nul 2>nul || (
  echo Node.js not found. Please install it from https://nodejs.org
  pause
  exit /b 1
)

rem Service runs hidden (no console window). Output goes to logs\server.log and logs\server-error.log.
rem To stop it, run stop-bookmarks.cmd.
if not exist "logs" mkdir "logs"
powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "Start-Process -FilePath 'node' -ArgumentList 'app\bookmark-server.mjs' -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -RedirectStandardOutput 'logs\server.log' -RedirectStandardError 'logs\server-error.log'"

for /l %%i in (1,1,30) do (
  ping -n 2 127.0.0.1 >nul
  curl -sf -o nul -m 2 "%URL%/api/health" && goto open
)
echo The service did not start within 30 seconds. Check logs\server-error.log for errors.
pause
exit /b 1

:open
if /i "%~1"=="/silent" exit /b 0
start "" "%URL%/home"
exit /b 0
