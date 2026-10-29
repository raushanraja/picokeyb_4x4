/*
 * Pico 4x4 key map data.
 *
 * Keep this file in sync with:
 *   firmware/keyboards/pico_4x4/profile_switching.h
 *
 * Layer arrays use QMK LAYOUT_ortho_4x4 order (matrix row-major).
 * The physical pad is wired transposed; PHYSICAL_ORDER below follows
 * firmware/keyboards/pico_4x4/via.json so the on-screen grid matches the
 * real key positions.
 */
(function () {
    "use strict";

    function chord(label, raw, code, mods, note, warn) {
        mods = mods || {};
        return {
            label: label,
            raw: raw,
            kind: "key",
            chord: {
                ctrl: !!mods.ctrl,
                alt: !!mods.alt,
                shift: !!mods.shift,
                gui: !!mods.gui,
                code: code
            },
            note: note || "Sends " + label + ".",
            warn: !!warn
        };
    }

    function silent(label, raw, action, note) {
        return {
            label: label,
            raw: raw,
            kind: "silent",
            action: action,
            note: note
        };
    }

    function layerKey(label, raw, note) {
        return {
            label: label,
            raw: raw,
            kind: "layer",
            note: note
        };
    }

    function mouse(label, raw, axis, dir) {
        return {
            label: label,
            raw: raw,
            kind: "mouse",
            axis: axis,
            dir: dir,
            note: "HID mouse movement " + (dir < 0 ? (axis === "x" ? "left." : "up.") : (axis === "x" ? "right." : "down."))
        };
    }

    function mouseButton(label, raw, button, name) {
        return {
            label: label,
            raw: raw,
            kind: "mousebtn",
            button: button,
            note: "HID " + name + " mouse button."
        };
    }

    var CTRL_ALT = { ctrl: true, alt: true };
    var ALT = { alt: true };
    var CTRL = { ctrl: true };
    var GUI = { gui: true };

    var K = {
        lca1: chord("CTRL+ALT+1", "LCA(KC_1)", "Digit1", CTRL_ALT),
        lca2: chord("CTRL+ALT+2", "LCA(KC_2)", "Digit2", CTRL_ALT),
        lca3: chord("CTRL+ALT+3", "LCA(KC_3)", "Digit3", CTRL_ALT),
        lca4: chord("CTRL+ALT+4", "LCA(KC_4)", "Digit4", CTRL_ALT),
        lca5: chord("CTRL+ALT+5", "LCA(KC_5)", "Digit5", CTRL_ALT),
        lca6: chord("CTRL+ALT+6", "LCA(KC_6)", "Digit6", CTRL_ALT),
        lca7: chord(
            "CTRL+ALT+7",
            "LCA(KC_7)",
            "Digit7",
            CTRL_ALT,
            "On this build this sits at the keycap labelled 'del'; the default firmware sends Ctrl+Alt+7 here."
        ),

        left: chord("LEFT", "KC_LEFT", "ArrowLeft", {}, "Sends the Left arrow."),
        up: chord("UP", "KC_UP", "ArrowUp", {}, "Sends the Up arrow."),
        down: chord("DOWN", "KC_DOWN", "ArrowDown", {}, "Sends the Down arrow."),
        right: chord("RIGHT", "KC_RGHT", "ArrowRight", {}, "Sends the Right arrow."),
        esc: chord("ESC", "KC_ESC", "Escape", {}, "Sends Escape."),
        enter: chord("ENTER", "KC_ENT", "Enter", {}, "Sends Enter."),
        bspc: chord("BSPC", "KC_BSPC", "Backspace", {}, "Sends Backspace."),
        home: chord("HOME", "KC_HOME", "Home", {}, "Sends Home."),
        end: chord("END", "KC_END", "End", {}, "Sends End."),
        ctrl: chord(
            "CTRL",
            "KC_LCTL",
            "ControlLeft",
            CTRL,
            "Holds Left Ctrl. Release it before the next test chord."
        ),

        k5: chord("5", "KC_5", "Digit5", {}, "Sends the number 5."),
        k6: chord("6", "KC_6", "Digit6", {}, "Sends the number 6."),

        altTab: chord(
            "ALT+TAB",
            "LALT(KC_TAB)",
            "Tab",
            ALT,
            "OS-reserved: the system switches windows. Use KEY LOCK if testing inside the browser."
        ),
        altF4: chord(
            "ALT+F4",
            "LALT(KC_F4)",
            "F4",
            ALT,
            "Closes the focused window. The browser cannot stop this; use with care.",
            true
        ),
        guiTab: chord(
            "WIN+TAB",
            "LGUI(KC_TAB)",
            "Tab",
            GUI,
            "Windows task view. OS-reserved; likely swallowed before the browser sees it."
        ),
        guiE: chord(
            "WIN+E",
            "LGUI(KC_E)",
            "KeyE",
            GUI,
            "Opens File Explorer. OS-reserved; likely swallowed before the browser sees it."
        ),
        guiR: chord(
            "WIN+R",
            "LGUI(KC_R)",
            "KeyR",
            GUI,
            "Opens the Run dialog. OS-reserved; likely swallowed before the browser sees it."
        ),
        guiD: chord(
            "WIN+D",
            "LGUI(KC_D)",
            "KeyD",
            GUI,
            "Shows the desktop. OS-reserved; likely swallowed before the browser sees it."
        ),
        guiL: chord(
            "WIN+L",
            "LGUI(KC_L)",
            "KeyL",
            GUI,
            "Locks the Windows session immediately. On this build it sits at the keycap labelled 'del'; the browser cannot prevent it.",
            true
        ),
        guiF: chord(
            "WIN+F",
            "LGUI(KC_F)",
            "KeyF",
            GUI,
            "Windows feedback/search shortcut on some versions. OS-reserved."
        ),
        guiLeft: chord(
            "WIN+LEFT",
            "LGUI(KC_LEFT)",
            "ArrowLeft",
            GUI,
            "Snaps the window left. OS-reserved; likely swallowed before the browser sees it."
        ),
        guiRight: chord(
            "WIN+RIGHT",
            "LGUI(KC_RGHT)",
            "ArrowRight",
            GUI,
            "Snaps the window right. OS-reserved; likely swallowed before the browser sees it."
        ),
        guiUp: chord(
            "WIN+UP",
            "LGUI(KC_UP)",
            "ArrowUp",
            GUI,
            "Maximises the window. OS-reserved; likely swallowed before the browser sees it."
        ),
        guiDown: chord(
            "WIN+DOWN",
            "LGUI(KC_DOWN)",
            "ArrowDown",
            GUI,
            "Restores or minimises the window. OS-reserved; likely swallowed before the browser sees it."
        ),

        ctrlZ: chord("CTRL+Z", "LCTL(KC_Z)", "KeyZ", CTRL),
        ctrlY: chord("CTRL+Y", "LCTL(KC_Y)", "KeyY", CTRL),
        ctrlX: chord("CTRL+X", "LCTL(KC_X)", "KeyX", CTRL),
        ctrlV: chord("CTRL+V", "LCTL(KC_V)", "KeyV", CTRL),
        ctrlA: chord("CTRL+A", "LCTL(KC_A)", "KeyA", CTRL),
        ctrlLeft: chord("CTRL+LEFT", "LCTL(KC_LEFT)", "ArrowLeft", CTRL),
        ctrlRight: chord("CTRL+RIGHT", "LCTL(KC_RGHT)", "ArrowRight", CTRL),
        ctrlBspc: chord("CTRL+BSPC", "LCTL(KC_BSPC)", "Backspace", CTRL),

        altTabMode: chord(
            "ALT-TAB",
            "ALT_TAB_MODE",
            "Tab",
            ALT,
            "First press holds Alt and taps Tab. Keep pressing for more Tabs. Pressing any other key releases Alt."
        ),
        cas: silent(
            "CAS",
            "CTRL_ALT_SHIFT_MODE",
            "ARM ONE-SHOT CTRL+ALT+SHIFT",
            "No HID output. While armed, mapped digits send Ctrl+Alt+Shift+N, then disarm. Press CAS again to cancel."
        ),
        m: silent(
            "M",
            "M_TOGGLE",
            "CYCLE M1 / M2",
            "No HID output. The pad switches between M1 and M2; confirm the new layer with the next key."
        ),
        os: silent(
            "OS",
            "OS_TOGGLE",
            "SWITCH OS PROFILE",
            "No HID output. Hold Ctrl and tap the pad's OS key to switch Windows/Linux; the choice is stored in EEPROM."
        ),
        trns: {
            label: "--",
            raw: "KC_TRNS",
            kind: "trans",
            note: "Transparent. Falls through to the layer below."
        },

        fnWin: layerKey(
            "FN",
            "MO(L_WIN_FN)",
            "Momentary Windows Fn layer. Emits no HID."
        ),
        fnLinux: layerKey(
            "FN",
            "MO(L_LINUX_FN)",
            "Momentary Linux Fn layer. Emits no HID."
        ),
        fnWinM2: layerKey(
            "FN",
            "MO(L_WIN_M2_FN)",
            "Momentary Windows M2 Fn layer. Emits no HID."
        ),

        msLeft: mouse("MOUSE \u2190", "MS_LEFT", "x", -1),
        msUp: mouse("MOUSE \u2191", "MS_UP", "y", -1),
        msDown: mouse("MOUSE \u2193", "MS_DOWN", "y", 1),
        msRight: mouse("MOUSE \u2192", "MS_RGHT", "x", 1),
        msBtn1: mouseButton("MOUSE B1", "MS_BTN1", 0, "left"),
        msBtn2: mouseButton("MOUSE B2", "MS_BTN2", 2, "right")
    };

    function baseKeys(fnKey) {
        return [
            K.lca1, K.lca5, K.m, fnKey,
            K.lca2, K.lca6, K.left, K.ctrl,
            K.lca3, K.up, K.down, K.esc,
            K.lca4, K.lca7, K.right, K.enter
        ];
    }

    function windowsM2Keys() {
        return [
            K.altTab, K.guiE, K.m, K.fnWinM2,
            K.guiTab, K.guiR, K.guiLeft, K.ctrl,
            K.guiD, K.guiUp, K.guiDown, K.esc,
            K.altF4, K.guiL, K.guiRight, K.enter
        ];
    }

    function windowsFnKeys() {
        return [
            K.altTabMode, K.k5, K.os, K.trns,
            K.guiD, K.k6, K.msLeft, K.ctrl,
            K.guiF, K.msUp, K.msDown, K.msBtn1,
            K.cas, K.bspc, K.msRight, K.msBtn2
        ];
    }

    function windowsM2FnKeys() {
        return [
            K.ctrlZ, K.ctrlV, K.os, K.trns,
            K.ctrlY, K.ctrlA, K.ctrlLeft, K.ctrl,
            K.ctrlX, K.home, K.end, K.esc,
            K.cas, K.ctrlBspc, K.ctrlRight, K.enter
        ];
    }

    function linuxFnKeys() {
        return [
            K.trns, K.trns, K.os, K.trns,
            K.trns, K.trns, K.msLeft, K.ctrl,
            K.trns, K.msUp, K.msDown, K.trns,
            K.trns, K.trns, K.msRight, K.trns
        ];
    }

    var LAYERS = {
        "win-m1": {
            id: "win-m1",
            profile: "win",
            mode: "m1",
            label: "WINDOWS / M1",
            short: "WIN/M1",
            fw: "L_WIN_M1",
            role: "NUMBERS + SHORTCUTS",
            base: null,
            keys: baseKeys(K.fnWin)
        },
        "win-m2": {
            id: "win-m2",
            profile: "win",
            mode: "m2",
            label: "WINDOWS / M2",
            short: "WIN/M2",
            fw: "L_WIN_M2",
            role: "APPS + WINDOWS",
            base: null,
            keys: windowsM2Keys()
        },
        "linux-m1": {
            id: "linux-m1",
            profile: "linux",
            mode: "m1",
            label: "LINUX / M1",
            short: "LIN/M1",
            fw: "L_LINUX_M1",
            role: "NUMBERS + SHORTCUTS",
            base: null,
            keys: baseKeys(K.fnLinux)
        },
        "linux-m2": {
            id: "linux-m2",
            profile: "linux",
            mode: "m2",
            label: "LINUX / M2",
            short: "LIN/M2",
            fw: "L_LINUX_M2",
            role: "NUMBERS + SHORTCUTS",
            base: null,
            keys: baseKeys(K.fnLinux)
        },
        "win-fn": {
            id: "win-fn",
            profile: "win",
            mode: "fn1",
            label: "WINDOWS / M1+FN",
            short: "WIN/M1+FN",
            fw: "L_WIN_FN",
            role: "NUMBERS + MOUSE",
            base: "win-m1",
            keys: windowsFnKeys()
        },
        "linux-fn": {
            id: "linux-fn",
            profile: "linux",
            mode: "fn1",
            label: "LINUX / FN",
            short: "LIN/FN",
            fw: "L_LINUX_FN",
            role: "MOUSE + NAV (SHARED M1/M2)",
            base: "linux-m1",
            keys: linuxFnKeys()
        },
        "win-m2-fn": {
            id: "win-m2-fn",
            profile: "win",
            mode: "fn2",
            label: "WINDOWS / M2+FN",
            short: "WIN/M2+FN",
            fw: "L_WIN_M2_FN",
            role: "TEXT EDITING",
            base: "win-m2",
            keys: windowsM2FnKeys()
        }
    };

    var LAYER_ORDER = [
        "win-m1",
        "win-m2",
        "linux-m1",
        "linux-m2",
        "win-fn",
        "linux-fn",
        "win-m2-fn"
    ];

    /*
     * Visual row-major order of QMK layout indices.
     * via.json maps visual row 1 to matrix (0,0), (1,0), (2,0), (3,0),
     * hence the transposed physical arrangement.
     */
    var PHYSICAL_ORDER = [0, 4, 8, 12, 1, 5, 9, 13, 2, 6, 10, 14, 3, 7, 11, 15];

    /*
     * Printed legends on the keycaps, in physical row-major order.
     * The 'del' cap is the known mismatch: the firmware sends Ctrl+Alt+7
     * on M1 and Win+L on M2 at that position.
     */
    var KEYCAPS = ["1", "2", "3", "4", "5", "6", "^", "del", "M1", "<", "v", ">", "fn", "ctrl", "X", "\u25a1"];

    function layerFor(profile, mode) {
        if (profile === "linux") {
            return mode === "m1" ? "linux-m1" : mode === "m2" ? "linux-m2" : "linux-fn";
        }
        if (mode === "m1") {
            return "win-m1";
        }
        if (mode === "m2") {
            return "win-m2";
        }
        return mode === "fn2" ? "win-m2-fn" : "win-fn";
    }

    function matrixFor(index) {
        return {
            row: Math.floor(index / 4),
            col: index % 4
        };
    }

    function physicalPos(index) {
        var p = PHYSICAL_ORDER.indexOf(index);
        if (p < 0) {
            p = index;
        }
        return {
            row: Math.floor(p / 4),
            col: p % 4
        };
    }

    function keycapFor(index) {
        var pos = physicalPos(index);
        return KEYCAPS[pos.row * 4 + pos.col];
    }

    function resolveEntry(layerId, index) {
        var layer = LAYERS[layerId];
        var entry = layer.keys[index];

        if (entry.kind === "trans" && layer.base) {
            var resolved = resolveEntry(layer.base, index);
            return {
                entry: resolved.entry,
                transparent: true,
                via: resolved.via || layer.base
            };
        }

        return {
            entry: entry,
            transparent: false,
            via: null
        };
    }

    window.PICO_MAP = {
        layers: LAYERS,
        layerOrder: LAYER_ORDER,
        physicalOrder: PHYSICAL_ORDER,
        rowPins: ["GP9", "GP10", "GP11", "GP12"],
        colPins: ["GP1", "GP2", "GP3", "GP4"],
        diode: "COL2ROW",
        layerFor: layerFor,
        matrixFor: matrixFor,
        physicalPos: physicalPos,
        keycapFor: keycapFor,
        resolveEntry: resolveEntry,
        layerName: function (layerId) {
            return LAYERS[layerId].label;
        },
        layerShort: function (layerId) {
            return LAYERS[layerId].short;
        },
        layerMeta: function (layerId) {
            return LAYERS[layerId];
        }
    };
})();
