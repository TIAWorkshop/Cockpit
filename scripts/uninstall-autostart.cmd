@echo off
rem Cockpit: remove auto-start and stop the service. Keep ASCII-only.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0uninstall-autostart.ps1"
pause
