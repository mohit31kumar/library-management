#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
if ! command -v node >/dev/null || ! node -e 'process.exit(+process.versions.node.split(".")[0] < 22 ? 1 : 0)' || ! command -v npm >/dev/null; then
  command -v curl >/dev/null || { echo "Install curl using your Linux package manager first."; exit 1; }
  # Install Node 22 using nvm, without replacing system Node.
  installer=$(mktemp)
  trap 'rm -f "$installer"' EXIT
  curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh -o "$installer"
  bash "$installer"
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  source "$NVM_DIR/nvm.sh"
  nvm install 22
  nvm alias default 22
fi
node --version
npm --version
test -f package.json || { echo "Run from the project root."; exit 1; }
if [ ! -f .env.local ]; then
  cp .env.example .env.local
  chmod 600 .env.local
fi
npm install
echo "Configure .env.local with MySQL credentials, password hashes and unique session secrets."
echo "Hash commands: npm run kiosk:hash; npm run admin:hash"
echo "Then run ./start.sh. MySQL must already be installed and configured."
