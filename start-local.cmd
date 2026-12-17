@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 24 and reopen this file. & pause & exit /b 1)
if not exist "node_modules\express\package.json" (
  call npm.cmd ci
  if errorlevel 1 (pause & exit /b 1)
)
echo Open http://localhost:3010/ in your browser. Press Ctrl+C to stop.
call npm.cmd start
if errorlevel 1 pause
