'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const WASM_CLI = path.join(ROOT, 'tools/wasm/wasm_compiler_cli.js');
const CPP_COMPILER = path.join(ROOT, 'maiacpp/compiler/cpp-compiler.js');
const ECMASCRIPT_DIR = path.join(ROOT, 'compiler/ecmascript');

const modules = [
  path.join(ROOT, 'compiler/parse-tree-collector.js'),
  ...fs.readdirSync(ECMASCRIPT_DIR)
    .filter((name) => name.endsWith('.js'))
    .sort()
    .map((name) => path.join(ECMASCRIPT_DIR, name))
];

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'maiajs-bootstrap-'));

try {
  let passed = 0;
  for (const modPath of modules) {
    const rel = path.relative(ROOT, modPath);
    const outCpp = path.join(tmpDir, `${path.basename(modPath, '.js')}.cpp`);
    execFileSync(process.execPath, [WASM_CLI, '--file', modPath, '--cpp-out', outCpp], {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    const cpp = fs.readFileSync(outCpp, 'utf8');
    if (cpp.length === 0) {
      throw new Error(`Empty Stage 2 C++ output for ${rel}`);
    }
    passed += 1;
    console.log(`[bootstrap] PASS ${rel} (${cpp.length} bytes C++)`);
  }

  // Verify Stage 2 C++ compiles cleanly through MaiaCpp -> C on ast-utils.
  const astUtilsCpp = path.join(tmpDir, 'ast-utils.cpp');
  const cOut = execFileSync(process.execPath, [CPP_COMPILER, astUtilsCpp], {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
  if (!cOut || cOut.length < 1000) {
    throw new Error('Stage 2 ast-utils.cpp failed MaiaCpp -> C compilation');
  }
  console.log(`[bootstrap] PASS Stage 2 -> MaiaCpp -> C on ast-utils.js (${cOut.length} bytes C)`);
  console.log(`[bootstrap] Summary: ${passed}/${modules.length} modules compiled via dist/maiajs_bundle.wasm`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
