#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
WEBJS_JS="$SCRIPT_DIR/webjs.js"

if [[ ! -f "$WEBJS_JS" ]]; then
  echo "Error: webjs driver not found at $WEBJS_JS" >&2
  exit 1
fi

exec node "$WEBJS_JS" "$@"
