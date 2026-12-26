#!/usr/bin/env bash
# Builds the app and puts its pages into worker/public, ready for Cloudflare. Runs by itself before every deploy.
set -euo pipefail
cd "$(dirname "$0")/.."
(cd web && { [ -d node_modules ] || npm ci; } && npm run build)
node worker/pages.mjs
