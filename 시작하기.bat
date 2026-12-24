@echo off
cd /d "%~dp0"
node server.js
if %errorlevel% neq 0 (
  echo.
  echo Node.js failed. Trying Python...
  start "" http://localhost:8765/index.html
  python -m http.server 8765
)
pause
