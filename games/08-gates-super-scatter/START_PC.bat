@echo off
setlocal
cd /d "%~dp0"
title Gates of Olympus Super Scatter Visual Lab - local server
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
if errorlevel 1 (
  echo.
  echo Could not start the local server. See README_RU.md for alternatives.
  pause
)
endlocal
