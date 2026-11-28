@echo off
setlocal
cd /d "%~dp0"
title PlayDemo Project (LAN / телефон)
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js не найден. Установите Node.js 18+ ^(https://nodejs.org^) и повторите.
  echo.
  pause
  exit /b 1
)
echo.
echo  Режим LAN: сайт и игры будут доступны с телефона по http://IP-этого-ПК:8870/
echo  IP-адрес ПК можно узнать командой ipconfig. Закройте это окно, чтобы остановить.
echo.
set HOST=0.0.0.0
node server.js
echo.
echo  Сервер остановлен.
pause
endlocal
