(function () {
    "use strict";

    var M = window.PICO_MAP;

    var PROFILE_OPTIONS = [
        { id: "win", label: "WINDOWS" },
        { id: "linux", label: "LINUX" }
    ];

    var MODE_OPTIONS = [
        { id: "m1", label: "M1" },
        { id: "m2", label: "M2" },
        { id: "fn1", label: "M1+FN" },
        { id: "fn2", label: "M2+FN" }
    ];

    var VIEW_OPTIONS = [
        { id: "keymap", label: "KEYMAP" },
        { id: "wiring", label: "WIRING" }
    ];

    var ORDER_OPTIONS = [
        { id: "physical", label: "PHYSICAL" },
        { id: "matrix", label: "MATRIX" }
    ];

    var MOD_KEYS = {
        ControlLeft: "ctrl",
        ControlRight: "ctrl",
        AltLeft: "alt",
        AltRight: "alt",
        ShiftLeft: "shift",
        ShiftRight: "shift",
        MetaLeft: "gui",
        MetaRight: "gui",
        OSLeft: "gui",
        OSRight: "gui"
    };

    var KEY_NAMES = {
        ControlLeft: "CTRL",
        ControlRight: "CTRL",
        AltLeft: "ALT",
        AltRight: "ALT",
        ShiftLeft: "SHIFT",
        ShiftRight: "SHIFT",
        MetaLeft: "WIN",
        MetaRight: "WIN",
        OSLeft: "WIN",
        OSRight: "WIN",
        ArrowLeft: "LEFT",
        ArrowRight: "RIGHT",
        ArrowUp: "UP",
        ArrowDown: "DOWN",
        Escape: "ESC",
        Enter: "ENTER",
        NumpadEnter: "NUM ENTER",
        Backspace: "BSPC",
        Delete: "DEL",
        Insert: "INS",
        Home: "HOME",
        End: "END",
        PageUp: "PGUP",
        PageDown: "PGDN",
        Tab: "TAB",
        Space: "SPACE",
        Minus: "-",
        Equal: "=",
        BracketLeft: "[",
        BracketRight: "]",
        Backslash: "\\",
        Semicolon: ";",
        Quote: "'",
        Backquote: "`",
        Comma: ",",
        Period: ".",
        Slash: "/"
    };

    var MAX_HISTORY = 24;
    var COVERAGE_WIDTH = 20;
    var STORAGE_KEY = "pico4x4.tester.coverage.v1";

    var state = {
        profile: "win",
        mode: "m1",
        view: "keymap",
        order: "physical",
        selectedIndex: 0,
        lastChord: null,
        lastEvent: null,
        lastResult: null,
        live: false,
        armed: false,
        locked: false,
        mouseCapture: false,
        matchedIndices: [],
        history: [],
        coverage: loadCoverage()
    };

    var pressed = new Set();
    var modifierCandidate = null;
    var lockResetTimer = null;
    var els = {};

    function byId(id) {
        return document.getElementById(id);
    }

    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) {
            node.className = className;
        }
        if (text !== undefined && text !== null) {
            node.textContent = text;
        }
        return node;
    }

    function currentLayerId() {
        return M.layerFor(state.profile, state.mode);
    }

    function currentLayerMeta() {
        return M.layers[currentLayerId()];
    }

    function profileName(profile) {
        return profile === "linux" ? "LINUX" : "WINDOWS";
    }

    function modeName(mode) {
        if (mode === "m2") {
            return "M2";
        }
        if (mode === "fn1") {
            return "M1+FN";
        }
        if (mode === "fn2") {
            return "M2+FN";
        }
        return "M1";
    }

    function shortLayerName() {
        return (state.profile === "linux" ? "LIN" : "WIN") + " / " + modeName(state.mode);
    }

    function pad2(value) {
        return value < 10 ? "0" + value : String(value);
    }

    function repeatText(text, count) {
        var out = "";
        for (var i = 0; i < count; i += 1) {
            out += text;
        }
        return out;
    }

    function positionLabel(index) {
        var pos = M.physicalPos(index);
        return "r" + (pos.row + 1) + "c" + (pos.col + 1);
    }

    function safeStorageGet() {
        try {
            return window.localStorage.getItem(STORAGE_KEY);
        } catch (err) {
            return null;
        }
    }

    function safeStorageSet(value) {
        try {
            window.localStorage.setItem(STORAGE_KEY, value);
        } catch (err) {
            /* file:// or privacy mode: coverage simply stays in memory */
        }
    }

    function loadCoverage() {
        var result = {};
        var raw = safeStorageGet();
        if (!raw) {
            return result;
        }

        try {
            var parsed = JSON.parse(raw);
            Object.keys(parsed).forEach(function (layerId) {
                if (!M.layers[layerId] || !Array.isArray(parsed[layerId])) {
                    return;
                }
                var set = new Set();
                parsed[layerId].forEach(function (value) {
                    if (typeof value === "number" && value >= 0 && value < 16 && Math.floor(value) === value) {
                        set.add(value);
                    }
                });
                result[layerId] = set;
            });
        } catch (err) {
            return {};
        }

        return result;
    }

    function saveCoverage() {
        var plain = {};
        Object.keys(state.coverage).forEach(function (layerId) {
            plain[layerId] = Array.from(state.coverage[layerId]);
        });
        safeStorageSet(JSON.stringify(plain));
    }

    function coverageFor(layerId) {
        var coverage = state.directCapture ? state.directCoverage : state.coverage;
        return coverage[layerId] || new Set();
    }

    function resetInput() {
        state.directReport = null;
        state.lastChord = null;
        state.lastEvent = null;
        state.lastResult = null;
        state.live = false;
        state.matchedIndices = [];
        pressed.clear();
        modifierCandidate = null;
    }

    function renderSeg(container, options, active, onPick) {
        container.textContent = "";

        options.forEach(function (option) {
            var button = document.createElement("button");
            button.type = "button";
            button.className = "seg-btn";
            button.dataset.value = option.id;
            button.dataset.ui = "";
            button.setAttribute("aria-pressed", String(option.id === active));

            var mark = el("span", "seg-mark", option.id === active ? "[>]" : "[ ]");
            mark.setAttribute("aria-hidden", "true");
            button.appendChild(mark);
            button.appendChild(document.createTextNode(" " + option.label));

            button.addEventListener("click", function (event) {
                onPick(option.id);
                if (event.detail > 0) {
                    focusReadout();
                }
            });

            container.appendChild(button);
        });
    }

    function renderControls() {
        renderSeg(els.profileSeg, PROFILE_OPTIONS, state.profile, function (value) {
            applyLayer(value, state.mode);
        });
        renderSeg(els.modeSeg, MODE_OPTIONS, state.mode, function (value) {
            applyLayer(state.profile, value);
        });
        renderSeg(els.viewSeg, VIEW_OPTIONS, state.view, function (value) {
            state.view = value;
            renderControls();
            renderGrid();
            renderDetail();
        });
        renderSeg(els.orderSeg, ORDER_OPTIONS, state.order, function (value) {
            state.order = value;
            renderControls();
            renderGrid();
            renderDetail();
        });

        var layer = currentLayerMeta();
        els.layerNote.textContent = layer.role;
        els.orderNote.textContent = state.order === "physical"
            ? "PHYSICAL VIEW \u00b7 VIA MAPPING \u00b7 TOP ROW = MATRIX ROWS 0-3"
            : "MATRIX VIEW \u00b7 QMK LAYOUT ORDER \u00b7 ROW-MAJOR";
    }

    function renderGrid() {
        var layerId = currentLayerId();
        var layer = M.layers[layerId];
        var order = state.order === "physical"
            ? M.physicalOrder
            : Array.from({ length: 16 }, function (_, index) { return index; });

        els.keyGrid.textContent = "";

        order.forEach(function (index, visualIndex) {
            var rawEntry = layer.keys[index];
            var resolved = M.resolveEntry(layerId, index);
            var shown = resolved.entry;
            var matrix = M.matrixFor(index);
            var pos = {
                row: Math.floor(visualIndex / 4),
                col: visualIndex % 4
            };
            var posLabel = (state.order === "physical" ? "P" : "Q") + (pos.row + 1) + "," + (pos.col + 1);

            var button = document.createElement("button");
            button.type = "button";
            button.className = "key key--" + shown.kind;
            button.dataset.index = String(index);
            button.dataset.ui = "";
            if (resolved.transparent) {
                button.classList.add("key--transparent");
            }
            if (rawEntry.warn || shown.warn) {
                button.classList.add("key--warn");
            }
            if (state.view === "wiring") {
                button.classList.add("key--wire");
            }

            var meta = el("span", "key-meta");
            var posWrap = el("span", "key-pos");
            var marker = el("span", "key-marker", "[ ]");
            posWrap.appendChild(marker);
            meta.appendChild(posWrap);
            if (state.view === "wiring") {
                posWrap.appendChild(el("span", "key-pos-text", posLabel));
                meta.appendChild(el("span", "key-matrix", "m" + matrix.row + "," + matrix.col));
            }

            var label = el("span", "key-label");
            if (state.view === "wiring") {
                label.textContent = M.rowPins[matrix.row] + " / " + M.colPins[matrix.col];
            } else {
                if (rawEntry.warn || shown.warn) {
                    label.appendChild(el("span", "key-warn", "!"));
                    label.appendChild(document.createTextNode(" "));
                }
                label.appendChild(document.createTextNode((resolved.transparent ? "-> " : "") + shown.label));
            }

            button.appendChild(meta);
            button.appendChild(label);
            if (state.view === "wiring") {
                button.appendChild(el("span", "key-code", "R" + matrix.row + " / C" + matrix.col + " / " + M.diode));
            }
            button.title = shown.note;
            button.setAttribute("aria-label",
                posLabel + " matrix " + matrix.row + "," + matrix.col + " " + shown.label + " " + rawEntry.raw);

            button.addEventListener("click", function (event) {
                state.selectedIndex = index;
                renderDetail();
                updateGridHighlights();
                if (event.detail > 0) {
                    focusReadout();
                }
            });

            els.keyGrid.appendChild(button);
        });

        updateGridHighlights();
    }

    function updateGridHighlights() {
        var layerId = currentLayerId();
        var tested = coverageFor(layerId);
        var keys = els.keyGrid.querySelectorAll(".key");

        keys.forEach(function (button) {
            var index = Number(button.dataset.index);
            var isSelected = index === state.selectedIndex;
            var isMatched = state.matchedIndices.indexOf(index) !== -1;
            var isTested = tested.has(index);
            var marker = button.querySelector(".key-marker");

            button.classList.toggle("is-selected", isSelected);
            button.classList.toggle("is-match", isMatched);
            button.dataset.tested = isTested ? "true" : "false";
            button.setAttribute("aria-current", isSelected ? "true" : "false");

            if (!marker) {
                return;
            }

            marker.className = "key-marker";
            if (isMatched) {
                marker.textContent = "[OK]";
                marker.classList.add("key-marker--match");
            } else if (isSelected) {
                marker.textContent = "[>]";
            } else if (isTested) {
                marker.textContent = "[.]";
            } else {
                marker.textContent = state.view === "wiring" ? "[ ]" : "";
            }
        });
    }

    function renderDetail() {
        var layerId = currentLayerId();
        var layer = M.layers[layerId];
        var index = state.selectedIndex;
        var rawEntry = layer.keys[index];
        var resolved = M.resolveEntry(layerId, index);
        var entry = resolved.entry;
        var matrix = M.matrixFor(index);
        var phys = M.physicalPos(index);
        var isTested = coverageFor(layerId).has(index);

        els.detail.textContent = "";

        var head = el("div", "detail-head");
        var pos = el("span", "detail-pos",
            "P" + (phys.row + 1) + "," + (phys.col + 1) +
            " \u00b7 Q" + (matrix.row + 1) + "," + (matrix.col + 1) +
            " \u00b7 m" + matrix.row + "," + matrix.col);
        var flags = el("span", "detail-flags");

        if (resolved.transparent) {
            flags.appendChild(el("span", "detail-flag", "TRNS"));
        }
        if (entry.kind === "silent") {
            flags.appendChild(el("span", "detail-flag", "SILENT"));
        }
        if (entry.kind === "layer") {
            flags.appendChild(el("span", "detail-flag", "LAYER"));
        }
        if (isTested) {
            flags.appendChild(el("span", "detail-flag detail-flag--tested", "TESTED"));
        }
        if (rawEntry.warn || entry.warn) {
            flags.appendChild(el("span", "detail-flag detail-flag--warn", "WARN"));
        }

        head.appendChild(pos);
        head.appendChild(flags);
        els.detail.appendChild(head);

        var rows = el("div", "detail-rows");
        addDetailRow(rows, "KEYCAP", M.keycapFor(index), false);
        addDetailRow(rows, "RAW", rawEntry.raw, false);
        addDetailRow(rows, "OUT", resolved.transparent
            ? entry.label + " \u00b7 VIA " + M.layerShort(resolved.via)
            : entry.label, true);
        addDetailRow(rows, "PINS", "R:" + M.rowPins[matrix.row] + " \u00b7 C:" + M.colPins[matrix.col] + " \u00b7 " + M.diode, false);

        if (entry.action) {
            addDetailRow(rows, "ACTION", entry.action, false);
        }
        els.detail.appendChild(rows);

        var note = entry.note;
        if (resolved.transparent) {
            note = "Transparent in " + M.layerShort(layerId) + "; resolves via " +
                M.layerShort(resolved.via) + ". " + note;
        }
        var noteNode = el("div", "detail-note" + ((rawEntry.warn || entry.warn) ? " detail-note--warn" : ""), note);
        els.detail.appendChild(noteNode);
    }

    function addDetailRow(container, label, value, strong) {
        container.appendChild(el("span", "detail-key", label));
        container.appendChild(el("span", "detail-val" + (strong ? " detail-val--strong" : ""), value));
    }

    function isModifierCode(code) {
        return Object.prototype.hasOwnProperty.call(MOD_KEYS, code);
    }

    function keyNameFromCode(code) {
        if (!code) {
            return "";
        }
        if (KEY_NAMES[code]) {
            return KEY_NAMES[code];
        }
        if (/^Key[A-Z]$/.test(code)) {
            return code.slice(3);
        }
        if (/^Digit[0-9]$/.test(code)) {
            return code.slice(5);
        }
        if (/^F[0-9]+$/.test(code)) {
            return code;
        }
        return code
            .replace(/^Numpad/, "NUM ")
            .replace(/Left$/, "")
            .replace(/Right$/, "")
            .toUpperCase();
    }

    function chordText(chord) {
        if (!chord) {
            return "\u2014";
        }
        if (chord.mouse !== undefined && chord.mouse !== null) {
            return chord.mouse === 2 ? "MOUSE BTN2" : "MOUSE BTN1";
        }

        var parts = [];
        if (chord.ctrl) {
            parts.push("CTRL");
        }
        if (chord.alt) {
            parts.push("ALT");
        }
        if (chord.shift) {
            parts.push("SHIFT");
        }
        if (chord.gui) {
            parts.push("WIN");
        }
        if (chord.code && !isModifierCode(chord.code)) {
            parts.push(keyNameFromCode(chord.code));
        }
        return parts.length ? parts.join("+") : "\u2014";
    }

    function chordTokens(chord) {
        var tokens = [];

        if (chord.mouse !== undefined && chord.mouse !== null) {
            tokens.push({
                text: chord.mouse === 2 ? "MOUSE BTN2" : "MOUSE BTN1",
                className: "chord-mouse"
            });
            return tokens;
        }

        if (chord.ctrl) {
            tokens.push({ text: "CTRL", className: "chord-mod" });
        }
        if (chord.alt) {
            tokens.push({ text: "ALT", className: "chord-mod" });
        }
        if (chord.shift) {
            tokens.push({ text: "SHIFT", className: "chord-mod" });
        }
        if (chord.gui) {
            tokens.push({ text: "WIN", className: "chord-mod" });
        }
        if (chord.code && !isModifierCode(chord.code)) {
            tokens.push({ text: keyNameFromCode(chord.code), className: "chord-key" });
        }
        return tokens;
    }

    function chordFromEvent(event) {
        return {
            ctrl: !!event.ctrlKey,
            alt: !!event.altKey,
            shift: !!event.shiftKey,
            gui: !!event.metaKey,
            code: event.code || null
        };
    }

    function snapshot(event) {
        return {
            code: event.code || "?",
            key: event.key || "?",
            keyCode: typeof event.keyCode === "number" ? event.keyCode : 0,
            repeat: !!event.repeat
        };
    }

    function syncPressedFromEvent(event) {
        var modifiers = [
            ["ctrlKey", "ControlLeft"],
            ["altKey", "AltLeft"],
            ["shiftKey", "ShiftLeft"],
            ["metaKey", "MetaLeft"]
        ];
        modifiers.forEach(function (pair) {
            if (event[pair[0]]) {
                pressed.add(pair[1]);
            } else {
                pressed.delete(pair[1]);
            }
        });
    }

    function displayEventKey(key) {
        if (key === " ") {
            return "SPACE";
        }
        if (key === "Dead") {
            return "DEAD";
        }
        return key;
    }

    function renderCurrent() {
        if (state.directCapture) {
            var report = state.directReport;
            els.readoutState.textContent = report ? (report.pressed ? "PRESSED" : "RELEASED") : "READY";
            els.readoutState.dataset.state = report && report.pressed ? "live" : "ready";
            els.readoutMeta.textContent = "";
            els.chord.textContent = report ? report.label : "PRESS A KEY ON THE PAD";
            els.eventLine.textContent = report
                ? "Keycap " + M.keycapFor(report.index) + " · default mapping · QMK 0x" + report.keycode
                : "";
            return;
        }

        var chord = state.lastChord;
        var stateText = "IDLE";
        var stateValue = "idle";
        var meta = "CLICK TO ARM";

        els.chord.textContent = "";
        els.chord.appendChild(el("span", "prompt", ">"));

        if (!chord) {
            if (state.armed) {
                stateText = "READY";
                stateValue = "ready";
                meta = "PRESS A KEY ON THE PAD";
            }
            els.chord.appendChild(el("span", "idle-text", "AWAITING INPUT"));
            els.chord.appendChild(el("span", "cursor", "\u2588"));
        } else {
            var tokens = chordTokens(chord);
            tokens.forEach(function (token, index) {
                if (index > 0) {
                    els.chord.appendChild(el("span", "chord-op", "+"));
                }
                els.chord.appendChild(el("span", token.className, token.text));
            });

            if (state.live) {
                stateText = "LIVE";
                stateValue = "live";
                meta = chord.mouse !== undefined && chord.mouse !== null ? "HID MOUSE" : "HID KEYBOARD";
                els.chord.appendChild(el("span", "cursor", "\u2588"));
            } else {
                stateText = "LAST";
                stateValue = "last";
                meta = "RELEASED";
            }
        }

        els.readoutState.textContent = stateText;
        els.readoutState.dataset.state = stateValue;
        els.readoutMeta.textContent = meta;

        if (!state.lastEvent) {
            els.eventLine.textContent = "code=\u2014 key=\u2014 keyCode=\u2014 repeat=\u2014";
        } else {
            els.eventLine.textContent = "code=" + state.lastEvent.code +
                " key=" + displayEventKey(state.lastEvent.key) +
                " keyCode=" + state.lastEvent.keyCode +
                " repeat=" + (state.lastEvent.repeat ? "yes" : "no");
        }
    }

    function renderVerdict() {
        var result = state.lastResult;
        var tone = "idle";
        var tag = "[ ]";
        var text = "NO INPUT YET";
        var target = "SELECT A LAYER, THEN PRESS A KEY";

        if (result && result.type === "direct") {
            tone = "direct";
            tag = "[HID]";
            text = "KEY CAPTURED";
            var captured = result.matches[0];
            target = M.layerShort(captured.layerId) + " · " + positionLabel(captured.index) + " · QMK 0x" + result.keycode;
        } else if (state.directCapture) {
            text = "READY FOR WEBHID INPUT";
            target = "PRESS A KEY ON THE CONNECTED PAD";
        } else if (result && result.type === "match") {
            tone = "match";
            tag = "[OK]";
            text = "MATCH";
            var match = result.matches[0];
            var matrix = M.matrixFor(match.index);
            target = positionLabel(match.index) + " \u00b7 m" + matrix.row + "," + matrix.col + " \u00b7 " + match.entry.raw;
            if (result.matches.length > 1) {
                target += " [+" + (result.matches.length - 1) + "]";
            }
        } else if (result && result.type === "other") {
            tone = "other";
            tag = "[!]";
            text = "OTHER LAYER";

            var names = [];
            result.matches.forEach(function (item) {
                var name = M.layerShort(item.layerId);
                if (names.indexOf(name) === -1) {
                    names.push(name);
                }
            });
            if (names.length > 3) {
                names = names.slice(0, 3).concat("+" + (names.length - 3));
            }
            var first = result.matches[0];
            target = names.join(", ") + " \u00b7 " + positionLabel(first.index);
        } else if (result && result.type === "unmapped") {
            tone = "unmapped";
            tag = "[X]";
            text = "NOT IN MAP";
            target = "NO LAYER BINDS THIS CHORD";
        } else if (result && result.type === "cas") {
            tone = "cas";
            tag = "[CAS]";
            text = "CAS OUTPUT";
            target = "CTRL+ALT+SHIFT DIGIT 1-6 \u00b7 LIKELY ARMED CAS";
        }

        els.verdict.textContent = "";
        els.verdict.className = "verdict verdict--" + tone;
        els.verdict.appendChild(el("span", "verdict-tag", tag));
        els.verdict.appendChild(el("span", "verdict-text", text));
        els.verdict.appendChild(el("span", "verdict-target", target));
    }

    function renderMods() {
        var definitions = [
            { label: "CTRL", code: "ControlLeft" },
            { label: "ALT", code: "AltLeft" },
            { label: "SHIFT", code: "ShiftLeft" },
            { label: "WIN", code: "MetaLeft" }
        ];

        els.mods.textContent = "";
        definitions.forEach(function (definition) {
            var on = pressed.has(definition.code) || pressed.has(definition.code.replace("Left", "Right"));
            var node = el("span", "mod", "[" + (on ? "x" : " ") + "] " + definition.label);
            node.dataset.on = on ? "true" : "false";
            els.mods.appendChild(node);
        });
    }

    function renderHistory() {
        els.history.textContent = "";

        if (!state.history.length) {
            els.history.appendChild(el("div", "history-empty", "NO EVENTS YET \u2014 PRESS A KEY ON THE PAD."));
            return;
        }

        state.history.forEach(function (item) {
            var result = item.result;
            var tone = result.type;
            var status = tone === "match" ? "OK" : tone === "other" ? "LAYER" : tone === "cas" ? "CAS" : tone === "direct" ? "HID" : "NONE";
            var primary = result.matches && result.matches.length ? result.matches[0] : null;
            var row;

            if (primary) {
                row = document.createElement("button");
                row.type = "button";
                row.className = "history-row";
                row.dataset.ui = "";
                row.title = "Inspect " + M.layerShort(primary.layerId) + " " + positionLabel(primary.index);
                row.addEventListener("click", function () {
                    inspectMatch(primary);
                });
            } else {
                row = el("div", "history-row");
            }

            var time = new Date(item.at);
            var timeText = pad2(time.getHours()) + ":" + pad2(time.getMinutes()) + ":" + pad2(time.getSeconds());
            row.appendChild(el("span", "history-time", timeText));
            row.appendChild(el("span", "history-chord", (tone === "direct" ? item.chord : chordText(item.chord))));
            row.appendChild(el("span", "history-state history-state--" + tone, status));

            var target = "\u2014";
            if (primary) {
                var prefix = (result.type === "other" || result.type === "direct") ? M.layerShort(primary.layerId) + " " : "";
                target = prefix + positionLabel(primary.index);
            }
            row.appendChild(el("span", "history-target", target));

            els.history.appendChild(row);
        });
    }

    function capturableFor(layerId) {
        var capturable = [];
        var directions = 0;

        for (var index = 0; index < 16; index += 1) {
            var entry = M.resolveEntry(layerId, index).entry;
            if (state.directCapture || entry.kind === "key") {
                capturable.push(index);
            } else if (entry.kind === "mousebtn" && state.mouseCapture) {
                capturable.push(index);
            } else if (entry.kind === "mouse") {
                directions += 1;
            }
        }

        return {
            capturable: capturable,
            directions: directions
        };
    }

    function renderCoverage() {
        var layerId = currentLayerId();
        var info = capturableFor(layerId);
        var tested = coverageFor(layerId);
        var covered = info.capturable.filter(function (index) {
            return tested.has(index);
        }).length;
        var total = info.capturable.length;
        var filled = total ? Math.round((covered / total) * COVERAGE_WIDTH) : 0;

        els.coverageBar.textContent = "[" +
            repeatText("\u2588", filled) +
            repeatText("\u2591", COVERAGE_WIDTH - filled) + "]";
        els.coverageText.textContent = covered + " / " + total;

        var notCaptured = 16 - total;
        els.coverageNote.textContent = state.directCapture
            ? "PHYSICAL KEYS CAPTURED THIS SESSION"
            : "NOT CAPTURED " + notCaptured + " · TESTABLE " + total +
                (info.directions ? " · MOUSE DIR " + info.directions : "") +
                (state.mouseCapture ? " · MOUSE ON" : " · MOUSE OFF");

        els.mouseBtn.hidden = state.directCapture;
        els.mouseBtn.textContent = (state.mouseCapture ? "[x]" : "[ ]") + " MOUSE BTN";
        els.mouseBtn.setAttribute("aria-pressed", String(state.mouseCapture));
        els.readout.classList.toggle("is-mouse-armed", state.mouseCapture);
    }

    function selectNextUntested() {
        var layerId = currentLayerId();
        var info = capturableFor(layerId);
        var tested = coverageFor(layerId);
        var next = null;

        M.physicalOrder.some(function (index) {
            if (info.capturable.indexOf(index) !== -1 && !tested.has(index)) {
                next = index;
                return true;
            }
            return false;
        });

        if (next === null) {
            return;
        }

        state.selectedIndex = next;
        renderDetail();
        updateGridHighlights();
    }

    function renderStatus() {
        var ok = 0;
        var other = 0;
        var cas = 0;
        var none = 0;
        var direct = 0;

        state.history.forEach(function (item) {
            if (item.result.type === "match") {
                ok += 1;
            } else if (item.result.type === "other") {
                other += 1;
            } else if (item.result.type === "cas") {
                cas += 1;
            } else if (item.result.type === "direct") {
                direct += 1;
            } else {
                none += 1;
            }
        });

        var status = state.directCapture ? "WEBHID" : pressed.size > 0 ? "LIVE" : state.armed ? "ARMED" : "IDLE";
        els.statusState.textContent = status;
        els.statusState.dataset.state = status.toLowerCase();
        els.statusLayer.textContent = shortLayerName();
        els.statusCounts.toggleAttribute("data-capture-count", state.directCapture);
        els.statusCounts.textContent = state.directCapture
            ? direct + (direct === 1 ? " capture" : " captures")
            : "OK " + pad2(ok) + " · LAYER " + pad2(other) + " · CAS " + pad2(cas) + " · NONE " + pad2(none);
        els.statusLock.hidden = state.directCapture;
        els.statusLock.textContent = state.locked ? "LOCK ON" : "LOCK OFF";
        els.statusLock.classList.toggle("status-lock-on", state.locked);
    }

    function renderAfterInput() {
        renderCurrent();
        renderVerdict();
        renderMods();
        renderDetail();
        renderHistory();
        renderCoverage();
        renderStatus();
        updateGridHighlights();
    }

    function renderAll() {
        updateLockButton();
        updateLayerHeader();
        renderControls();
        renderGrid();
        renderDetail();
        renderCurrent();
        renderVerdict();
        renderMods();
        renderHistory();
        renderCoverage();
        renderStatus();
    }

    function applyLayer(profile, mode) {
        state.profile = profile;
        state.mode = mode;
        resetInput();
        renderAll();
    }

    function inspectMatch(match) {
        var meta = M.layers[match.layerId];
        if (!meta) {
            return;
        }
        state.profile = meta.profile;
        state.mode = meta.mode;
        state.selectedIndex = match.index;
        resetInput();
        renderAll();
        focusReadout();
    }

    function chordEquals(actual, expected) {
        return !!actual.ctrl === !!expected.ctrl &&
            !!actual.alt === !!expected.alt &&
            !!actual.shift === !!expected.shift &&
            !!actual.gui === !!expected.gui &&
            actual.code === expected.code;
    }

    function classifyMatches(matches) {
        var layerId = currentLayerId();
        var current = matches.filter(function (match) {
            return match.layerId === layerId;
        });

        if (current.length) {
            return { type: "match", matches: current };
        }
        if (matches.length) {
            return { type: "other", matches: matches };
        }
        return { type: "unmapped", matches: [] };
    }

    function isCasOutput(chord) {
        return !!chord.ctrl && !!chord.alt && !!chord.shift && /^Digit[1-6]$/.test(chord.code || "");
    }

    function evaluateChord(chord) {
        var matches = [];

        M.layerOrder.forEach(function (layerId) {
            for (var index = 0; index < 16; index += 1) {
                var entry = M.resolveEntry(layerId, index).entry;
                if (entry.kind === "key" && entry.chord && chordEquals(chord, entry.chord)) {
                    matches.push({
                        layerId: layerId,
                        index: index,
                        entry: entry
                    });
                }
            }
        });

        var result = classifyMatches(matches);
        if (result.type === "unmapped" && isCasOutput(chord)) {
            return { type: "cas", matches: [] };
        }
        return result;
    }

    function evaluateMouseButton(button) {
        var matches = [];

        M.layerOrder.forEach(function (layerId) {
            for (var index = 0; index < 16; index += 1) {
                var entry = M.resolveEntry(layerId, index).entry;
                if (entry.kind === "mousebtn" && entry.button === button) {
                    matches.push({
                        layerId: layerId,
                        index: index,
                        entry: entry
                    });
                }
            }
        });

        return classifyMatches(matches);
    }

    function handleResult(result, chord, eventInfo, live) {
        state.armed = true;
        state.lastChord = chord;
        state.lastEvent = eventInfo;
        state.lastResult = result;
        state.live = live;
        state.matchedIndices = [];

        if (result.type === "match" || result.type === "direct") {
            var coverage = state.directCapture ? state.directCoverage : state.coverage;
            state.selectedIndex = result.matches[0].index;
            result.matches.forEach(function (match) {
                if (state.matchedIndices.indexOf(match.index) === -1) {
                    state.matchedIndices.push(match.index);
                }
                if (!coverage[match.layerId]) {
                    coverage[match.layerId] = new Set();
                }
                coverage[match.layerId].add(match.index);
            });
            if (!state.directCapture) {
                saveCoverage();
            }
        }

        state.history.unshift({
            at: new Date(),
            chord: chord,
            result: result,
            eventInfo: eventInfo
        });
        if (state.history.length > MAX_HISTORY) {
            state.history.length = MAX_HISTORY;
        }

        renderAfterInput();
    }

    function focusReadout() {
        state.armed = true;
        try {
            els.readout.focus({ preventScroll: true });
        } catch (err) {
            els.readout.focus();
        }
        renderCurrent();
        renderStatus();
    }

    function onKeyDown(event) {
        if (state.directCapture) {
            return;
        }
        if (els.helpDialog.open) {
            return;
        }
        if (event.key === "Tab" && !event.altKey && !event.ctrlKey && !event.metaKey) {
            return;
        }
        if (event.key === "F5" || event.key === "F11" || event.key === "F12") {
            return;
        }
        if ((event.key === "Enter" || event.key === " ") &&
            event.target && event.target.closest &&
            event.target.closest("button, a, input, select, textarea")) {
            return;
        }
        if (event.isComposing) {
            return;
        }

        event.preventDefault();
        state.armed = true;
        pressed.add(event.code);
        syncPressedFromEvent(event);

        var chord = chordFromEvent(event);
        var modifier = isModifierCode(event.code);

        if (modifier) {
            if (!event.repeat) {
                modifierCandidate = {
                    code: event.code,
                    chord: chord,
                    event: snapshot(event),
                    canceled: false
                };
            }
            state.lastChord = chord;
            state.lastEvent = snapshot(event);
            state.live = true;
            renderCurrent();
            renderMods();
            renderStatus();
            return;
        }

        modifierCandidate = null;

        if (event.repeat) {
            state.lastChord = chord;
            state.lastEvent = snapshot(event);
            state.live = true;
            renderCurrent();
            renderMods();
            renderStatus();
            return;
        }

        handleResult(evaluateChord(chord), chord, snapshot(event), true);
    }

    function onKeyUp(event) {
        if (state.directCapture) {
            return;
        }
        if (els.helpDialog.open) {
            return;
        }

        pressed.delete(event.code);
        syncPressedFromEvent(event);

        if (isModifierCode(event.code) && modifierCandidate && modifierCandidate.code === event.code) {
            var candidate = modifierCandidate;
            modifierCandidate = null;
            if (!candidate.canceled && pressed.size === 0) {
                handleResult(evaluateChord(candidate.chord), candidate.chord, candidate.event, false);
            }
        }

        if (pressed.size === 0) {
            state.live = false;
        }

        renderCurrent();
        renderMods();
        renderStatus();
    }

    function onWindowBlur() {
        pressed.clear();
        modifierCandidate = null;
        state.live = false;
        renderCurrent();
        renderMods();
        renderStatus();
    }

    function handleReadoutPointer(event) {
        if (state.directCapture) {
            return;
        }
        if (event.button !== 0 && event.button !== 2) {
            return;
        }

        if (!state.mouseCapture || !state.armed) {
            focusReadout();
            return;
        }

        event.preventDefault();
        focusReadout();

        var label = event.button === 2 ? "RIGHT" : "LEFT";
        var chord = {
            ctrl: false,
            alt: false,
            shift: false,
            gui: false,
            code: "Mouse" + event.button,
            mouse: event.button
        };
        var eventInfo = {
            code: "Mouse" + event.button,
            key: label,
            keyCode: event.button,
            repeat: false
        };

        handleResult(evaluateMouseButton(event.button), chord, eventInfo, false);
    }

    function toggleMouseCapture() {
        state.mouseCapture = !state.mouseCapture;
        renderCurrent();
        renderCoverage();
        renderStatus();
    }

    function clearLog() {
        state.history = [];
        resetInput();
        renderAfterInput();
    }

    function resetCoverage() {
        var layerId = currentLayerId();
        coverageFor(layerId).clear();
        if (!state.directCapture) {
            saveCoverage();
        }
        renderDetail();
        renderCoverage();
        updateGridHighlights();
    }

    function updateLockButton() {
        els.lockBtn.hidden = state.directCapture;
        if (state.directCapture) {
            return;
        }
        var supported = !!(navigator.keyboard && typeof navigator.keyboard.lock === "function");

        if (!supported) {
            els.lockBtn.textContent = "[ NO KEY LOCK ]";
            els.lockBtn.disabled = true;
            els.lockBtn.title = "Keyboard Lock is not available in this browser. Chrome or Edge is required.";
            return;
        }

        els.lockBtn.disabled = false;
        els.lockBtn.textContent = state.locked ? "[ UNLOCK ]" : "[ KEY LOCK ]";
        els.lockBtn.title = "Fullscreen + Keyboard Lock captures Alt+Tab and Win shortcuts (Chrome/Edge).";
    }

    function toggleLock() {
        if (lockResetTimer) {
            window.clearTimeout(lockResetTimer);
            lockResetTimer = null;
        }

        if (state.locked) {
            if (document.fullscreenElement) {
                document.exitFullscreen().catch(function () {});
            }
            if (navigator.keyboard && navigator.keyboard.unlock) {
                try {
                    navigator.keyboard.unlock();
                } catch (err) {
                    /* ignore */
                }
            }
            state.locked = false;
            updateLockButton();
            renderStatus();
            return;
        }

        var root = document.documentElement;

        root.requestFullscreen()
            .then(function () {
                if (navigator.keyboard && navigator.keyboard.lock) {
                    return navigator.keyboard.lock();
                }
                return null;
            })
            .then(function () {
                state.locked = true;
                updateLockButton();
                renderStatus();
            })
            .catch(function (err) {
                state.locked = !!document.fullscreenElement;
                els.lockBtn.textContent = "[ LOCK FAILED ]";
                lockResetTimer = window.setTimeout(function () {
                    lockResetTimer = null;
                    updateLockButton();
                }, 1600);
                window.console.warn("Keyboard lock failed:", err);
            });
    }

    function openHelp() {
        pressed.clear();
        modifierCandidate = null;
        state.live = false;
        renderCurrent();
        renderMods();
        renderStatus();
        els.helpDialog.showModal();
        els.closeHelpBtn.focus();
    }

    function closeHelp() {
        els.helpDialog.close();
    }

    function cacheElements() {
        els.profileSeg = byId("profileSeg");
        els.modeSeg = byId("modeSeg");
        els.viewSeg = byId("viewSeg");
        els.orderSeg = byId("orderSeg");
        els.layerNote = byId("layerNote");
        els.orderNote = byId("orderNote");
        els.keyGrid = byId("keyGrid");
        els.detail = byId("detail");
        els.currentLayer = byId("currentLayer");
        els.currentFw = byId("currentFw");
        els.lockBtn = byId("lockBtn");
        els.readout = byId("readout");
        els.readoutState = byId("readoutState");
        els.readoutMeta = byId("readoutMeta");
        els.chord = byId("chord");
        els.eventLine = byId("eventLine");
        els.verdict = byId("verdict");
        els.mods = byId("mods");
        els.history = byId("history");
        els.clearBtn = byId("clearBtn");
        els.nextBtn = byId("nextBtn");
        els.resetCoverageBtn = byId("resetCoverageBtn");
        els.mouseBtn = byId("mouseBtn");
        els.coverageBar = byId("coverageBar");
        els.coverageText = byId("coverageText");
        els.coverageNote = byId("coverageNote");
        els.statusState = byId("statusState");
        els.statusLayer = byId("statusLayer");
        els.statusCounts = byId("statusCounts");
        els.statusLock = byId("statusLock");
        els.helpBtn = byId("helpBtn");
        els.helpDialog = byId("helpDialog");
        els.closeHelpBtn = byId("closeHelpBtn");
    }

    function updateLayerHeader() {
        var layer = currentLayerMeta();
        els.currentLayer.textContent = profileName(state.profile) + " / " + modeName(state.mode);
        els.currentFw.textContent = layer.fw;
    }

    function bindEvents() {
        els.helpBtn.addEventListener("click", openHelp);
        els.closeHelpBtn.addEventListener("click", closeHelp);
        els.helpDialog.addEventListener("click", function (event) {
            if (event.target === els.helpDialog) {
                closeHelp();
            }
        });
        els.helpDialog.addEventListener("close", function () {
            els.readout.focus({ preventScroll: true });
        });

        els.clearBtn.addEventListener("click", clearLog);
        els.nextBtn.addEventListener("click", selectNextUntested);
        els.resetCoverageBtn.addEventListener("click", resetCoverage);
        els.mouseBtn.addEventListener("click", toggleMouseCapture);
        els.lockBtn.addEventListener("click", toggleLock);

        els.readout.addEventListener("pointerdown", handleReadoutPointer);
        els.readout.addEventListener("contextmenu", function (event) {
            if (state.mouseCapture) {
                event.preventDefault();
            }
        });
        els.readout.addEventListener("focus", function () {
            state.armed = true;
            renderCurrent();
            renderStatus();
        });

        window.addEventListener("keydown", onKeyDown, true);
        window.addEventListener("keyup", onKeyUp, true);
        window.addEventListener("blur", onWindowBlur);

        document.addEventListener("fullscreenchange", function () {
            state.locked = !!document.fullscreenElement;
            if (!state.locked && navigator.keyboard && navigator.keyboard.unlock) {
                try {
                    navigator.keyboard.unlock();
                } catch (err) {
                    /* ignore */
                }
            }
            updateLockButton();
            renderStatus();
        });
    }

    function init() {
        cacheElements();
        bindEvents();
        renderAll();
    }

    document.addEventListener("pico-capture-state", function (event) {
        state.directCapture = event.detail;
        state.directCoverage = {};
        resetInput();
        renderAll();
    });

    document.addEventListener("pico-capture-report", function (event) {
        var report = event.detail;
        var layer = M.layers[M.layerOrder[report.layer]];
        if (!layer) {
            return;
        }
        if (report.index === undefined && state.profile === layer.profile && state.mode === layer.mode) {
            return;
        }
        var layerChanged = state.profile !== layer.profile || state.mode !== layer.mode;
        state.profile = layer.profile;
        state.mode = layer.mode;
        if (report.index !== undefined) {
            state.directReport = report;
            var modifier = {
                "00e0": "ControlLeft", "00e1": "ShiftLeft", "00e2": "AltLeft", "00e3": "MetaLeft",
                "00e4": "ControlRight", "00e5": "ShiftRight", "00e6": "AltRight", "00e7": "MetaRight"
            }[report.keycode];
            if (modifier && report.pressed) {
                pressed.add(modifier);
            } else if (modifier) {
                pressed.delete(modifier);
            }
            if (report.pressed) {
                var entry = M.resolveEntry(layer.id, report.index).entry;
                handleResult({
                    type: "direct",
                    keycode: report.keycode,
                    matches: [{ layerId: layer.id, index: report.index, entry: entry }]
                }, report.label, null, true);
            } else {
                state.live = false;
                renderAfterInput();
            }
            if (!layerChanged) {
                return;
            }
        }
        renderAll();
    });

    init();
})();
