#!/usr/bin/env bash
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
SITE="$ROOT/tester"

for file in index.html styles.css keymap.js app.js webhid.js favicon.svg; do
    test -f "$SITE/$file" || {
        echo "missing tester file: $SITE/$file" >&2
        exit 1
    }
done

grep -Fq 'PICO 4X4 // KEYPAD TESTER' "$SITE/index.html"
grep -Fq 'src="keymap.js"' "$SITE/index.html"
grep -Fq 'src="app.js"' "$SITE/index.html"
grep -Fq 'id="keyGrid"' "$SITE/index.html"
grep -Fq 'id="readout"' "$SITE/index.html"

if command -v node >/dev/null 2>&1; then
    node --check "$SITE/keymap.js"
    node --check "$SITE/app.js"
    node --check "$SITE/webhid.js"
    node "$ROOT/tests/check_tester_site.js" "$ROOT"
    node "$ROOT/tests/check_webhid.js"
else
    echo "node not found; skipping tester data checks" >&2
fi

bash -n "$ROOT/scripts/serve.sh"
serve_output=$(DRY_RUN=1 PORT=8123 "$ROOT/scripts/serve.sh")
grep -Fq 'http://localhost:8123' <<<"$serve_output"
grep -Fq 'BIND' <<<"$serve_output"
