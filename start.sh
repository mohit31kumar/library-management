#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [ -s "$NVM_DIR/nvm.sh" ]; then source "$NVM_DIR/nvm.sh"; fi
command -v node >/dev/null && command -v npm >/dev/null && [ -d node_modules ] && [ -f .env.local ] || { echo "Run ./setup.sh and configure .env.local first."; exit 1; }
# HTTP LAN mode: production cookies require HTTPS. Never enable the shell on LAN.
export DEVELOPER_TERMINAL_ENABLED=false
export DEVELOPER_PANEL_ENABLED=false
echo "Trusted private LAN only: HTTP does not encrypt credentials."
echo "Open http://<server-LAN-IP>:3000 on other devices."
node -e 'for(const list of Object.values(require("os").networkInterfaces())) for(const n of list||[]) if(n.family==="IPv4"&&!n.internal) console.log("http://"+n.address+":3000")'
echo "Set APP_ORIGIN in .env.local to the chosen LAN URL if login returns 403."
echo "Allow TCP 3000 on the private-network firewall only if necessary."
exec npm run dev -- --hostname 0.0.0.0 --port 3000
