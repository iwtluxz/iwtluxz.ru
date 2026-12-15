#!/bin/sh
set -eu
cd "$(dirname "$0")"
rustc --edition 2021 --target wasm32-unknown-unknown --crate-type cdylib \
  -C opt-level=z -C panic=abort -C strip=symbols layout.rs -o layout.wasm "$@"
node --input-type=module <<'JS'
import fs from 'node:fs';
const path = '../media-catalog.js';
const code = fs.readFileSync(path,'utf8');
const pattern = /atob\('(?:WASM_BYTES|AGFzbQ[A-Za-z0-9+/=]+)'\)/;
if (!pattern.test(code)) throw Error('layout payload missing');
fs.writeFileSync(path,code.replace(pattern,"atob('"+fs.readFileSync('layout.wasm').toString('base64')+"')"));
JS
