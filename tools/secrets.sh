#!/usr/bin/env bash
# Looks for keys and private files in everything Git tracks. Runs before every release and on GitHub.
set -uo pipefail
cd "$(dirname "$0")/.."
bad=0
if git ls-files | grep -E '(^|/)(claude_key|update_key|garmin_key|github_token|ai_key|server\.key)$|(^|/)data/|\.(db|db-wal|db-shm|key|pem)$|(^|/)\.env'; then echo "These files must not be in the repository."; bad=1; fi
if git grep -nIE 'sk-ant-[A-Za-z0-9_-]{20}|github_pat_[A-Za-z0-9]{10}[A-Za-z0-9_]{20}|gh[pousr]_[A-Za-z0-9]{30}|-----BEGIN [A-Z ]*PRIVATE KEY' | cut -c1-120; then echo "This looks like a key. Remove it, and replace the key where it came from."; bad=1; fi
[ $bad = 0 ] && echo "No keys or private files found."
exit $bad
