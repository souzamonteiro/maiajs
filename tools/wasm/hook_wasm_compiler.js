'use strict';

const cp = require('child_process');
const path = require('path');

const TARGET = path.resolve(__dirname, '../../compiler/ecmascript-compiler.js');
const WASM_CLI = path.resolve(__dirname, 'wasm_compiler_cli.js');

const origSpawnSync = cp.spawnSync;
cp.spawnSync = function patchedSpawnSync(cmd, args, opts) {
  if (Array.isArray(args) && args.length > 0 && path.resolve(String(args[0])) === TARGET) {
    if (args.includes('--ir-json-out') && !args.includes('--cpp-out')) {
      return origSpawnSync.call(this, cmd, args, opts);
    }
    if (args.includes('--ir-json-out') && args.includes('--cpp-out')) {
      origSpawnSync.call(this, cmd, args, opts);
    }
    const nextArgs = [WASM_CLI, ...args.slice(1)];
    return origSpawnSync.call(this, cmd, nextArgs, opts);
  }
  return origSpawnSync.call(this, cmd, args, opts);
};
