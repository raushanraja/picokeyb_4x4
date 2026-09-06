/*
Copyright 2026 DIY

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 2 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU General Public License for more details.
*/

/* DeskHop-style virtual configuration drive for the Pico 4x4. */

#include "pico_config_msc.h"

#include <ch.h>
#include <hal.h>
#include <string.h>

#include "usb_descriptor.h"
#include "usb_driver.h"
#include "usb_endpoints.h"
#include "usb_main.h"
#include "usb_types.h"

#if !defined(PICO_CONFIG_MSC_ENABLE)
#    error "pico_config_msc.c requires PICO_CONFIG_MSC_ENABLE"
#endif

#define MSC_CBW_LENGTH 31U
#define MSC_CSW_LENGTH 13U
#define MSC_CBW_SIGNATURE 0x43425355UL
#define MSC_CSW_SIGNATURE 0x53425355UL

#define MSC_REQUEST_GET_MAX_LUN 0xFEU
#define MSC_REQUEST_RESET 0xFFU

#define MSC_COMMAND_TEST_UNIT_READY 0x00U
#define MSC_COMMAND_REQUEST_SENSE 0x03U
#define MSC_COMMAND_INQUIRY 0x12U
#define MSC_COMMAND_MODE_SENSE_6 0x1AU
#define MSC_COMMAND_READ_FORMAT_CAPACITIES 0x23U
#define MSC_COMMAND_START_STOP_UNIT 0x1BU
#define MSC_COMMAND_PREVENT_ALLOW 0x1EU
#define MSC_COMMAND_READ_CAPACITY_10 0x25U
#define MSC_COMMAND_READ_10 0x28U
#define MSC_COMMAND_WRITE_10 0x2AU
#define MSC_COMMAND_SYNCHRONIZE_CACHE 0x35U
#define MSC_COMMAND_MODE_SENSE_10 0x5AU

#define MSC_STATUS_PASS 0x00U
#define MSC_STATUS_FAIL 0x01U

enum pico_config_msc_phase {
    MSC_PHASE_WAIT_CBW,
    MSC_PHASE_RESPONSE_IN,
    MSC_PHASE_DISK_READ_IN,
    MSC_PHASE_DATA_OUT,
};

typedef struct {
    enum pico_config_msc_phase phase;
    uint32_t tag;
    uint32_t expected;
    uint32_t actual;
    uint32_t lba;
    uint32_t data_remaining;
    uint32_t data_offset;
    uint8_t status;
    uint8_t sense_key;
    uint8_t sense_code;
    uint8_t response[64];
    uint8_t sector[PICO_CONFIG_MSC_BLOCK_SIZE];
    uint8_t cbw[MSC_CBW_LENGTH];
    uint8_t data_out[PICO_CONFIG_MSC_EP_SIZE];
} pico_config_msc_state_t;

static pico_config_msc_state_t msc;

extern usb_endpoint_in_t usb_endpoints_in[USB_ENDPOINT_IN_COUNT];
extern usb_endpoint_out_t usb_endpoints_out[USB_ENDPOINT_OUT_COUNT];

static void reset_transport(void) {
    memset(&msc, 0, sizeof(msc));
    msc.phase = MSC_PHASE_WAIT_CBW;
}

static void put_le16(uint8_t *target, uint16_t value) {
    target[0] = (uint8_t)value;
    target[1] = (uint8_t)(value >> 8);
}

static void put_le32(uint8_t *target, uint32_t value) {
    target[0] = (uint8_t)value;
    target[1] = (uint8_t)(value >> 8);
    target[2] = (uint8_t)(value >> 16);
    target[3] = (uint8_t)(value >> 24);
}

static void put_be32(uint8_t *target, uint32_t value) {
    target[0] = (uint8_t)(value >> 24);
    target[1] = (uint8_t)(value >> 16);
    target[2] = (uint8_t)(value >> 8);
    target[3] = (uint8_t)value;
}

