@echo off
setlocal
cd /d "%~dp0"
title PlayDemo Project
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js не найден. Установите Node.js 18+ ^(https://nodejs.org^) и повторите.
  echo.
  pause
  exit /b 1
)
node server.js
echo.
echo  Сервер остановлен.
pause
endlocal
