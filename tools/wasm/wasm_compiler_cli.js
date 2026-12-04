#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { createPortableWasmHost } = require('./maia_wasm_host');

const args = process.argv.slice(2);
const fileIdx = args.indexOf('--file');
const cppOutIdx = args.indexOf('--cpp-out');
const irJsonOutIdx = args.indexOf('--ir-json-out');
const inputFile = fileIdx >= 0 ? args[fileIdx + 1] : null;
const cppOutFile = cppOutIdx >= 0 ? args[cppOutIdx + 1] : null;
const irJsonOutFile = irJsonOutIdx >= 0 ? args[irJsonOutIdx + 1] : null;

if (!inputFile) {
  console.error('Missing --file');
  process.exit(1);
}

const wasmBytes = fs.readFileSync(path.resolve(__dirname, '../../dist/maiajs_bundle.wasm'));
const host = createPortableWasmHost({
  fs,
  argv: ['maiajs', ...args],
  env: process.env
});

host.compileJs(wasmBytes, inputFile, {
  strictLowering: args.includes('--strict-lowering'),
  emitIr: Boolean(irJsonOutFile),
  emitCpp: Boolean(cppOutFile || !irJsonOutFile)
}).then(({ cpp, ir }) => {
  if (irJsonOutFile && ir) {
    fs.mkdirSync(path.dirname(path.resolve(irJsonOutFile)), { recursive: true });
    fs.writeFileSync(irJsonOutFile, JSON.stringify(ir, null, 2) + '\n', 'utf8');
  }
  if (cpp !== null) {
    if (cppOutFile) {
      fs.mkdirSync(path.dirname(path.resolve(cppOutFile)), { recursive: true });
      fs.writeFileSync(cppOutFile, cpp, 'utf8');
    } else {
      process.stdout.write(cpp);
    }
  }
}).catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
