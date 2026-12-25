@echo off
powershell.exe -NoProfile -File "%~dp0Install-Captains.ps1" -Action Rollback
pause
