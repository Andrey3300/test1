@echo off
rem Супервизор сайта AURUM PlayDemo: перезапускает node server.js после любого падения.
cd /d %~dp0
:loop
echo [%date% %time%] start node server.js
node server.js >> server.log 2>&1
echo [%date% %time%] server exited code %errorlevel%, restart in 3s
timeout /t 3 /nobreak >nul
goto loop
