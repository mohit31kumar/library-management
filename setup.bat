@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 goto install
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)"
if errorlevel 1 goto install
where npm >nul 2>&1
if errorlevel 1 goto install
goto setup
:install
where winget >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22 or newer from https://nodejs.org/ then rerun this file.
  exit /b 1
)
winget install --id OpenJS.NodeJS.LTS --exact --accept-package-agreements --accept-source-agreements
if errorlevel 1 exit /b 1
set "PATH=%ProgramFiles%\nodejs;%PATH%"
:setup
node --version || exit /b 1
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" || exit /b 1
call npm --version || exit /b 1
if not exist package.json exit /b 1
if not exist .env.local (
  copy .env.example .env.local >nul
  if errorlevel 1 exit /b 1
)
call npm install || exit /b 1
echo Configure .env.local with MySQL credentials, password hashes and unique session secrets.
echo Hash commands: npm run kiosk:hash and npm run admin:hash
echo Then run start.bat. MySQL must already be installed and configured.
pause