static uint32_t get_le32(const uint8_t *source) {
    return ((uint32_t)source[0]) | ((uint32_t)source[1] << 8) | ((uint32_t)source[2] << 16) | ((uint32_t)source[3] << 24);
}

static uint32_t get_be32(const uint8_t *source) {
    return ((uint32_t)source[0] << 24) | ((uint32_t)source[1] << 16) | ((uint32_t)source[2] << 8) | (uint32_t)source[3];
}

static uint16_t get_be16(const uint8_t *source) {
    return ((uint16_t)source[0] << 8) | source[1];
}

static void fat12_set_entry(uint8_t *fat, uint16_t cluster, uint16_t value) {
    const uint16_t offset = cluster + cluster / 2U;

    if (cluster & 1U) {
        fat[offset] = (uint8_t)((fat[offset] & 0x0FU) | ((value << 4) & 0xF0U));
        fat[offset + 1U] = (uint8_t)(value >> 4);
    } else {
        fat[offset] = (uint8_t)value;
        fat[offset + 1U] = (uint8_t)((fat[offset + 1U] & 0xF0U) | ((value >> 8) & 0x0FU));
    }
}

static void build_boot_sector(uint8_t *buffer) {
    memset(buffer, 0, PICO_CONFIG_MSC_BLOCK_SIZE);
    buffer[0] = 0xEB;
    buffer[1] = 0x3C;
    buffer[2] = 0x90;
    memcpy(&buffer[3], "PICO4X4 ", 8);
    put_le16(&buffer[11], PICO_CONFIG_MSC_BLOCK_SIZE);
    buffer[13] = 1;
    put_le16(&buffer[14], 1);
    buffer[16] = 2;
    put_le16(&buffer[17], 16);
    put_le16(&buffer[19], PICO_CONFIG_MSC_BLOCK_COUNT);
    buffer[21] = 0xF8;
    put_le16(&buffer[22], PICO_CONFIG_MSC_FAT_SECTORS);
    put_le16(&buffer[24], 1);
    put_le16(&buffer[26], 1);
    memcpy(&buffer[43], "PICO4X4    ", 11);
    memcpy(&buffer[54], "FAT12   ", 8);
    buffer[510] = 0x55;
    buffer[511] = 0xAA;
}

static void build_fat_sector(uint8_t *buffer) {
    const uint32_t clusters = (uint32_t)((pico_config_page_size + PICO_CONFIG_MSC_BLOCK_SIZE - 1U) / PICO_CONFIG_MSC_BLOCK_SIZE);

    memset(buffer, 0, PICO_CONFIG_MSC_BLOCK_SIZE);
    buffer[0] = 0xF8;
    buffer[1] = 0xFF;
    buffer[2] = 0xFF;

    for (uint32_t index = 0; index < clusters; index++) {
        const uint16_t cluster = (uint16_t)(2U + index);
        const uint16_t next = index + 1U < clusters ? (uint16_t)(cluster + 1U) : 0x0FFFU;
        fat12_set_entry(buffer, cluster, next);
    }
}

static void build_root_directory(uint8_t *buffer) {
    memset(buffer, 0, PICO_CONFIG_MSC_BLOCK_SIZE);
    memcpy(&buffer[0], "CONFIG  HTM", 11);
    buffer[11] = 0x21;
    buffer[26] = 2;
    put_le32(&buffer[28], (uint32_t)pico_config_page_size);
}

