# Raspberry Pi Pico 4x4 QMK Keypad

<p>
  <img src="assets/images/main_front.png" width="400" alt="Front view" />
  <img src="assets/images/side.png" width="400" alt="Side view" />
</p>

QMK firmware for a hand-wired 16-key matrix on a Raspberry Pi Pico.

All layer tables below are shown as viewed on the physical pad (top row
first, left to right), with the printed `fn` key at bottom left. They
follow the physical order in `firmware/keyboards/pico_4x4/via.json`,
which transposes the electrical matrix used in the firmware.

Legend:

- `LCA(x)` = `Ctrl+Alt+x`
- `M` = `M_TOGGLE`: tap the key labeled `M1` (row 3, col 1) to toggle M1 ↔ M2
- `Fn` = momentary Fn layer (`MO(...)`)
- `OS†` = `OS_TOGGLE`: switch Windows ↔ Linux; only fires while `Ctrl` is held
- `Alt-Tab*` = `ALT_TAB_MODE`: persistent Alt-Tab mode (see notes)
- `CAS‡` = `CTRL_ALT_SHIFT_MODE`: one-shot `Ctrl+Alt+Shift` number mode (see notes)
- `—` = `KC_TRNS`: transparent, falls through to the base layer underneath

## Base Layout (M1)

![Base layout in physical keypad order](assets/keymaps/base.svg)

This is the power-on layout for both OS profiles. Windows M1, Linux M1,
and Linux M2 all share this arrangement; only the Fn target differs
(`L_WIN_FN` on Windows, `L_LINUX_FN` on Linux).

| Row | Col 1 | Col 2 | Col 3 | Col 4 |
| --- | --- | --- | --- | --- |
| 1 | `Ctrl+Alt+1` | `Ctrl+Alt+2` | `Ctrl+Alt+3` | `Ctrl+Alt+4` |
| 2 | `Ctrl+Alt+5` | `Ctrl+Alt+6` | `Up` | `Ctrl+Alt+7` |
| 3 | `M` | `Left` | `Down` | `Right` |
| 4 | `Fn` | `Ctrl` | `Esc` | `Enter` |

Notes:

- There is no `Backspace` on the base layer. `Backspace` lives on
  Windows M1 + Fn at row 2, col 4.
- The key labeled `del` (row 2, col 4) sends `Ctrl+Alt+7`.

## Profiles and Layers

- The keyboard boots to M1 of the last-selected OS profile.
- `M` toggles M1 ↔ M2 within the active OS profile.
- Hold `Fn` for the momentary Fn layer.
- To switch OS, hold `Fn`, hold `Ctrl`, then tap the `OS†` key
  (row 3, col 1 on any Fn layer). This preserves the current M1/M2 state.
- The OS selection is stored in EEPROM and survives unplugging and
  rebooting. The M1/M2 selection resets to M1 on boot.

| Layer | How to reach it | Purpose |
| --- | --- | --- |
| Windows M1 | Default | `Ctrl+Alt+1` … `Ctrl+Alt+7` shortcuts |
| Windows M2 | Tap `M` on Windows M1 | Number entry |
| Windows M1 + Fn | Hold `Fn` on Windows M1 | Numbers, Alt-Tab, mouse, navigation |
| Windows M2 + Fn | Hold `Fn` on Windows M2 | Text editing |
| Linux M1 / M2 | Switch OS, then tap `M` | Same base layout as Windows M1 |
| Linux + Fn | Hold `Fn` on Linux | Mouse movement and navigation (mostly transparent) |

### Windows M2 — Number Entry

![Windows M2 number-entry layout in physical keypad order](assets/keymaps/windows-m2.svg)

| Row | Col 1 | Col 2 | Col 3 | Col 4 |
| --- | --- | --- | --- | --- |
| 1 | `1` | `2` | `3` | `4` |
| 2 | `5` | `6` | `7` | `8` |
| 3 | `M` | `9` | `0` | `.` |
| 4 | `Fn` | `Backspace` | `Esc` | `Enter` |

Digits and period use standard number-row keycodes and work independently
of Num Lock. The printed `ctrl` key sends Backspace on this layer.
Hold `Fn` to reach the M2 editing layer and its Ctrl key.

### Windows M1 + Fn — Numbers, Mouse, and Navigation

![Windows M1 Fn layout in physical keypad order](assets/keymaps/windows-m1-fn.svg)

| Row | Col 1 | Col 2 | Col 3 | Col 4 |
| --- | --- | --- | --- | --- |
| 1 | `Alt-Tab*` | `Win+D` | `Win+F` | `CAS‡` |
| 2 | `5` | `6` | `Mouse Up` | `Backspace` |
| 3 | `OS†` | `Mouse Left` | `Mouse Down` | `Mouse Right` |
| 4 | `—` | `Ctrl` | `Mouse Btn1` | `Mouse Btn2` |

