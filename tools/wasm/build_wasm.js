#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '../..');
const OUT_DIR = path.join(ROOT_DIR, 'out');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(DIST_DIR, { recursive: true });

const bundleJs = path.join(OUT_DIR, 'maiajs_bundle.js');
const bundleCpp = path.join(OUT_DIR, 'maiajs_bundle.cpp');
const bundleC = path.join(OUT_DIR, 'maiajs_bundle.c');
const bundleWat = path.join(OUT_DIR, 'maiajs_bundle.wat');
const bundleWasm = path.join(DIST_DIR, 'maiajs_bundle.wasm');

// 1. Assemble bundle JS
execFileSync(process.execPath, [path.join(ROOT_DIR, 'tools/wasm/build_bundle.js'), bundleJs], {
  cwd: ROOT_DIR,
  stdio: 'inherit'
});

// 2. Transpile JS -> C++
execFileSync(
  process.execPath,
  [path.join(ROOT_DIR, 'compiler/ecmascript-compiler.js'), '--file', bundleJs, '--cpp-out', bundleCpp],
  { cwd: ROOT_DIR, stdio: 'inherit' }
);

// 3. Transpile C++ -> C (strip first 2 banner lines printed by cpp-compiler.js)
const cppStdout = execFileSync(
  process.execPath,
  [path.join(ROOT_DIR, 'maiacpp/compiler/cpp-compiler.js'), bundleCpp],
  { cwd: ROOT_DIR, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
);
const lines = cppStdout.split(/\r?\n/);
fs.writeFileSync(bundleC, lines.slice(2).join('\n'), 'utf8');

// 4. Patch WASM runtime libc/malloc into bundle C
execFileSync(process.execPath, [path.join(ROOT_DIR, 'tools/wasm/patch_bundle_c_runtime.js'), bundleC], {
  cwd: ROOT_DIR,
  stdio: 'inherit'
});

// 5. Compile C -> WAT (in a child process with 8 GB heap limit)
const cToWatScript = `
const fs = require('fs');
const { compileSource } = require(${JSON.stringify(path.join(ROOT_DIR, 'maiac/compiler/c-compiler.js'))});
const src = fs.readFileSync(${JSON.stringify(bundleC)}, 'utf8');
const r = compileSource(src, { validate: false, serializeParseTrees: false });
fs.writeFileSync(${JSON.stringify(bundleWat)}, r.wat, 'utf8');
`;
execFileSync(process.execPath, ['--max-old-space-size=8192', '-e', cToWatScript], {
  cwd: ROOT_DIR,
  stdio: 'inherit'
});

// 6. Assemble WAT -> WASM and validate
const watToWasmScript = `
const fs = require('fs');
const WatAssembler = require(${JSON.stringify(path.join(ROOT_DIR, 'maiac/maiawasm/assembler/wat-assembler.js'))});
const wat = fs.readFileSync(${JSON.stringify(bundleWat)}, 'utf8');
const wasm = new WatAssembler().assemble(wat);
new WebAssembly.Module(wasm);
fs.writeFileSync(${JSON.stringify(bundleWasm)}, wasm);
fs.unlinkSync(${JSON.stringify(bundleWat)});
`;
execFileSync(process.execPath, ['--max-old-space-size=4096', '-e', watToWasmScript], {
  cwd: ROOT_DIR,
  stdio: 'inherit'
});

console.log(`[build:wasm] Generated ${bundleWasm}`);