void pico_config_msc_read_sector(uint32_t lba, uint8_t *buffer) {
    memset(buffer, 0, PICO_CONFIG_MSC_BLOCK_SIZE);

    if (lba == 0) {
        build_boot_sector(buffer);
    } else if (lba == 1 || lba == 2) {
        build_fat_sector(buffer);
    } else if (lba == PICO_CONFIG_MSC_ROOT_SECTOR) {
        build_root_directory(buffer);
    } else if (lba >= PICO_CONFIG_MSC_DATA_SECTOR) {
        const size_t file_offset = (size_t)(lba - PICO_CONFIG_MSC_DATA_SECTOR) * PICO_CONFIG_MSC_BLOCK_SIZE;
        if (file_offset < pico_config_page_size) {
            const size_t available = pico_config_page_size - file_offset;
            const size_t length = available < PICO_CONFIG_MSC_BLOCK_SIZE ? available : PICO_CONFIG_MSC_BLOCK_SIZE;
            memcpy(buffer, &pico_config_page[file_offset], length);
        }
    }
}

static void set_sense(uint8_t key, uint8_t code) {
    msc.sense_key = key;
    msc.sense_code = code;
}

static void begin_data_in(const uint8_t *data, uint32_t length) {
    const uint32_t transfer_length = length < msc.expected ? length : msc.expected;
    memcpy(msc.response, data, transfer_length);
    msc.data_offset = 0;
    msc.data_remaining = transfer_length;
    msc.phase = MSC_PHASE_RESPONSE_IN;
}

static void begin_no_data(uint8_t status) {
    msc.status = status;
    msc.data_offset = 0;
    msc.data_remaining = 0;
    msc.phase = MSC_PHASE_RESPONSE_IN;
}

static void prepare_inquiry(void) {
    uint8_t response[36] = {0};
    response[1] = 0x80;
    response[2] = 0x00;
    response[3] = 0x01;
    response[4] = 31;
    memcpy(&response[8], "Pico 4x4       ", 8);
    memcpy(&response[16], "Config Drive    ", 16);
    memcpy(&response[32], "1.0 ", 4);
    begin_data_in(response, sizeof(response));
}

static void prepare_request_sense(void) {
    uint8_t response[18] = {0};
    response[0] = 0x70;
    response[2] = msc.sense_key;
    response[7] = 10;
    response[12] = msc.sense_code;
    begin_data_in(response, sizeof(response));
    set_sense(0, 0);
}

static void prepare_mode_sense(const uint8_t opcode) {
    uint8_t response[8] = {0};

    if (opcode == MSC_COMMAND_MODE_SENSE_6) {
        response[0] = 3;
        response[2] = 0x80;
        begin_data_in(response, 4);
    } else {
        response[1] = 6;
        response[3] = 0x80;
        begin_data_in(response, sizeof(response));
    }
}

static void prepare_read_capacity(void) {
    uint8_t response[8];
    put_be32(&response[0], PICO_CONFIG_MSC_BLOCK_COUNT - 1U);
    put_be32(&response[4], PICO_CONFIG_MSC_BLOCK_SIZE);
    begin_data_in(response, sizeof(response));
}

static void prepare_read_format_capacities(void) {
    uint8_t response[12] = {0};
    response[3] = 8;
    put_be32(&response[4], PICO_CONFIG_MSC_BLOCK_COUNT);
    response[8] = 0x02;
    response[9] = 0x00;
    response[10] = (uint8_t)(PICO_CONFIG_MSC_BLOCK_SIZE >> 8);
    response[11] = (uint8_t)PICO_CONFIG_MSC_BLOCK_SIZE;
    begin_data_in(response, sizeof(response));
}

static void prepare_read10(const uint8_t *cdb) {
    const uint32_t lba = get_be32(&cdb[2]);
    const uint32_t blocks = get_be16(&cdb[7]);
    const uint64_t end_lba = (uint64_t)lba + blocks;

    if (end_lba > PICO_CONFIG_MSC_BLOCK_COUNT) {
        set_sense(0x05, 0x21);
        begin_no_data(MSC_STATUS_FAIL);
        return;
    }

    msc.lba = lba;
    msc.data_offset = 0;
    msc.data_remaining = blocks * PICO_CONFIG_MSC_BLOCK_SIZE;
    if (msc.data_remaining > msc.expected)
        msc.data_remaining = msc.expected;
    msc.status = MSC_STATUS_PASS;
    msc.phase = MSC_PHASE_DISK_READ_IN;
}