- `Alt-Tab*` (row 1, col 1): first press holds `Alt` and taps `Tab`.
  Further presses send `Tab` while `Alt` stays held. Pressing any other
  key releases `Alt` and exits the mode.
- `Win+D` and `Win+F` are on the keys labeled `2` and `3` in the top row.
- `CAS‡` (the key labeled `4` at row 1, col 4) arms one-shot `Ctrl+Alt+Shift`.
  While armed, tapping a key labeled `1`–`6` sends that digit with `Ctrl+Alt+Shift` and
  disarms the mode. You can release `Fn` before tapping the digit.
  Tap `CAS‡` again to cancel before tapping a number. `7` is not part of
  this mode.
- `Backspace` is at row 2, col 4 (the base `Ctrl+Alt+7` position).
- Mouse keys mirror the base arrows: `Left`/`Up`/`Down`/`Right` become
  `Mouse Left`/`Up`/`Down`/`Right`; base `Esc`/`Enter` become
  left/right mouse click.
- `OS†` is at row 3, col 1 (the base `M` position) and requires `Ctrl`
  to be held.

### Windows M2 + Fn — Text Editing

![Windows M2 Fn editing layout in physical keypad order](assets/keymaps/windows-m2-fn.svg)

| Row | Col 1 | Col 2 | Col 3 | Col 4 |
| --- | --- | --- | --- | --- |
| 1 | `Ctrl+Z` | `Ctrl+Y` | `Ctrl+X` | `CAS‡` |
| 2 | `Ctrl+V` | `Ctrl+A` | `Home` | `Ctrl+Backspace` |
| 3 | `OS†` | `Ctrl+Left` | `End` | `Ctrl+Right` |
| 4 | `—` | `Ctrl` | `Esc` | `Enter` |

- This layer provides undo (`Ctrl+Z`), redo (`Ctrl+Y`), cut (`Ctrl+X`),
  paste (`Ctrl+V`), select-all (`Ctrl+A`), `Home`/`End`, word-wise
  `Ctrl+Left`/`Ctrl+Right`, and word-wise delete (`Ctrl+Backspace`).
- There is no `Ctrl+C` on this layer.
- `OS†` (row 3, col 1) requires `Ctrl` to be held.
- `CAS‡` (the key labeled `4` at row 1, col 4) arms the same modifier mode.
  While holding `Fn`, the keys labeled `1`, `2`, `3`, `5`, and `6` send those digits with
  `Ctrl+Alt+Shift`, then disarm. Tap `CAS‡` again to cancel.
- `—` (row 4, col 1) is transparent and keeps the Fn layer held.

### Linux + Fn — Mouse Movement and Navigation

![Linux Fn layout in physical keypad order](assets/keymaps/linux-fn.svg)

Mostly transparent; transparent keys fall through to the Linux base layer.

| Row | Col 1 | Col 2 | Col 3 | Col 4 |
| --- | --- | --- | --- | --- |
| 1 | `—` | `—` | `—` | `—` |
| 2 | `—` | `—` | `Mouse Up` | `—` |
| 3 | `OS†` | `Mouse Left` | `Mouse Down` | `Mouse Right` |
| 4 | `—` | `Ctrl` | `—` | `—` |

- `OS†` (row 3, col 1) requires `Ctrl` to be held.
- `Ctrl` (row 4, col 2), `OS†`, and the four mouse directions are
  explicitly mapped. The other keys fall through to the base layout.

### VIA Layer Order

In VIA, the seven editable layers are ordered as:

| VIA layer | Firmware layer | Description |
| ---: | --- | --- |
| 0 | `L_WIN_M1` | Windows M1 |
| 1 | `L_WIN_M2` | Windows M2 |
| 2 | `L_LINUX_M1` | Linux M1 |
| 3 | `L_LINUX_M2` | Linux M2 |
| 4 | `L_WIN_FN` | Windows M1 + Fn |
| 5 | `L_LINUX_FN` | Linux + Fn |
| 6 | `L_WIN_M2_FN` | Windows M2 + Fn |

The compiled defaults can be customized independently in VIA.

## Matrix Wiring

The firmware defaults to GPIO numbers:

- Rows: `GP9`, `GP10`, `GP11`, `GP12`
- Columns: `GP1`, `GP2`, `GP3`, `GP4`
- Diodes: `COL2ROW`

USB identity: VID `0x4449` (the DIY `DI` identifier) and PID `0x0001`.

The matrix must have one diode per switch. For `COL2ROW`, put the diode
in the row connection with its stripe/band toward the column side (away
from the row wire); use `ROW2COL` if your physical diode orientation is
opposite.

To swap the two four-pin groups, change this line in
`firmware/keyboards/pico_4x4/config.h`:

```c
#define PICO_4X4_LOW_PINS_ARE_ROWS 0
```

