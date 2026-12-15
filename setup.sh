#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
if [[ ! -f package.json || ! -f .nvmrc || ! -f .env.example ]]; then
  echo "The project files are incomplete. Run setup.sh from a complete checkout." >&2
  exit 1
fi
source scripts/linux-node.sh

if ! library_select_node; then
  if [[ ! -s "$NVM_DIR/nvm.sh" ]]; then
    command -v curl >/dev/null || { echo "Install curl using your Linux package manager first." >&2; exit 1; }
    installer=$(mktemp)
    trap 'rm -f "$installer"' EXIT
    curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh -o "$installer"
    bash "$installer"
  fi
  library_load_nvm
  nvm install
fi

if ! library_node_available; then
  echo "Node.js 22 or newer and a working npm are required." >&2
  exit 1
fi

node --version
npm --version
if [[ ! -e .env.local && ! -L .env.local ]]; then
  (umask 077; set -o noclobber; cat .env.example > .env.local)
fi
if [[ ! -f .env.local || ! -r .env.local ]]; then
  echo "Make .env.local a readable file and rerun setup.sh." >&2
  exit 1
fi

npm install --include=dev
echo "Configure .env.local with MySQL credentials, password hashes and session secrets."
echo "See README.md for password hashes and database setup."
echo "Run npm run db:migrate, then npm run db:verify before starting the app with ./start.sh."
