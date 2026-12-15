#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
source scripts/linux-node.sh

if ! library_select_node; then
  echo "Node.js 22 or newer and a working npm are required. Run ./setup.sh." >&2
  exit 1
fi
if [[ ! -f node_modules/next/dist/bin/next ]] || ! node --import tsx -e 'void 0' >/dev/null 2>&1; then
  echo "Application dependencies are missing or incomplete. Run ./setup.sh." >&2
  exit 1
fi
if [[ ! -f .env.local || ! -r .env.local ]]; then
  echo "Run ./setup.sh and configure .env.local before starting the app." >&2
  exit 1
fi

exec npm run start:lan -- "$@"
