'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const repoRoot = path.resolve(__dirname, '..', '..');
const hookPath = path.resolve(__dirname, 'hook_wasm_compiler.js');
const testsDir = path.join(repoRoot, 'compiler', 'tests');

const extraArgs = process.argv.slice(2);
const testFiles = extraArgs.length > 0
  ? extraArgs
  : fs.readdirSync(testsDir)
      .filter((name) => name.endsWith('.test.js'))
      .sort()
      .map((name) => path.join('compiler', 'tests', name));

const existingNodeOptions = process.env.NODE_OPTIONS ? process.env.NODE_OPTIONS.trim() : '';
const requireFlag = `--require ${hookPath}`;
const nodeOptions = existingNodeOptions ? `${existingNodeOptions} ${requireFlag}` : requireFlag;

const result = spawnSync(process.execPath, ['--test', ...testFiles], {
  cwd: repoRoot,
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_OPTIONS: nodeOptions,
  },
});

if (result.error) {
  console.error(result.error);
  process.exit(1);
}

process.exit(result.status === null ? 1 : result.status);
