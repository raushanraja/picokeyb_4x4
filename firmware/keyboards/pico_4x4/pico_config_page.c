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

/* Self-contained configuration page served from the Pico's virtual USB drive. */

#include <stddef.h>
#include <stdint.h>

#include "pico_config_msc.h"

const uint8_t pico_config_page[] =
    "<!doctype html>\n"
    "<html lang=\"en\"><head><meta charset=\"utf-8\">"
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
    "<title>Pico 4x4 Configurator</title>"
    "<style>"
    ":root{color-scheme:dark;font:15px system-ui,sans-serif;background:#111827;color:#e5e7eb}"
    "body{max-width:980px;margin:0 auto;padding:24px}"
    "h1{margin:0 0 6px;color:#93c5fd}h2{font-size:18px;margin:22px 0 8px}"
    "p{color:#a5b4fc}.bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap}"
    "button{border:0;border-radius:7px;padding:9px 14px;background:#2563eb;color:#fff;cursor:pointer}"
    "button.secondary{background:#374151}button:disabled{opacity:.5;cursor:default}"
    "#status{padding:8px 0;color:#fbbf24}.layers{display:flex;gap:6px;flex-wrap:wrap;margin:14px 0}"
    ".layers button.active{background:#16a34a}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}"
    ".key{background:#1f2937;border:1px solid #374151;border-radius:8px;padding:10px;min-height:72px}"
    ".key label{display:block;color:#93c5fd;font-size:12px;margin-bottom:5px}"
    ".key input{box-sizing:border-box;width:100%;background:#0f172a;color:#f9fafb;border:1px solid #4b5563;border-radius:5px;padding:7px;font:14px ui-monospace,monospace}"
    ".name{display:block;color:#9ca3af;font-size:11px;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    ".note{font-size:12px;color:#9ca3af}.danger{color:#fca5a5}"
    "</style></head><body>"
    "<h1>Pico 4x4 Configurator</h1>"
    "<p>This page is stored in the Pico firmware. Connect the keyboard, edit any layer, and save.</p>"
    "<div class=\"bar\"><button id=\"connect\">Connect</button>"
    "<button id=\"read\" class=\"secondary\" disabled>Reload</button>"
    "<button id=\"save\" disabled>Save to Pico</button>"
    "<button id=\"reset\" class=\"secondary\" disabled>Reset keymaps</button></div>"
    "<div id=\"status\">Disconnected</div><div id=\"layers\" class=\"layers\"></div>"
    "<h2 id=\"layer-title\">Connect to view layers</h2><div id=\"grid\" class=\"grid\"></div>"
    "<p class=\"note\">Values are QMK keycodes in hexadecimal. 0x0001 is transparent and 0x0000 is no key."
    " Custom profile keycodes are preserved as raw values.</p>"
    "<script>"
    "const VID=0x4449,PID=0x0001,ROWS=4,COLS=4,KEYS=ROWS*COLS;"
    "const CMD={reset:0x06,getLayerCount:0x11,getBuffer:0x12,setBuffer:0x13};"
    "const labels=['1','2','3','4','5','6','7','8','9','10','11','12','13','14','15','16'];"
    "const layerNames=['Windows M1','Windows M2','Linux M1','Linux M2','Windows Fn','Linux Fn','Windows M2 Fn'];"
    "const names={0x0000:'KC_NO',0x0001:'KC_TRNS',0x0004:'KC_A',0x0005:'KC_B',0x0006:'KC_C',0x0007:'KC_D',0x0008:'KC_E',0x0009:'KC_F',0x000a:'KC_G',0x000b:'KC_H',0x000c:'KC_I',0x000d:'KC_J',0x000e:'KC_K',0x000f:'KC_L',0x0010:'KC_M',0x0011:'KC_N',0x0012:'KC_O',0x0013:'KC_P',0x0014:'KC_Q',0x0015:'KC_R',0x0016:'KC_S',0x0017:'KC_T',0x0018:'KC_U',0x0019:'KC_V',0x001a:'KC_W',0x001b:'KC_X',0x001c:'KC_Y',0x001d:'KC_Z',0x0028:'KC_ENT',0x0029:'KC_ESC',0x002a:'KC_BSPC',0x002b:'KC_TAB',0x004f:'KC_RGHT',0x0050:'KC_LEFT',0x0051:'KC_DOWN',0x0052:'KC_UP'};"
    "let device=null,layerCount=0,keymap=new Uint8Array(),activeLayer=0,pending=[];"
    "const $=id=>document.getElementById(id);"
    "function status(text){$('status').textContent=text}"
    "function hex(value){return '0x'+value.toString(16).padStart(4,'0').toUpperCase()}"
    "function request(id,data=[]){return new Promise((resolve,reject)=>{if(!device||!device.opened)return reject(new Error('not connected'));const p=new Uint8Array(32);p[0]=id;data.forEach((v,i)=>p[i+1]=v);pending.push({id,resolve,reject});device.sendReport(0,p).catch(error=>{pending=pending.filter(item=>item.resolve!==resolve);reject(error)})})}"
    "function onReport(event){const data=new Uint8Array(event.data.buffer);const index=pending.findIndex(item=>item.id===data[0]);if(index>=0){const item=pending.splice(index,1)[0];item.resolve(data)}}"
    "async function connect(){if(device&&device.opened)return;const list=await navigator.hid.requestDevice({filters:[{vendorId:VID,productId:PID}]});if(!list.length)return;device=list[0];device.addEventListener('inputreport',onReport);await device.open();$('connect').disabled=true;$('read').disabled=false;$('save').disabled=false;$('reset').disabled=false;status('Connected');await readKeymap()}"
    "async function readKeymap(){status('Reading keymap…');const countResponse=await request(CMD.getLayerCount);layerCount=countResponse[1];if(!layerCount||layerCount>32)throw new Error('invalid layer count');keymap=new Uint8Array(layerCount*KEYS*2);for(let offset=0;offset<keymap.length;offset+=28){const size=Math.min(28,keymap.length-offset);const response=await request(CMD.getBuffer,[offset>>8,offset&255,size]);keymap.set(response.slice(4,4+size),offset)}renderLayers();renderGrid();status('Loaded '+layerCount+' layers')}"
    "async function writeKeymap(){status('Saving keymap…');for(let offset=0;offset<keymap.length;offset+=28){const size=Math.min(28,keymap.length-offset);const data=[offset>>8,offset&255,size,...keymap.slice(offset,offset+size)];await request(CMD.setBuffer,data)}status('Saved to persistent Pico flash')}"
    "async function resetKeymap(){if(!confirm('Reset all layers to firmware defaults?'))return;await request(CMD.reset);await readKeymap()}"
    "function renderLayers(){const root=$('layers');root.innerHTML='';for(let i=0;i<layerCount;i++){const b=document.createElement('button');b.textContent=layerNames[i]||('Layer '+i);b.className=i===activeLayer?'active':'';b.onclick=()=>{activeLayer=i;renderLayers();renderGrid()};root.appendChild(b)}}"
    "function renderGrid(){if(!layerCount){return}$('layer-title').textContent=layerNames[activeLayer]||('Layer '+activeLayer);const root=$('grid');root.innerHTML='';const base=activeLayer*KEYS*2;for(let i=0;i<KEYS;i++){const offset=base+i*2,value=(keymap[offset]<<8)|keymap[offset+1];const box=document.createElement('div');box.className='key';const label=document.createElement('label');label.textContent=labels[i];const input=document.createElement('input');input.value=hex(value);input.spellcheck=false;input.onchange=()=>{const parsed=input.value.trim().replace(/^0x/i,'');const next=Number.parseInt(parsed,16);if(!Number.isInteger(next)||next<0||next>65535){input.value=hex(value);status('Invalid keycode');return}keymap[offset]=next>>8;keymap[offset+1]=next&255;name.textContent=names[next]||'QMK keycode '+hex(next)};const name=document.createElement('span');name.className='name';name.textContent=names[value]||'QMK keycode '+hex(value);box.append(label,input,name);root.appendChild(box)}}"
    "$('connect').onclick=()=>connect().catch(error=>status('Connection error: '+error.message));$('read').onclick=()=>readKeymap().catch(error=>status('Read error: '+error.message));$('save').onclick=()=>writeKeymap().catch(error=>status('Save error: '+error.message));$('reset').onclick=()=>resetKeymap().catch(error=>status('Reset error: '+error.message));"
    "if(!navigator.hid)status('WebHID is unavailable; use Chrome or Chromium')"
    "</script></body></html>\n";

_Static_assert((sizeof(pico_config_page) - 1U) <= PICO_CONFIG_MSC_MAX_FILE_SIZE, "Pico configurator page is too large for its virtual drive");

const size_t pico_config_page_size = sizeof(pico_config_page) - 1U;
