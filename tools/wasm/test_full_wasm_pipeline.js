'use strict';

const assert = require('assert');
const { createMemoryVfs, createPortableWasmHost, compileJsPipelineWasm } = require('./maia_wasm_host');

async function main() {
  const sampleJs = [
    'function add(a, b) {',
    '  return a + b;',
    '}',
    'function main() {',
    '  return add(20, 22);',
    '}'
  ].join('\n');

  const vfs = createMemoryVfs({ '/virtual/add.js': sampleJs });
  const { cpp, c, wat, wasm } = await compileJsPipelineWasm({
    fs: vfs,
    inputFile: '/virtual/add.js'
  });

  assert.ok(cpp && cpp.includes('add('), 'Expected C++ output');
  assert.ok(c && c.includes('add__ii'), 'Expected C output with add__ii');
  assert.ok(wat && wat.includes('(func $add__ii'), 'Expected WAT output with $add__ii');
  assert.ok(wasm && wasm.length > 8, 'Expected non-empty WASM binary');

  const execHost = createPortableWasmHost();
  const { instance } = await execHost.instantiate(wasm);
  assert.strictEqual(typeof instance.exports.add__ii, 'function', 'Expected add__ii export');
  assert.strictEqual(typeof instance.exports.main, 'function', 'Expected main export');
  assert.strictEqual(instance.exports.main(), 42, 'Expected main() === 42');
  console.log(`[full-wasm-pipeline] PASS (cpp=${cpp.length}B, c=${c.length}B, wat=${wat.length}B, wasm=${wasm.length}B)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
