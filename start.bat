@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || goto missing
where npm >nul 2>&1 || goto missing
if not exist node_modules goto missing
if not exist .env.local goto missing
rem HTTP LAN mode: production cookies require HTTPS. Never enable the shell on LAN.
set "DEVELOPER_TERMINAL_ENABLED=false"
set "DEVELOPER_PANEL_ENABLED=false"
echo Trusted private LAN only: HTTP does not encrypt credentials.
echo Open http://SERVER-LAN-IP:3000 on other devices.
node -e "for(const list of Object.values(require('os').networkInterfaces())) for(const n of list||[]) if(n.family==='IPv4'&&!n.internal) console.log('http://'+n.address+':3000')"
echo Set APP_ORIGIN in .env.local to the chosen LAN URL if login returns 403.
echo Allow TCP 3000 on the private-network firewall only if necessary.
call npm run dev -- --hostname 0.0.0.0 --port 3000
exit /b %errorlevel%
:missing
echo Run setup.bat and configure .env.local first.
exit /b 1
