#!/usr/bin/env bash
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
QMK_HOME="$ROOT/.qmk_firmware"
PATCH_FILE="$ROOT/scripts/qmk_pico_config_msc.patch"
MARKER="$QMK_HOME/tmk_core/protocol/usb_descriptor.h"

if [[ ! -d "$QMK_HOME/.git" ]]; then
    echo "error: QMK checkout is missing at $QMK_HOME" >&2
    exit 1
fi

if [[ ! -f "$PATCH_FILE" ]]; then
    echo "error: QMK patch is missing at $PATCH_FILE" >&2
    exit 1
fi

if rg -q '^#ifdef PICO_CONFIG_ENABLE$' "$MARKER" && rg -q '^    PICO_CONFIG_INTERFACE,$' "$MARKER"; then
    echo "QMK Pico configurator USB patch already applied"
    exit 0
fi

patch --batch --forward --silent -p1 -d "$QMK_HOME" < "$PATCH_FILE"
echo "Applied QMK Pico configurator USB patch"
