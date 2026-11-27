#!/bin/bash
# Runs the harness page in headless Chrome and waits for its result file.
# Usage: run-harness.sh <query string> <result name> [timeout seconds]
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
QUERY="$1"; NAME="$2"; TIMEOUT="${3:-600}"
OUT="$ROOT/tools/out"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PAGE="${PAGE:-harness/index.html}"
read -r -a EXTRA <<< "${CHROME_EXTRA:-}"

rm -f "$OUT/$NAME.json"
PROFILE="$(mktemp -d)"
"$CHROME" --headless=new --no-first-run --enable-logging=stderr --v=0 --user-data-dir="$PROFILE" ${EXTRA[@]+"${EXTRA[@]}"} "http://localhost:5173/$PAGE?$QUERY&name=$NAME" \
  > /tmp/chrome-harness.log 2>&1 &
PID=$!

for ((i = 0; i < TIMEOUT; i++)); do
  [ -f "$OUT/$NAME.json" ] && break
  sleep 1
done
kill "$PID" 2>/dev/null; wait "$PID" 2>/dev/null
rm -rf "$PROFILE"
[ -f "$OUT/$NAME.json" ] && echo "ok $NAME ($i s)" || { echo "timeout $NAME"; grep -E "harness|CONSOLE|rror" /tmp/chrome-harness.log | tail -15; }
