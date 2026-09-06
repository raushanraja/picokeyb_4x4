#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
KEYBOARD="$ROOT/firmware/keyboards/pico_4x4"

test -f "$KEYBOARD/pico_config_page.c"
test -f "$KEYBOARD/pico_config_msc.c"
test -f "$ROOT/scripts/patch_qmk.sh"
test -f "$ROOT/scripts/qmk_pico_config_msc.patch"

rg -q 'navigator\.hid' "$KEYBOARD/pico_config_page.c"
rg -q 'getLayerCount:0x11' "$KEYBOARD/pico_config_page.c"
rg -q 'MSC_CBW_SIGNATURE' "$KEYBOARD/pico_config_msc.c"
rg -q 'MSC_CSW_SIGNATURE' "$KEYBOARD/pico_config_msc.c"
rg -q 'PICO_CONFIG_MSC_ENABLE' "$KEYBOARD/pico_config_msc.c"
rg -q 'patch_qmk\.sh' "$ROOT/scripts/build.sh"
rg -q 'PICO_CONFIG_INTERFACE' "$ROOT/scripts/qmk_pico_config_msc.patch"

echo "Pico self-hosted configurator checks passed."
