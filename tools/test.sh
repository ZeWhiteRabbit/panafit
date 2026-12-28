#!/usr/bin/env bash
# Server tests in Cloudflare's own runtime on this computer, about two minutes. "tools/test.sh browser" also plays through the app in Chromium (pip install playwright pillow; playwright install chromium).
set -uo pipefail
cd "$(dirname "$0")/../tests"
export PYTHONDONTWRITEBYTECODE=1 WRANGLER_SEND_METRICS=false
bad=0; OUT=$(mktemp); trap 'rm -f "$OUT"' EXIT
run() { timeout -k 5 420 python3 "$1.py" > "$OUT" 2>&1; local code=$?; printf '%-10s %s\n' "$1" "$(tail -1 "$OUT" | cut -c1-120)"; if [ $code -ne 0 ] || grep -qE '^FAIL|Traceback|failed [1-9]' "$OUT"; then bad=1; grep -E '^FAIL|Error' "$OUT" | cut -c1-300; fi; }
for t in api two invite door letter mail tracker google logins stats owner weekly same drinks sports; do run $t; done
if [ "${1:-}" = browser ]; then for t in demo health ready anon wt stale uiowner uistats uitwo uiinvite uidoor uiletter uitracker ui; do run $t; done; fi
exit $bad
