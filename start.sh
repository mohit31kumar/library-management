#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [ -s "$NVM_DIR/nvm.sh" ]; then source "$NVM_DIR/nvm.sh"; fi
command -v node >/dev/null && command -v npm >/dev/null && [ -d node_modules ] && [ -f .env.local ] || { echo "Run ./setup.sh and configure .env.local first."; exit 1; }
# Shared cross-platform launcher builds, then binds the production server to the LAN.
exec npm run start:lan
