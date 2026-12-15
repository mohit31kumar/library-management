@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1

call :check_runtime
if not errorlevel 1 goto start
set "PATH=%ProgramFiles%\nodejs;%PATH%"
call :check_runtime
if errorlevel 1 goto missing_runtime

:start
if not exist "node_modules\next\dist\bin\next" goto missing_dependencies
node --import tsx -e "void 0" >nul 2>&1 || goto missing_dependencies
if exist ".env.local\" goto missing_env
if not exist ".env.local" goto missing_env
call npm run start:lan -- %*
set "launcher_exit=%errorlevel%"
goto done

:missing_runtime
>&2 echo Node.js 22 or newer and a working npm are required. Run setup.bat.
goto failed

:missing_dependencies
>&2 echo Application dependencies are missing or incomplete. Run setup.bat.
goto failed

:missing_env
>&2 echo Run setup.bat and configure .env.local before starting the app.

:failed
set "launcher_exit=1"

:done
popd
exit /b %launcher_exit%

:check_runtime
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" >nul 2>&1 || exit /b 1
call npm --version >nul 2>&1
exit /b %errorlevel%