static void handle_cbw(void) {
    const uint8_t *cdb = &msc.cbw[15];
    const uint8_t opcode = cdb[0];

    if (get_le32(&msc.cbw[0]) != MSC_CBW_SIGNATURE || msc.cbw[13] != 0 || msc.cbw[14] == 0 || msc.cbw[14] > 16) {
        msc.phase = MSC_PHASE_WAIT_CBW;
        return;
    }

    msc.tag = get_le32(&msc.cbw[4]);
    msc.expected = get_le32(&msc.cbw[8]);
    msc.actual = 0;
    msc.status = MSC_STATUS_PASS;

    switch (opcode) {
        case MSC_COMMAND_INQUIRY:
            prepare_inquiry();
            break;
        case MSC_COMMAND_REQUEST_SENSE:
            prepare_request_sense();
            break;
        case MSC_COMMAND_MODE_SENSE_6:
        case MSC_COMMAND_MODE_SENSE_10:
            prepare_mode_sense(opcode);
            break;
        case MSC_COMMAND_READ_CAPACITY_10:
            prepare_read_capacity();
            break;
        case MSC_COMMAND_READ_FORMAT_CAPACITIES:
            prepare_read_format_capacities();
            break;
        case MSC_COMMAND_READ_10:
            prepare_read10(cdb);
            break;
        case MSC_COMMAND_WRITE_10:
            set_sense(0x07, 0x27);
            msc.data_remaining = msc.expected;
            msc.status = MSC_STATUS_FAIL;
            msc.phase = msc.data_remaining ? MSC_PHASE_DATA_OUT : MSC_PHASE_RESPONSE_IN;
            break;
        case MSC_COMMAND_TEST_UNIT_READY:
        case MSC_COMMAND_START_STOP_UNIT:
        case MSC_COMMAND_PREVENT_ALLOW:
        case MSC_COMMAND_SYNCHRONIZE_CACHE:
            begin_no_data(MSC_STATUS_PASS);
            break;
        default:
            set_sense(0x05, 0x20);
            begin_no_data(MSC_STATUS_FAIL);
            break;
    }
}

static bool send_csw(void) {
    uint8_t csw[MSC_CSW_LENGTH] = {0};
    put_le32(&csw[0], MSC_CSW_SIGNATURE);
    put_le32(&csw[4], msc.tag);
    put_le32(&csw[8], msc.expected - msc.actual);
    csw[12] = msc.status;

    if (!usb_endpoint_in_is_inactive(&usb_endpoints_in[USB_ENDPOINT_IN_PICO_CONFIG_MSC]))
        return false;
    if (!usb_endpoint_in_send(&usb_endpoints_in[USB_ENDPOINT_IN_PICO_CONFIG_MSC], csw, sizeof(csw), TIME_IMMEDIATE, false))
        return false;

    msc.phase = MSC_PHASE_WAIT_CBW;
    return true;
}

static void send_response_chunk(void) {
    if (!usb_endpoint_in_is_inactive(&usb_endpoints_in[USB_ENDPOINT_IN_PICO_CONFIG_MSC]))
        return;

    if (msc.data_remaining == 0) {
        send_csw();
        return;
    }

    const uint32_t chunk = msc.data_remaining < PICO_CONFIG_MSC_EP_SIZE ? msc.data_remaining : PICO_CONFIG_MSC_EP_SIZE;
    if (!usb_endpoint_in_send(&usb_endpoints_in[USB_ENDPOINT_IN_PICO_CONFIG_MSC], &msc.response[msc.data_offset], chunk, TIME_IMMEDIATE, false))
        return;

    msc.data_offset += chunk;
    msc.data_remaining -= chunk;
    msc.actual += chunk;
}

