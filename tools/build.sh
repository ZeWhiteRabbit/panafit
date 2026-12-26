#!/usr/bin/env bash
# Gets everything ready: the packages, the app's pages in worker/public, and the type check of the server.
set -euo pipefail
cd "$(dirname "$0")/.."
(cd worker && { [ -d node_modules ] || npm ci; })
tools/pages.sh
(cd worker && node plain.mjs --check && npm run -s check)
echo "PanaFit $(python3 tools/changelog.py --version) is built"
