@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul

where node.exe >nul 2>&1
if errorlevel 1 (
    echo Node.js is required to run the development servers.
    pause
    exit /b 1
)

node scripts\run-dev.mjs
set "runExit=%ERRORLEVEL%"
if not "%runExit%"=="0" pause
exit /b %runExit%
