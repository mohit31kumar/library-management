#!/usr/bin/env bash

if [[ -z ${NVM_DIR:-} ]]; then
  if [[ -n ${XDG_CONFIG_HOME:-} ]]; then
    NVM_DIR="$XDG_CONFIG_HOME/nvm"
  else
    NVM_DIR="$HOME/.nvm"
  fi
fi
export NVM_DIR

library_node_available() {
  command -v node >/dev/null 2>&1 &&
    node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' &&
    npm --version >/dev/null 2>&1
}

library_load_nvm() {
  [[ -s "$NVM_DIR/nvm.sh" ]] && source "$NVM_DIR/nvm.sh" --no-use
}

library_select_node() {
  if library_node_available; then return 0; fi
  library_load_nvm || return 1
  if nvm use --silent >/dev/null 2>&1 && library_node_available; then return 0; fi
  nvm use --silent default >/dev/null 2>&1 && library_node_available
}
