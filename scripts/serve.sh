#!/usr/bin/env bash
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
HOST="${HOST:-0.0.0.0}"
PORT="${PORT:-8000}"
DRY_RUN="${DRY_RUN:-0}"

if [[ ! "$PORT" =~ ^[0-9]+$ ]] || ((PORT < 1 || PORT > 65535)); then
    echo "error: invalid PORT: $PORT" >&2
    exit 2
fi

if [[ ! -d "$ROOT/tester" ]]; then
    echo "error: tester directory is missing: $ROOT/tester" >&2
    exit 1
fi

network_ip=""
if [[ "$HOST" == "0.0.0.0" ]]; then
    network_ip=$(python3 - <<'PY'
import socket

sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
try:
    sock.connect(("8.8.8.8", 80))
    print(sock.getsockname()[0])
except OSError:
    print("")
finally:
    sock.close()
PY
)
fi

printf '\n'
printf 'PICO 4X4 // TESTER\n'
printf '  LOCAL    http://localhost:%s\n' "$PORT"
if [[ -n "$network_ip" && "$network_ip" != 127.* ]]; then
    printf '  NETWORK  http://%s:%s\n' "$network_ip" "$PORT"
fi
printf '  BIND     %s:%s\n' "$HOST" "$PORT"
if [[ "$HOST" == "0.0.0.0" ]]; then
    printf '  NOTE     ALLOW TCP %s THROUGH THE FIREWALL IF NEEDED\n' "$PORT"
fi
printf '  CTRL+C   STOP\n\n'

if [[ "$DRY_RUN" == "1" ]]; then
    exit 0
fi

cd "$ROOT/tester"
exec python3 -m http.server "$PORT" --bind "$HOST"
