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

#pragma once

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define PICO_CONFIG_MSC_ENABLE 1
#define PICO_CONFIG_MSC_BLOCK_SIZE 512U
#define PICO_CONFIG_MSC_BLOCK_COUNT 128U
#define PICO_CONFIG_MSC_FAT_SECTORS 1U
#define PICO_CONFIG_MSC_ROOT_SECTOR 3U
#define PICO_CONFIG_MSC_DATA_SECTOR 4U
#define PICO_CONFIG_MSC_MAX_FILE_SIZE ((PICO_CONFIG_MSC_BLOCK_COUNT - PICO_CONFIG_MSC_DATA_SECTOR) * PICO_CONFIG_MSC_BLOCK_SIZE)
#define PICO_CONFIG_MSC_EP_SIZE 64U
#ifndef PICO_CONFIG_MSC_IN_CAPACITY
#    define PICO_CONFIG_MSC_IN_CAPACITY 4U
#endif
#ifndef PICO_CONFIG_MSC_OUT_CAPACITY
#    define PICO_CONFIG_MSC_OUT_CAPACITY 4U
#endif

struct USBDriver;
typedef struct USBDriver USBDriver;

bool pico_config_msc_usb_requests_cb(USBDriver *usbp);
void pico_config_msc_task(void);
void pico_config_msc_read_sector(uint32_t lba, uint8_t *buffer);

extern const uint8_t pico_config_page[];
extern const size_t pico_config_page_size;
