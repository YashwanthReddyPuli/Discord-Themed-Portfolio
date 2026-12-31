@echo off
cd /d "%~dp0"
node setup.js
if errorlevel 1 goto end
start "" /b cmd /c "timeout /t 2 >nul & start http://127.0.0.1:8123/"
node start.js
:end
pause
