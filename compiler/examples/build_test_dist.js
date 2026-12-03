#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const SCRIPT_DIR = __dirname;
const ROOT_DIR = path.resolve(SCRIPT_DIR, '../..');
const WEBCPP_JS = path.join(ROOT_DIR, 'maiacpp', 'bin', 'webcpp.js');
const WEBJS_JS = path.join(ROOT_DIR, 'bin', 'webjs.js');

if (!fs.existsSync(WEBCPP_JS)) {
  console.error(`ERROR: webcpp.js not found at ${WEBCPP_JS}`);
  process.exit(1);
}

console.log(`Using webcpp: ${WEBCPP_JS}`);

fs.rmSync(path.join(SCRIPT_DIR, 'dist'), { recursive: true, force: true });
fs.rmSync(path.join(SCRIPT_DIR, 'out'), { recursive: true, force: true });

console.log('==> webjs: compile');
execFileSync(
  process.execPath,
  [
    WEBJS_JS,
    '--file',
    path.join(ROOT_DIR, 'compiler', 'examples', 'test.js'),
    '--cpp-out',
    path.join(SCRIPT_DIR, 'test.cpp'),
    '--no-webcpp'
  ],
  { cwd: SCRIPT_DIR, stdio: 'inherit' }
);

console.log('==> webcpp: create dist (browser + node)');
execFileSync(
  process.execPath,
  [WEBCPP_JS, path.join(SCRIPT_DIR, 'test.cpp'), '--dist', '--out-dir', 'dist', '--name', 'test'],
  { cwd: SCRIPT_DIR, stdio: 'inherit' }
);

console.log('==> dist node runner');
const timeoutSecs = Number(process.env.DIST_TIMEOUT || 20);
try {
  execFileSync(
    process.execPath,
    [path.join(SCRIPT_DIR, 'dist', 'node-runner.js')],
    { cwd: SCRIPT_DIR, stdio: 'inherit', timeout: timeoutSecs * 1000 }
  );
} catch (e) {
  console.error(`ERROR: dist runner timeout/failure after ${timeoutSecs}s`);
  process.exit(1);
}

console.log('==> All steps OK');
