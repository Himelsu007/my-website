#!/bin/sh
# Put one run on the live site, from Matrix's Push button.
#
#   tools/publish-run.sh '<run as JSON>'
#
# Pulls, adds the run to javascript/events.js (tools/runs.mjs: the oldest of
# the three listed drops off), stamps the assets with ./bump-assets.sh, then
# commits "Runs: add …, drop …" and pushes to main.
#
# Like publish-stock.sh it never publishes someone's unfinished work: with any
# uncommitted change in the repo (bar .DS_Store) it stops at "busy".
# The last line it prints is the result: published / busy / error.
cd "$(dirname "$0")/.." || { echo "error: no repo"; exit 1; }
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH" GIT_TERMINAL_PROMPT=0

[ -n "$1" ] || { echo "error: no run given"; exit 1; }
if git status --porcelain | grep -v '\.DS_Store$' | grep -q .; then
    echo "busy: the website folder has unsaved changes"; exit 0
fi
pull() { git pull --rebase --autostash -q origin main 2>&1; }
if ! why=$(pull); then
    sleep 10
    why=$(pull) || { echo "error: git pull failed: $(echo "$why" | grep -m1 -E '^(fatal|error):' || echo "$why" | tail -1)"; exit 1; }
fi

subject=$(node tools/runs.mjs add "$1") || { git checkout -q -- javascript/events.js; echo "$subject" | tail -1; exit 1; }
subject=$(echo "$subject" | tail -1)

./bump-assets.sh >/dev/null 2>&1 || { git checkout -q -- . ; echo "error: the site build failed"; exit 1; }
git add -A -- . ':!.DS_Store'
git commit -q -m "$subject

Pushed from Matrix." || { echo "error: commit failed"; exit 1; }
if ! git push -q origin main >/dev/null 2>&1; then
    git pull --rebase -q origin main >/dev/null 2>&1 && git push -q origin main >/dev/null 2>&1 \
        || { echo "error: push failed (committed locally)"; exit 1; }
fi
echo "published: $subject"
