@echo off
rem MyBookmarks: install auto-start at sign-in (hidden). Keep ASCII-only.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-autostart.ps1"
pause
