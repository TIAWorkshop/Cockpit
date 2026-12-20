@echo off
rem Cockpit: stop the hidden service (node app\bookmark-server.mjs).
rem Keep this file ASCII-only.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p = Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -like '*bookmark-server.mjs*' }; if ($p) { $p | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }; 'Cockpit service stopped.' } else { 'Cockpit service is not running.' }"
ping -n 4 127.0.0.1 >nul
