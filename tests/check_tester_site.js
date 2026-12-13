#!/usr/bin/env node
/*
 * Cross-check the static tester data against the firmware mapping and via.json.
 * Run through tests/test_tester_site.sh so the site cannot silently drift.
 */
"use strict";

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var root = path.resolve(process.argv[2] || path.join(__dirname, ".."));
var headerPath = path.join(root, "firmware", "keyboards", "pico_4x4", "profile_switching.h");
var viaPath = path.join(root, "firmware", "keyboards", "pico_4x4", "via.json");

global.window = {};
require(path.join(root, "tester", "keymap.js"));

var M = global.window.PICO_MAP;
var header = fs.readFileSync(headerPath, "utf8");
var via = JSON.parse(fs.readFileSync(viaPath, "utf8"));

assert.ok(M, "PICO_MAP was not exported");
assert.strictEqual(M.layerOrder.length, 7, "expected seven firmware layers");

var expectedLayerFor = {
    "win:m1": "win-m1",
    "win:m2": "win-m2",
    "win:fn1": "win-fn",
    "win:fn2": "win-m2-fn",
    "linux:m1": "linux-m1",
    "linux:m2": "linux-m2",
    "linux:fn1": "linux-fn",
    "linux:fn2": "linux-fn"
};

Object.keys(expectedLayerFor).forEach(function (key) {
    var parts = key.split(":");
    assert.strictEqual(M.layerFor(parts[0], parts[1]), expectedLayerFor[key], key);
});

var rawTokens = new Set();

M.layerOrder.forEach(function (layerId) {
    var layer = M.layers[layerId];
    assert.ok(layer, "missing layer " + layerId);
    assert.strictEqual(layer.keys.length, 16, layerId + " must have 16 keys");
    layer.keys.forEach(function (entry) {
        assert.ok(entry.label, layerId + " entry missing label");
        assert.ok(entry.raw, layerId + " entry missing raw code");
        rawTokens.add(entry.raw);
    });
});

assert.strictEqual(M.layers["win-fn"].base, "win-m1", "Windows Fn should resolve against M1");
assert.strictEqual(M.layers["linux-fn"].base, "linux-m1", "Linux Fn should resolve against the base layer");
assert.strictEqual(M.layers["win-m2-fn"].base, "win-m2", "Windows M2 Fn should resolve against M2");
assert.deepStrictEqual(
    M.layers["linux-m1"].keys.map(function (entry) { return entry.raw; }),
    M.layers["linux-m2"].keys.map(function (entry) { return entry.raw; }),
    "Linux M1 and M2 share the same base mapping"
);

rawTokens.forEach(function (raw) {
    var target = raw.replace(/^MO\((.+)\)$/, "$1");
    assert.ok(header.indexOf(raw) !== -1 || header.indexOf(target) !== -1,
        "raw keycode not found in profile_switching.h: " + raw);
});

var viaCells = [];
via.layouts.keymap.forEach(function (row) {
    row.forEach(function (item) {
        if (typeof item === "string") {
            viaCells.push(item);
        }
    });
});

assert.strictEqual(viaCells.length, 16, "via.json must describe 16 physical keys");

var viaOrder = viaCells.map(function (cell) {
    var parts = cell.split(",").map(Number);
    return parts[0] * 4 + parts[1];
});

assert.deepStrictEqual(viaOrder, M.physicalOrder, "PHYSICAL_ORDER must follow via.json");

var topRow = M.physicalOrder.slice(0, 4).map(function (index) {
    return M.layers["win-m1"].keys[index].label;
});
assert.deepStrictEqual(topRow, [
    "CTRL+ALT+1",
    "CTRL+ALT+2",
    "CTRL+ALT+3",
    "CTRL+ALT+4"
], "physical top row should be Ctrl+Alt+1..4");

assert.deepStrictEqual(viaOrder.map(function (index) {
    return M.layers["win-m2"].keys[index].raw;
}), [
    "KC_1", "KC_2", "KC_3", "KC_4",
    "KC_5", "KC_6", "KC_7", "KC_8",
    "M_TOGGLE", "KC_9", "KC_0", "KC_DOT",
    "MO(L_WIN_M2_FN)", "KC_BSPC", "KC_ESC", "KC_ENT"
], "Windows M2 should match the physical number-entry layout");
assert.strictEqual(M.layers["win-fn"].keys[0].raw, "ALT_TAB_MODE", "Alt-Tab mode must stay on the physical row 1 column 1 position");
assert.strictEqual(M.keycapFor(0), "1", "physical top-left keycap should be 1");
assert.strictEqual(M.keycapFor(13), "del", "the known keycap mismatch must remain visible");

var linuxFn = M.resolveEntry("linux-fn", 0);
assert.strictEqual(linuxFn.transparent, true, "Linux Fn row 1 column 1 should be transparent");
assert.strictEqual(linuxFn.entry.label, "CTRL+ALT+1", "Linux Fn transparency should resolve to the base mapping");

var winFnCorner = M.resolveEntry("win-fn", 3);
assert.strictEqual(winFnCorner.entry.kind, "layer", "Windows Fn transparent corner should resolve to the Fn layer key");

console.log("tester site data ok: " + M.layerOrder.length + " layers, 16 keys/layer, physical order matches via.json");
