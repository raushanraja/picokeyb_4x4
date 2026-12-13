(function () {
    "use strict";

    var button = document.getElementById("hidBtn");
    var status = document.getElementById("hidStatus");
    var header = [0xF4, 0x50, 0x4B, 1];
    var filter = { vendorId: 0x4449, productId: 0x0001, usagePage: 0xFF60, usage: 0x61 };
    var start = 1;
    var keepalive = 2;
    var stop = 3;
    var statusReport = 0x81;
    var keyReport = 0x82;
    var device = null;
    var phase = "idle";
    var heartbeat;
    var deadline;

    if (!navigator.hid) {
        button.disabled = true;
        status.textContent = "WebHID requires Chrome or Edge at localhost or an HTTPS address.";
        return;
    }

    function publish(name, detail) {
        document.dispatchEvent(new CustomEvent(name, { detail: detail }));
    }

    function complete(message) {
        clearInterval(heartbeat);
        clearTimeout(deadline);
        if (device) {
            device.removeEventListener("inputreport", onReport);
            if (device.opened) {
                device.close().catch(function () {});
            }
        }
        device = null;
        phase = "idle";
        button.disabled = false;
        button.textContent = "Connect keypad";
        delete button.dataset.active;
        status.textContent = message;
        publish("pico-capture-state", false);
    }

    function send(command) {
        var report = new Uint8Array(32);
        report.set(header);
        report[4] = command;
        return device.sendReport(0, report);
    }

    function expectReport(message, duration) {
        clearTimeout(deadline);
        deadline = setTimeout(function () { complete(message); }, duration);
    }

    function onReport(event) {
        var data = event.data;
        if (event.reportId !== 0 || data.byteLength !== 32 ||
            !header.every(function (value, index) { return data.getUint8(index) === value; })) {
            return;
        }

        var type = data.getUint8(4);
        var value = data.getUint8(5);
        var layerIndex = data.getUint8(6);
        var map = window.PICO_MAP;
        var layerId = map.layerOrder[layerIndex];

        if (type === statusReport) {
            if (phase === "starting" && value === 2) {
                complete("Release all keypad keys, then reconnect. Another tester may already be connected.");
            } else if (!value && (phase === "active" || phase === "stopping")) {
                complete("Testing stopped. Normal keypad output is restored.");
            } else if (value === 1 && (phase === "starting" || phase === "active")) {
                if (phase === "starting") {
                    phase = "active";
                    button.disabled = false;
                    button.textContent = "Stop testing";
                    button.dataset.active = "true";
                    status.textContent = "Output muted";
                    publish("pico-capture-state", true);
                    heartbeat = setInterval(function () {
                        send(keepalive).catch(function () {
                            complete("Connection lost. Normal output returns after the timeout and key release.");
                        });
                    }, 750);
                }
                expectReport("Keypad stopped responding. Normal output returns after the timeout and key release.", 2500);
                publish("pico-capture-report", { layer: layerIndex });
            }
        } else if (type === keyReport && phase === "active" && layerId) {
            var row = data.getUint8(7);
            var col = data.getUint8(8);
            if (row >= 4 || col >= 4) {
                return;
            }
            var index = row * 4 + col;
            var entry = map.resolveEntry(layerId, index).entry;
            var keycode = data.getUint16(9, true).toString(16).padStart(4, "0");
            publish("pico-capture-report", {
                layer: layerIndex,
                index: index,
                pressed: Boolean(value),
                label: entry.label,
                keycode: keycode
            });
        }
    }

    async function connect() {
        phase = "choosing";
        button.disabled = true;
        try {
            var choices = await navigator.hid.requestDevice({ filters: [filter] });
            if (!choices.length) {
                complete("No keypad selected.");
                return;
            }
            device = choices[0];
            await device.open();
            device.addEventListener("inputreport", onReport);
            phase = "starting";
            status.textContent = "Waiting for the keypad to confirm test mode.";
            expectReport("No test-mode response. Flash firmware with WebHID test support.", 2500);
            await send(start);
        } catch (error) {
            complete("Couldn't open the keypad: " + error.message);
        }
    }

    function stopCapture() {
        if (phase !== "active" && phase !== "starting") {
            return;
        }
        phase = "stopping";
        clearInterval(heartbeat);
        clearTimeout(deadline);
        button.disabled = true;
        status.textContent = "Stopping. Release any held keypad keys.";
        expectReport("Capture ended. Release all keypad keys to restore normal output.", 4000);
        send(stop).catch(function () {
            complete("Connection lost. Normal output returns after the timeout and key release.");
        });
    }

    button.addEventListener("click", function () {
        if (phase === "idle") {
            connect();
        } else {
            stopCapture();
        }
    });

    navigator.hid.addEventListener("disconnect", function (event) {
        if (event.device === device) {
            complete("Keypad disconnected.");
        }
    });
    document.addEventListener("visibilitychange", function () {
        if (document.hidden) {
            stopCapture();
        }
    });
})();