Change `0` to `1`. To reverse diode orientation, change `COL2ROW` to
`ROW2COL` on the `DIODE_DIRECTION` line in the same file.

## Setup, Build, Test, and Flash

From this directory:

```bash
make setup
make build
```

Run the complete workflow with:

```bash
make all
```

The default firmware is intentionally a separate non-VIA build. To build
the VIA-enabled variant instead, select its keymap:

```bash
make build KEYMAP=via
make flash KEYMAP=via
```

This creates `.artifacts/pico_4x4_via.uf2`. Flash that file before opening
`usevia.app`.

Other useful targets are `make help`, `make test`, `make lint`,
`make doctor`, and `make clean`. `make lint` checks the base QMK keyboard
metadata; the VIA variant is checked by the project tests and compiled
with `make build KEYMAP=via`.

The first command creates `.venv`, installs the QMK CLI into it, and
clones the upstream QMK checkout into the ignored `.qmk_firmware`
directory. Once installed, later setup/build commands reuse the venv
without network access. To explicitly upgrade QMK, run
`FORCE_QMK_UPDATE=1 make setup`. The build output is:

```text
.artifacts/pico_4x4_default.uf2
```

## VIA Configuration

Because this is a local DIY keyboard and its development VID/PID is not
in VIA's hosted database, load the project definition manually:

1. Open [usevia.app](https://usevia.app/) in Chrome or Edge.
2. Enable `Show Design Tab` in Settings.
3. In the Design tab, remove any older `Pico 4x4` draft definition, then
   load `firmware/keyboards/pico_4x4/via.json` as a draft definition.
4. Return to Configure, unplug/reconnect the Pico, and authorize it.

The VIA definition maps the visual key positions to the transposed
electrical matrix used by this hand-wired board, so the UI shows the same
4x4 arrangement as the physical keypad.

## Tester Site

![Keypad tester showing Windows M2, WebHID output muted, and a capture history](assets/images/tester-webhid.png)

The screenshot shows Windows M2 with sample WebHID captures.

- **Map** shows the action assigned to each key and marks captured positions.
  Select a key for its matrix coordinates, keycode, and GPIO pins. Switch to
  **Wiring** for a grid of pins, or **Matrix** for QMK's electrical order.
- **Current** shows the last press or release. **History** records each press,
  and **Coverage** tracks the physical keys captured on the current layer.

Start the tester with `make serve`. It binds to all interfaces and prints
its local and LAN URLs. Use `make serve HOST=127.0.0.1` for localhost only,
or set `PORT` to choose another port.

### Test without running shortcuts

1. Build and flash either firmware variant with the WebHID test support.
2. Run `make serve HOST=127.0.0.1` and open the printed localhost URL in
   Chrome or Edge. WebHID is available on localhost and HTTPS origins.
3. Release all keypad keys, choose **Connect keypad**, and select the Pico.
   Wait for **Output muted** before pressing keys.
4. The tester follows the firmware's active layer and shows the physical
   key, its default mapping, and the QMK keycode. During the session the
   keypad suppresses keyboard and mouse output and keeps profile changes
   in memory. VIA custom mappings can differ from the displayed defaults.
5. Choose **Stop testing** and release any held keypad keys to restore
   normal output and your original profile and layer. Switching away from
   the tab stops capture. If the tab or connection disappears, the keypad
   stops capture after a three-second timeout once all keys are released.

If Chrome lists the Pico but can't open it on Linux, check that your
desktop user has access to its Raw HID device (`hidraw`).

### Browser event capture

The original keyboard and mouse capture is available without a WebHID session,
including when opening `tester/index.html` directly.

- The browser sees HID output, not the pad's internal layer. Mirror the pad's
  current layer with the `PROFILE` and `LAYER` controls before testing.
- `M`, `Fn`, `OS`, and `CAS` emit no HID. Verify them by watching the next
  key's output.
- OS-reserved shortcuts such as `Win+D` and `Alt+Tab` may be swallowed by
  the OS. Use `KEY LOCK` in fullscreen (Chrome/Edge) when testing them.
- The physical view follows `via.json`. On this build the keycap labelled
  `del` (physical row 2, column 4) actually sends `Ctrl+Alt+7` on M1 and
  `8` on Windows M2.
- Mouse buttons can be tested from the `CURRENT` readout after enabling
  `MOUSE BTN`. Mouse movement cannot be distinguished from a normal mouse.

## Upload

1. Hold `BOOTSEL` while plugging the Pico into USB, or double-tap the
   Pico reset button after the firmware has been installed once.
2. Run:

   ```bash
   make flash
   ```

The uploader detects common Linux and macOS mount paths. If it cannot
find the drive, pass it explicitly:

```bash
make flash DRIVE=/media/$USER/RPI-RP2
```

To test the selected file and destination without copying:

```bash
make flash DRIVE=/media/$USER/RPI-RP2 DRY_RUN=1
```

## Local Checks

```bash
make test
```
