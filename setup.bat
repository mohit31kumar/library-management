@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1

if not exist "package.json" goto incomplete
if not exist ".env.example" goto incomplete
call :check_runtime
if not errorlevel 1 goto setup

rem WinGet's standard install directory may be missing from this terminal's PATH.
set "PATH=%ProgramFiles%\nodejs;%PATH%"
call :check_runtime
if not errorlevel 1 goto setup
where winget >nul 2>&1 || goto missing_runtime
winget install --id OpenJS.NodeJS.LTS --exact --source winget --accept-package-agreements --accept-source-agreements
call :check_runtime
if errorlevel 1 goto missing_runtime

:setup
node --version || goto failed
call npm --version || goto failed
if exist ".env.local\" goto invalid_env
if not exist ".env.local" (
  copy /-Y ".env.example" ".env.local" >nul || goto failed
)
call npm install --include=dev
set "launcher_exit=%errorlevel%"
if not "%launcher_exit%"=="0" goto done

echo Configure .env.local with MySQL credentials, password hashes and session secrets.
echo See README.md for password hashes and database setup.
echo Run npm run db:migrate, then npm run db:verify before starting the app with start.bat.
goto done

:incomplete
>&2 echo The project files are incomplete. Run setup.bat from a complete checkout.
goto failed

:missing_runtime
>&2 echo Node.js 22 or newer and a working npm are required.
>&2 echo Install Node.js from https://nodejs.org/ or reopen Command Prompt after installation.
goto failed

:invalid_env
>&2 echo Make .env.local a readable file and rerun setup.bat.

:failed
set "launcher_exit=1"

:done
popd
exit /b %launcher_exit%

:check_runtime
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" >nul 2>&1 || exit /b 1
call npm --version >nul 2>&1
exit /b %errorlevel%
