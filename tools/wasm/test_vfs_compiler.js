'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { createMemoryVfs, createPortableWasmHost } = require('./maia_wasm_host');

async function main() {
  const wasmBytes = fs.readFileSync(path.resolve(__dirname, '../../dist/maiajs_bundle.wasm'));
  const sampleJs = [
    'function add(a, b) {',
    '  return a + b;',
    '}',
    'console.log("vfs sum:", add(20, 22));'
  ].join('\n');

  const vfs = createMemoryVfs({ '/virtual/hello.js': sampleJs });
  const host = createPortableWasmHost({
    fs: vfs,
    argv: ['maiajs', '--file', '/virtual/hello.js']
  });

  const { cpp, ir } = await host.compileJs(wasmBytes, '/virtual/hello.js', {
    emitIr: true,
    emitCpp: true
  });

  assert.ok(cpp && cpp.includes('add('), 'Expected C++ output with add()');
  assert.ok(cpp.includes('vfs sum:'), 'Expected C++ output with string literal');
  assert.ok(ir && ir.source === '/virtual/hello.js', 'Expected IR source to match virtual path');
  console.log(`[vfs-test] PASS (${cpp.length} bytes C++ generated purely in memory VFS)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
