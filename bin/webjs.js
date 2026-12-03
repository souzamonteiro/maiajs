#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const SCRIPT_DIR = __dirname;
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const WEBCPP_JS = path.join(REPO_ROOT, 'maiacpp', 'bin', 'webcpp.js');
const NODE_COMPILER_JS = path.join(REPO_ROOT, 'compiler', 'ecmascript-compiler.js');
const WASM_COMPILER_JS = path.join(REPO_ROOT, 'tools', 'wasm', 'wasm_compiler_cli.js');

function usage() {
  console.log(`Usage: webjs.js <input.js> [options]
   or: webjs.js --file <input.js> [options]

Options:
  --file FILE          Input JavaScript/ECMAScript source file.
  --out-dir DIR        Output directory (default: ./out).
  --wasm               Use self-hosted WASM compiler (dist/maiajs_bundle.wasm).
  --ast-show           Print AST tree from JS parser.
  --ast-xml-out FILE   Write AST XML file.
  --ast-json-out FILE  Write AST JSON file.
  --ir-json-out FILE   Write compiler IR JSON (placeholder).
  --cpp-out FILE       Write generated C++ file (default: <out-dir>/<name>.cpp).
  --strict-lowering    Fail when source requires an unsupported lowering path.
  --name NAME          Base output name (default: input filename stem).
  --no-webcpp          Only generate C++ (skip MaiaCpp webcpp.js invocation).
  -h, --help           Show help.

Dist behavior:
  --dist / --dist-run  Generate distribution artifacts through MaiaCpp webcpp.js.
                       Tests are not run automatically.
  --run-tests-before-dist
                       Optional preflight: runs full MaiaJS compiler suite
                       (\`node --test compiler/tests/*.test.js\`) before dist.

Any unknown options are forwarded to MaiaCpp webcpp.js (unless --no-webcpp).

Examples:
  webjs.js ./examples/app.js --ast-show --no-webcpp
  webjs.js ./examples/app.js --out-dir ./out --wat --wasm-out ./out/app.wasm
  webjs.js --file ./examples/app.js --name app --dist --run`);
}

function err(msg) {
  console.error(`Error: ${msg}`);
  process.exit(1);
}

function runFullCompilerSuite() {
  console.log('[webjs] running full compiler suite before dist build');
  const testsDir = path.join(REPO_ROOT, 'compiler', 'tests');
  const testFiles = fs.readdirSync(testsDir)
    .filter((name) => name.endsWith('.test.js'))
    .sort()
    .map((name) => path.join(testsDir, name));
  execFileSync(process.execPath, ['--test', ...testFiles], { cwd: REPO_ROOT, stdio: 'inherit' });
}

function copyDistWasmLibs(distDir, appWasmBasename) {
  fs.mkdirSync(distDir, { recursive: true });
  let copied = 0;
  let skipped = 0;
  const copiedLibNames = [];
  const libDir = path.join(REPO_ROOT, 'lib');

  if (fs.existsSync(libDir)) {
    for (const entry of fs.readdirSync(libDir)) {
      if (!entry.endsWith('.wasm')) continue;
      const src = path.join(libDir, entry);
      if (!fs.statSync(src).isFile()) continue;
      const stem = entry.slice(0, -5);
      if (entry === appWasmBasename || fs.existsSync(path.join(distDir, entry))) {
        skipped += 1;
        continue;
      }
      fs.copyFileSync(src, path.join(distDir, entry));
      const jsSidecar = path.join(libDir, `${stem}.js`);
      const dstJs = path.join(distDir, `${stem}.js`);
      if (fs.existsSync(jsSidecar) && !fs.existsSync(dstJs)) {
        fs.copyFileSync(jsSidecar, dstJs);
      }
      copiedLibNames.push(stem);
      copied += 1;
    }
  }

  console.log(`[webjs] dist libs copied: ${copied} (skipped: ${skipped})`);
  return copiedLibNames;
}

function patchManifestCopiedLibs(distDir, copiedLibNames, irJsonPath) {
  const manifestPath = path.join(distDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) return;

  const hasIr = Boolean(irJsonPath && fs.existsSync(irJsonPath));
  if (copiedLibNames.length === 0 && !hasIr) return;

  const ir = hasIr ? JSON.parse(fs.readFileSync(irJsonPath, 'utf8')) : null;
  const manifests = fs.readdirSync(distDir)
    .filter((name) => name === 'manifest.json' || name.endsWith('.manifest.json'));
  for (const name of manifests) {
    const p = path.join(distDir, name);
    const m = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (copiedLibNames.length > 0) {
      m.copiedLibraries = copiedLibNames;
    }
    if (ir && ir.asyncRuntime && Array.isArray(ir.asyncRuntime.resumeBridges)) {
      m.asyncRuntime = { resumeBridges: ir.asyncRuntime.resumeBridges };
    }
    fs.writeFileSync(p, `${JSON.stringify(m, null, 2)}\n`, 'utf8');
  }

  if (copiedLibNames.length > 0) {
    console.log(`[webjs] manifest patched: copiedLibraries → ${copiedLibNames.length} lib(s)`);
  }
  if (hasIr) {
    console.log(`[webjs] manifest patched: asyncRuntime.resumeBridges from ${path.basename(irJsonPath)}`);
  }
}