static void send_read_data_chunk(void) {
    if (!usb_endpoint_in_is_inactive(&usb_endpoints_in[USB_ENDPOINT_IN_PICO_CONFIG_MSC]))
        return;

    if (msc.data_remaining == 0) {
        send_csw();
        return;
    }

    if (msc.data_offset % PICO_CONFIG_MSC_BLOCK_SIZE == 0)
        pico_config_msc_read_sector(msc.lba++, msc.sector);

    const uint32_t sector_offset = msc.data_offset % PICO_CONFIG_MSC_BLOCK_SIZE;
    const uint32_t chunk_in_sector = PICO_CONFIG_MSC_BLOCK_SIZE - sector_offset;
    const uint32_t chunk = msc.data_remaining < chunk_in_sector ? msc.data_remaining : chunk_in_sector;
    const uint32_t packet = chunk < PICO_CONFIG_MSC_EP_SIZE ? chunk : PICO_CONFIG_MSC_EP_SIZE;

    if (!usb_endpoint_in_send(&usb_endpoints_in[USB_ENDPOINT_IN_PICO_CONFIG_MSC], &msc.sector[sector_offset], packet, TIME_IMMEDIATE, false))
        return;

    msc.data_offset += packet;
    msc.data_remaining -= packet;
    msc.actual += packet;
}

void pico_config_msc_task(void) {
    if (USB_DRIVER.state != USB_ACTIVE) {
        reset_transport();
        return;
    }

    switch (msc.phase) {
        case MSC_PHASE_WAIT_CBW:
            if (usb_endpoint_out_receive(&usb_endpoints_out[USB_ENDPOINT_OUT_PICO_CONFIG_MSC], msc.cbw, sizeof(msc.cbw), TIME_IMMEDIATE))
                handle_cbw();
            break;
        case MSC_PHASE_RESPONSE_IN:
            send_response_chunk();
            break;
        case MSC_PHASE_DISK_READ_IN:
            send_read_data_chunk();
            break;
        case MSC_PHASE_DATA_OUT:
            if (msc.data_remaining == 0) {
                msc.phase = MSC_PHASE_RESPONSE_IN;
                send_csw();
                break;
            }
            if (usb_endpoint_out_receive(&usb_endpoints_out[USB_ENDPOINT_OUT_PICO_CONFIG_MSC], msc.data_out,
                                         msc.data_remaining < PICO_CONFIG_MSC_EP_SIZE ? msc.data_remaining : PICO_CONFIG_MSC_EP_SIZE,
                                         TIME_IMMEDIATE)) {
                const uint32_t packet = msc.data_remaining < PICO_CONFIG_MSC_EP_SIZE ? msc.data_remaining : PICO_CONFIG_MSC_EP_SIZE;
                msc.data_remaining -= packet;
            }
            break;
    }
}

bool pico_config_msc_usb_requests_cb(USBDriver *usbp) {
    usb_control_request_t *setup = (usb_control_request_t *)usbp->setup;
    const uint8_t request_type = setup->bmRequestType & (USB_RTYPE_TYPE_MASK | USB_RTYPE_RECIPIENT_MASK);

    if (request_type != (USB_RTYPE_TYPE_CLASS | USB_RTYPE_RECIPIENT_INTERFACE) || setup->wIndex != PICO_CONFIG_INTERFACE)
        return false;

    if ((setup->bmRequestType & USB_RTYPE_DIR_MASK) == USB_RTYPE_DIR_DEV2HOST && setup->bRequest == MSC_REQUEST_GET_MAX_LUN && setup->wLength == 1) {
        static uint8_t max_lun = 0;
        usbSetupTransfer(usbp, &max_lun, sizeof(max_lun), NULL);
        return true;
    }

    if ((setup->bmRequestType & USB_RTYPE_DIR_MASK) == USB_RTYPE_DIR_HOST2DEV && setup->bRequest == MSC_REQUEST_RESET && setup->wLength == 0) {
        reset_transport();
        usbSetupTransfer(usbp, NULL, 0, NULL);
        return true;
    }

    return false;
}
