@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || goto missing
where npm >nul 2>&1 || goto missing
if not exist node_modules goto missing
if not exist .env.local goto missing
rem Shared cross-platform launcher builds and starts the LAN server.
call npm run start:lan
exit /b %errorlevel%
:missing
echo Run setup.bat and configure .env.local first.
exit /b 1
