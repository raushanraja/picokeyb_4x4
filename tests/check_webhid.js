"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
global.window = {};
require(path.join(root, "tester/keymap.js"));

class Element extends EventTarget {
    constructor() {
        super();
        this.textContent = "";
        this.dataset = {};
    }
}

class Device extends EventTarget {
    commands = [];
    opened = false;

    async open() {
        this.opened = true;
    }

    async close() {
        this.opened = false;
    }

    async sendReport(id, bytes) {
        assert.equal(id, 0);
        assert.equal(bytes.length, 32);
        assert.deepEqual([...bytes.slice(0, 4)], [0xF4, 0x50, 0x4B, 1]);
        this.commands.push(bytes[4]);
    }

    report(type, value, layer, row = 0, col = 0, keycode = 0) {
        const bytes = new Uint8Array(32);
        bytes.set([0xF4, 0x50, 0x4B, 1, type, value, layer, row, col]);
        const data = new DataView(bytes.buffer);
        data.setUint16(9, keycode, true);
        this.dispatchEvent(Object.assign(new Event("inputreport"), { reportId: 0, data }));
    }
}

async function testCapture() {
    const controls = Object.fromEntries(
        ["hidBtn", "hidStatus"].map((id) => [id, new Element()])
    );
    const device = new Device();
    const hid = new EventTarget();
    hid.requestDevice = async function ({ filters }) {
        assert.deepEqual(filters, [{ vendorId: 0x4449, productId: 1, usagePage: 0xFF60, usage: 0x61 }]);
        return [device];
    };

    global.document = new EventTarget();
    document.getElementById = (id) => controls[id];
    Object.defineProperty(global, "navigator", { value: { hid } });
    require(path.join(root, "tester/webhid.js"));

    const captureStates = [];
    const captureReports = [];
    document.addEventListener("pico-capture-state", (event) => captureStates.push(event.detail));
    document.addEventListener("pico-capture-report", (event) => captureReports.push(event.detail));

    controls.hidBtn.dispatchEvent(new Event("click"));
    await new Promise(setImmediate);
    assert.deepEqual(device.commands, [1]);
    assert.deepEqual(captureStates, []);

    try {
        device.report(0x81, 1, 1);
        assert.deepEqual(captureStates, [true]);
        assert.equal(controls.hidBtn.dataset.active, "true");
        device.report(0x82, 1, 1, 3, 0, 0x21);
        assert.deepEqual(captureReports.at(-1), { layer: 1, index: 12, pressed: true, label: "4", keycode: "0021" });
        device.report(0x82, 1, 1, 4, 0);
        assert.equal(captureReports.length, 2);

        document.hidden = true;
        document.dispatchEvent(new Event("visibilitychange"));
        assert.deepEqual(device.commands, [1, 3]);
        assert.deepEqual(captureStates, [true]);
    } finally {
        device.report(0x81, 0, 1);
    }
    assert.deepEqual(captureStates, [true, false]);
    assert.equal(device.opened, false);
    assert.equal(controls.hidBtn.textContent, "Connect keypad");
    assert.equal(controls.hidBtn.dataset.active, undefined);
    console.log("WebHID tester session ok: connect, report, and stop on tab hide");
}

testCapture().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
