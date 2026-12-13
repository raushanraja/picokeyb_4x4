/* SPDX-License-Identifier: GPL-2.0-or-later */

#include QMK_KEYBOARD_H
#include "host.h"
#include "raw_hid.h"
#include "usb_descriptor.h"

enum {
    CAPTURE_START = 1,
    CAPTURE_KEEPALIVE,
    CAPTURE_STOP,
    CAPTURE_STATUS = 0x81,
    CAPTURE_KEY,
};

enum {
    CAPTURE_IDLE,
    CAPTURE_ACTIVE,
    CAPTURE_RELEASE_KEYS,
};

#define CAPTURE_TIMEOUT_MS 3000

void pico_4x4_set_testing(bool active);

/* The leading byte is outside VIA's command space. The other bytes identify
 * this protocol and version. Both firmware variants use the same reports. */
static const uint8_t capture_header[] = {0xF4, 'P', 'K', 1};
static host_driver_t *normal_driver;
static host_driver_t muted_driver;
static uint32_t last_keepalive;
static bool stopping;
static uint8_t last_layer;

static uint8_t active_layer(void) {
    return get_highest_layer(layer_state | default_layer_state);
}

static bool matrix_idle(void) {
    for (uint8_t row = 0; row < MATRIX_ROWS; ++row) {
        if (matrix_get_row(row)) {
            return false;
        }
    }
    return true;
}

static void send_capture_report(uint8_t type, uint8_t value, uint8_t row, uint8_t col, uint16_t keycode) {
    uint8_t report[RAW_EPSIZE] = {0};
    memcpy(report, capture_header, sizeof(capture_header));
    report[4] = type;
    report[5] = value;
    report[6] = active_layer();
    report[7] = row;
    report[8] = col;
    report[9] = keycode & 0xFF;
    report[10] = keycode >> 8;
    raw_hid_send(report, sizeof(report));
}

static void send_status(uint8_t status) {
    last_layer = active_layer();
    send_capture_report(CAPTURE_STATUS, status, 0, 0, 0);
}

static bool capture_command(uint8_t *data, uint8_t length) {
    if (length != RAW_EPSIZE || memcmp(data, capture_header, sizeof(capture_header)) != 0) {
        return false;
    }

    switch (data[4]) {
        case CAPTURE_START:
            if (normal_driver || !matrix_idle() || !host_get_driver()) {
                send_status(CAPTURE_RELEASE_KEYS);
                break;
            }

            /* Release any reports already sent before muting output. Keep
             * Raw HID, LEDs, and QMK's normal key processing available. */
            clear_keyboard();
            normal_driver = host_get_driver();
            muted_driver = *normal_driver;
            muted_driver.send_keyboard = NULL;
            muted_driver.send_nkro = NULL;
            muted_driver.send_mouse = NULL;
            muted_driver.send_extra = NULL;
            host_set_driver(&muted_driver);
            pico_4x4_set_testing(true);
            last_keepalive = timer_read32();
            send_status(CAPTURE_ACTIVE);
            break;

        case CAPTURE_KEEPALIVE:
            if (normal_driver && !stopping) {
                last_keepalive = timer_read32();
                send_status(CAPTURE_ACTIVE);
            } else if (!normal_driver) {
                send_status(CAPTURE_IDLE);
            }
            break;

        case CAPTURE_STOP:
            if (normal_driver) {
                stopping = true;
            } else {
                send_status(CAPTURE_IDLE);
            }
            break;
    }

    return true;
}

#ifdef VIA_ENABLE
bool via_command_kb(uint8_t *data, uint8_t length) {
    return capture_command(data, length);
}
#else
void raw_hid_receive(uint8_t *data, uint8_t length) {
    capture_command(data, length);
}
#endif

bool pre_process_record_user(uint16_t keycode, keyrecord_t *record) {
    if (normal_driver && !stopping && record->event.type == KEY_EVENT) {
        send_capture_report(CAPTURE_KEY, record->event.pressed, record->event.key.row, record->event.key.col, keycode);
    }
    return true;
}

void housekeeping_task_user(void) {
    if (!normal_driver) {
        return;
    }

    if (timer_elapsed32(last_keepalive) >= CAPTURE_TIMEOUT_MS) {
        stopping = true;
    }

    if (stopping && matrix_idle()) {
        /* Do not restore output until QMK has processed the final release. */
        pico_4x4_set_testing(false);
        clear_keyboard();
        host_set_driver(normal_driver);
        normal_driver = NULL;
        stopping = false;
        send_status(CAPTURE_IDLE);
    } else if (!stopping && last_layer != active_layer()) {
        send_status(CAPTURE_ACTIVE);
    }
}
