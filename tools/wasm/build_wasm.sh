#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUT_DIR="${ROOT_DIR}/out"
DIST_DIR="${ROOT_DIR}/dist"

mkdir -p "${OUT_DIR}" "${DIST_DIR}"

node "${ROOT_DIR}/tools/wasm/build_bundle.js" "${OUT_DIR}/maiajs_bundle.js"
node "${ROOT_DIR}/compiler/ecmascript-compiler.js" --file "${OUT_DIR}/maiajs_bundle.js" --cpp-out "${OUT_DIR}/maiajs_bundle.cpp"
node "${ROOT_DIR}/maiacpp/compiler/cpp-compiler.js" "${OUT_DIR}/maiajs_bundle.cpp" > "${OUT_DIR}/maiajs_bundle.c"
sed -i '1,2d' "${OUT_DIR}/maiajs_bundle.c"
node "${ROOT_DIR}/tools/wasm/patch_bundle_c_runtime.js" "${OUT_DIR}/maiajs_bundle.c"
node --max-old-space-size=8192 -e "
const fs = require('fs');
const { compileSource } = require('${ROOT_DIR}/maiac/compiler/c-compiler.js');
const src = fs.readFileSync('${OUT_DIR}/maiajs_bundle.c', 'utf8');
const r = compileSource(src, { validate: false, serializeParseTrees: false });
fs.writeFileSync('${OUT_DIR}/maiajs_bundle.wat', r.wat, 'utf8');
"
node --max-old-space-size=4096 -e "
const fs = require('fs');
const WatAssembler = require('${ROOT_DIR}/maiac/maiawasm/assembler/wat-assembler.js');
const wat = fs.readFileSync('${OUT_DIR}/maiajs_bundle.wat', 'utf8');
const wasm = new WatAssembler().assemble(wat);
new WebAssembly.Module(wasm);
fs.writeFileSync('${DIST_DIR}/maiajs_bundle.wasm', wasm);
fs.unlinkSync('${OUT_DIR}/maiajs_bundle.wat');
"
echo "[build:wasm] Generated ${DIST_DIR}/maiajs_bundle.wasm"
