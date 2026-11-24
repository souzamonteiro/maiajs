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
node --max-old-space-size=14336 "${ROOT_DIR}/maiac/tools/webc.js" "${OUT_DIR}/maiajs_bundle.c" -o "${OUT_DIR}/maiajs_bundle_out"
mv "${OUT_DIR}/maiajs_bundle_out.wasm" "${DIST_DIR}/maiajs_bundle.wasm"
echo "[build:wasm] Generated ${DIST_DIR}/maiajs_bundle.wasm"