function main() {
  const argv = process.argv.slice(2);
  let inputFile = '';
  let outDir = '';
  let useWasm = process.env.WEBJS_USE_WASM === '1';
  let astShow = false;
  let astXmlOut = '';
  let astJsonOut = '';
  let irJsonOut = '';
  let cppOut = '';
  let name = '';
  let strictLowering = false;
  let noWebcpp = false;
  let hasDist = false;
  let runTestsBeforeDist = false;
  const forwardArgs = [];

  let i = 0;
  while (i < argv.length) {
    const arg = argv[i];
    if (arg === '--file') {
      if (i + 1 >= argv.length) err('missing value for --file');
      inputFile = argv[i + 1];
      i += 2;
    } else if (arg === '--out-dir') {
      if (i + 1 >= argv.length) err('missing value for --out-dir');
      outDir = argv[i + 1];
      i += 2;
    } else if (arg === '--wasm') {
      useWasm = true;
      i += 1;
    } else if (arg === '--ast-show') {
      astShow = true;
      i += 1;
    } else if (arg === '--ast-xml-out') {
      if (i + 1 >= argv.length) err('missing value for --ast-xml-out');
      astXmlOut = argv[i + 1];
      i += 2;
    } else if (arg === '--ast-json-out') {
      if (i + 1 >= argv.length) err('missing value for --ast-json-out');
      astJsonOut = argv[i + 1];
      i += 2;
    } else if (arg === '--ir-json-out') {
      if (i + 1 >= argv.length) err('missing value for --ir-json-out');
      irJsonOut = argv[i + 1];
      i += 2;
    } else if (arg === '--cpp-out') {
      if (i + 1 >= argv.length) err('missing value for --cpp-out');
      cppOut = argv[i + 1];
      i += 2;
    } else if (arg === '--strict-lowering') {
      strictLowering = true;
      i += 1;
    } else if (arg === '--name') {
      if (i + 1 >= argv.length) err('missing value for --name');
      name = argv[i + 1];
      i += 2;
    } else if (arg === '--no-webcpp') {
      noWebcpp = true;
      i += 1;
    } else if (arg === '--run-tests-before-dist') {
      runTestsBeforeDist = true;
      i += 1;
    } else if (arg === '-h' || arg === '--help') {
      usage();
      process.exit(0);
    } else if (arg === '--') {
      i += 1;
      while (i < argv.length) {
        forwardArgs.push(argv[i]);
        i += 1;
      }
    } else if (arg.startsWith('-')) {
      if (arg === '--dist' || arg === '--dist-run') {
        hasDist = true;
      }
      forwardArgs.push(arg);
      i += 1;
    } else if (!inputFile) {
      inputFile = arg;
      i += 1;
    } else {
      forwardArgs.push(arg);
      i += 1;
    }
  }

  const compilerJs = useWasm ? WASM_COMPILER_JS : NODE_COMPILER_JS;
  if (!noWebcpp && !fs.existsSync(WEBCPP_JS)) {
    err(`MaiaCpp webcpp.js not found in required submodule path: ${WEBCPP_JS}`);
  }
  if (!inputFile) err('missing input file');
  if (!fs.existsSync(inputFile)) err(`input file not found: ${inputFile}`);
  if (!fs.existsSync(compilerJs)) err(`compiler not found: ${compilerJs}`);

  if (!outDir) outDir = './out';
  fs.mkdirSync(outDir, { recursive: true });

  if (!name) {
    name = path.basename(inputFile, path.extname(inputFile));
  }
  if (!cppOut) cppOut = path.join(outDir, `${name}.cpp`);
  if (!astXmlOut) astXmlOut = path.join(outDir, `${name}.ast.xml`);
  if (!astJsonOut) astJsonOut = path.join(outDir, `${name}.ast.json`);
  if (!irJsonOut) irJsonOut = path.join(outDir, `${name}.ir.json`);

  if (noWebcpp && !process.env.WEBJS_FORCE_AST_OUTPUTS) {
    astXmlOut = '';
    astJsonOut = '';
    irJsonOut = '';
  }

  const compilerArgs = ['--file', inputFile, '--cpp-out', cppOut];
  if (astXmlOut) compilerArgs.push('--ast-xml-out', astXmlOut);
  if (astJsonOut) compilerArgs.push('--ast-json-out', astJsonOut);
  if (irJsonOut) compilerArgs.push('--ir-json-out', irJsonOut);
  if (astShow) compilerArgs.push('--ast-show');
  if (strictLowering) compilerArgs.push('--strict-lowering');

  console.log(`[webjs] transpiling JS -> C++: ${inputFile}`);
  if (hasDist && runTestsBeforeDist) {
    runFullCompilerSuite();
  }

  execFileSync(process.execPath, [compilerJs, ...compilerArgs], { stdio: 'inherit' });
  console.log(`[webjs] C++ emitted: ${cppOut}`);

  if (noWebcpp) {
    console.log('[webjs] --no-webcpp set, stopping after C++ emission');
    process.exit(0);
  }

  console.log(`[webjs] invoking MaiaCpp pipeline: ${WEBCPP_JS}`);
  const webcppArgs = [cppOut];
  if (hasDist && !forwardArgs.includes('--out-dir')) {
    webcppArgs.push('--out-dir', outDir);
  }
  if (name && !forwardArgs.includes('--name')) {
    webcppArgs.push('--name', name);
  }
  webcppArgs.push(...forwardArgs);
  execFileSync(process.execPath, [WEBCPP_JS, ...webcppArgs], { stdio: 'inherit' });

  if (hasDist) {
    const distDir = outDir || path.join(process.cwd(), 'dist');
    const distAppName = name || path.basename(cppOut);
    const copiedLibs = copyDistWasmLibs(distDir, `${distAppName}.wasm`);
    patchManifestCopiedLibs(distDir, copiedLibs, irJsonOut);
  }
}

main();
