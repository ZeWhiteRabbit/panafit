#!/usr/bin/env bash
# Gets the newest versions of the app and the administration page ready: checks, tests and pushes. The release itself is a button on GitHub.
set -euo pipefail
cd "$(dirname "$0")/.."
stop() { echo "$1" >&2; exit 1; }
[ "$(git branch --show-current)" = main ] || stop "Releases come from the branch main."
[ -z "$(git status --porcelain)" ] || stop "There are changes that are not committed yet."
git fetch -q origin main --tags
git merge-base --is-ancestor origin/main HEAD || stop "GitHub has newer changes. Get them first: git pull"
NEW=(); for T in $(python3 tools/changelog.py --tags); do git rev-parse -q --verify "refs/tags/$T" >/dev/null || NEW+=("$T"); done
[ ${#NEW[@]} -gt 0 ] || stop "Everything is already released. Add a new version at the top of versions.json (the app) or admin-versions.json (the administration page)."
python3 tools/changelog.py --check
tools/secrets.sh
tools/build.sh
tools/test.sh "${1:-}"
git push origin main
echo "$(python3 tools/changelog.py --title "${NEW[@]}") is ready. To release it, open https://github.com/ZeWhiteRabbit/panafit/actions/workflows/release.yml and choose Run workflow."
