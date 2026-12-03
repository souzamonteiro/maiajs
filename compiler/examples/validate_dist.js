#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const SCRIPT_DIR = __dirname;
const REPO_ROOT = path.resolve(SCRIPT_DIR, '../..');
const WEBJS_JS = path.join(REPO_ROOT, 'bin', 'webjs.js');

const CASES = {
  'async:locals': {
    file: 'async_locals_across_await.js',
    name: 'async_locals_across_await',
    sourceExactLines: ['async local start', 'async local retained'],
    exactLines: ['async local start', 'async local retained', '[node-runner] program returned: 0'],
    successMessage: '[async-locals] source and WASM markers match'
  },
  'async:await-result': {
    file: 'async_await_result.js',
    name: 'async_await_result',
    sourceExactLines: ['async await result retained'],
    exactLines: ['async await result retained', '[node-runner] program returned: 0'],
    successMessage: '[async-await-result] source and WASM markers match'
  },
  'async:dynamic-value': {
    file: 'async_dynamic_value.js',
    name: 'async_dynamic_value',
    preload: `
      globalThis.getResponse = () => Promise.resolve({
        status: 201,
        meta: { status: 202 },
        score: 3.5,
        makeMeta() { return { status: this.meta.status, nested: { status: 303, score: 4.25, label: 'inner' }, score: 3.5, label: 'ready' }; },
        makeTaggedMeta(tag) { return { status: tag === 'ready' ? this.meta.status : 0 }; },
        useMeta(meta) { return meta.status; },
        sumValues(values) { return values[0] + values[1]; },
        readMeta(meta) { return meta.status; },
        readNestedMeta(meta) { return meta.nested.label === 'inner' ? 1 : 0; },
        describe(prefix) { return prefix + this.status; },
        combine(prefix, meta, scale) { return prefix + (meta.status * scale); },
        scale(value) { return this.status * value; },
        count(a, b) { return a + b; }
      });
      globalThis.getMessage = () => Promise.resolve('async dynamic string retained');
    `,
    substrings: [
      'async dynamic object retained',
      'async dynamic nested object retained',
      'async dynamic method object retained',
      'async dynamic method nested object retained',
      'async dynamic method nested fractional property retained',
      'async dynamic method nested string property retained',
      'async dynamic method object argument retained',
      'async dynamic method object argument with scalar retained',
      'async dynamic array argument retained',
      'async dynamic object argument retained',
      'async dynamic nested object argument retained',
      'async dynamic method fractional property retained',
      'async dynamic method string property retained',
      'ready',
      '3.5',
      '303',
      'async dynamic fractional object retained',
      'dynamic status: 201',
      'dynamic meta: 505',
      'async dynamic string method result retained',
      'async dynamic fractional method result retained',
      'async dynamic integer method result retained',
      '502.5',
      'async dynamic string retained'
    ],
    successMessage: '[async-dynamic-value] dynamic promise nested object and string reached resumed states'
  },
  'async:while-loop': {
    file: 'async_while_loop.js',
    name: 'async_while_loop',
    preload: 'globalThis.tick = () => Promise.resolve(0); globalThis.elseTick = () => Promise.resolve(0);',
    lineCounts: {
      'async while true branch': 1,
      'async while true branch resumed': 1,
      'async while false branch': 1,
      'async while false branch resumed': 1
    },
    substrings: ['async while done'],
    successMessage: '[async-while-loop] loop resumed twice and exited through its condition'
  },
  'async:for-loop': {
    file: 'async_for_loop.js',
    name: 'async_for_loop',
    preload: 'globalThis.tick = () => Promise.resolve(0);',
    lineCounts: {
      'async for iteration': 2,
      'async for resumed': 2
    },
    substrings: ['async for done'],
    successMessage: '[async-for-loop] loop resumed through its increment and condition'
  },
  'async:for-if-else': {
    file: 'async_for_if_else.js',
    name: 'async_for_if_else',
    preload: 'globalThis.firstTick = () => Promise.resolve(0); globalThis.secondTick = () => Promise.resolve(0);',
    lineCounts: {
      'async for true branch': 1,
      'async for true branch resumed': 1,
      'async for false branch': 1,
      'async for false branch resumed': 1
    },
    substrings: ['async for branches done'],
    successMessage: '[async-for-if-else] both branches resumed before the for increment'
  },
  'async:for-break': {
    file: 'async_for_break.js',
    name: 'async_for_break',
    preload: 'globalThis.tick = () => Promise.resolve(0);',
    lineCounts: {
      'async for break before await': 1,
      'async for break after await': 1,
      'async for break after loop': 1
    },
    successMessage: '[async-for-break] break resumed into the post-loop continuation'
  },
  'async:for-continue': {
    file: 'async_for_continue.js',
    name: 'async_for_continue',
    preload: 'globalThis.tick = () => Promise.resolve(0);',
    lineCounts: {
      'async for continue before await': 2,
      'async for continue after await': 2,
      'async for continue after loop': 1
    },
    successMessage: '[async-for-continue] continue resumed through the increment path'
  },
  'async:nested-for-while': {
    file: 'async_nested_for_while.js',
    name: 'async_nested_for_while',
    preload: 'globalThis.tick = () => Promise.resolve(0);',
    lineCounts: {
      'async nested for while iteration': 2,
      'async nested for while resumed': 2,
      'async nested for while outer tail': 2
    },
    substrings: ['async nested for while done'],
    successMessage: '[async-nested-for-while] inner loop returned through the outer increment path'
  },
  'async:nested-while-for': {
    file: 'async_nested_while_for.js',
    name: 'async_nested_while_for',
    preload: 'globalThis.tick = () => Promise.resolve(0);',
    lineCounts: {
      'async nested while for iteration': 2,
      'async nested while for resumed': 2,
      'async nested while for outer tail': 2
    },
    substrings: ['async nested while for done'],
    successMessage: '[async-nested-while-for] inner loop returned through the outer condition path'
  },
  'async:nested-for-while-break': {
    file: 'async_nested_for_while_break.js',
    name: 'async_nested_for_while_break',
    preload: 'globalThis.tick = () => Promise.resolve(0);',
    lineCounts: {
      'async nested break before await': 2,
      'async nested break after await': 2,
      'async nested break outer tail': 2
    },
    substrings: ['async nested break done'],
    successMessage: '[async-nested-for-while-break] inner break resumed through the outer increment path'
  },
  'async:nested-for-while-continue': {
    file: 'async_nested_for_while_continue.js',
    name: 'async_nested_for_while_continue',
    preload: 'globalThis.tick = () => Promise.resolve(0);',
    lineCounts: {
      'async nested continue before await': 2,
      'async nested continue after await': 2,
      'async nested continue outer tail': 2
    },
    substrings: ['async nested continue done'],
    successMessage: '[async-nested-for-while-continue] inner continue returned to its own condition'
  },
  'async:nested-if': {
    file: 'async_nested_if.js',
    name: 'async_nested_if',
    preload: 'globalThis.firstTick = () => Promise.resolve(0); globalThis.secondTick = () => Promise.resolve(0);',
    lineCounts: {
      'async nested false branch': 1,
      'async nested false branch resumed': 1,
      'async nested true branch': 0,
      'async nested true branch resumed': 0
    },
    substrings: ['async nested if done'],
    successMessage: '[async-nested-if] selected inner branch resumed correctly'
  },
  'async:while-break': {
    file: 'async_while_break.js',
    name: 'async_while_break',
    preload: 'globalThis.tick = () => Promise.resolve(0);',
    lineCounts: {
      'async break before await': 1,
      'async break after await': 1,
      'async break after loop': 1
    },
    successMessage: '[async-while-break] break resumed into the post-loop continuation'
  },
  'async:while-continue': {
    file: 'async_while_continue.js',
    name: 'async_while_continue',
    preload: 'globalThis.tick = () => Promise.resolve(0);',
    lineCounts: {
      'async continue before await': 2,
      'async continue after loop': 1
    },
    successMessage: '[async-while-continue] continue resumed at the loop condition'
  },
  'async:if-else-await': {
    file: 'async_if_else_await.js',
    name: 'async_if_else_await',
    preload: 'globalThis.thenTick = () => Promise.resolve(0); globalThis.elseTick = () => Promise.resolve(0);',
    substrings: ['async then after', 'async else after'],
    forbiddenSubstrings: ['should not run'],
    successMessage: '[async-if-else-await] selected async branches resumed independently'
  },
  'async:rejection': {
    file: 'async_rejection.js',
    name: 'async_rejection',
    preload: "globalThis.failLater = () => Promise.reject('async rejection caught');",
    substrings: ['async rejection caught'],
    successMessage: '[async-rejection] rejected promise reached the async catch handler'
  },
  'async:rejection-finally': {
    file: 'async_rejection_finally.js',
    name: 'async_rejection_finally',
    preload: "globalThis.failLater = () => Promise.reject('expected failure');",
    substrings: ['async rejection finally'],
    successMessage: '[async-rejection-finally] rejected promise executed the async finally handler'
  },
  'async:nested-rejection': {
    file: 'async_nested_rejection.js',
    name: 'async_nested_rejection',
    preload: "globalThis.failLater = () => Promise.reject('outer catch received rejection');",
    orderedSubstrings: ['inner finally ran', 'outer catch received rejection'],
    successMessage: '[async-nested-rejection] inner finally ran before the outer catch'
  },
  'async:catch-finally': {
    file: 'async_catch_finally.js',
    name: 'async_catch_finally',
    preload: "globalThis.failLater = () => Promise.reject('local catch received rejection');",
    orderedSubstrings: ['local catch received rejection', 'finally after catch', 'continued after catch finally'],
    successMessage: '[async-catch-finally] local catch, finally, and post-try continuation ran in order'
  },
  'async:if-guard': {
    file: 'async_if_guard.js',
    name: 'async_if_guard',
    preload: `
      globalThis.ready = () => Promise.resolve(1);
      globalThis.readySecond = () => Promise.resolve(2);
      globalThis.shouldNotRun = () => { throw new Error('disabled branch called first await'); };
      globalThis.shouldNotRunSecond = () => { throw new Error('disabled branch called second await'); };
    `,
    substrings: [
      'enabled branch continued',
      'enabled before await',
      'enabled after first await',
      'enabled after second await',
      'disabled else ran',
      'disabled branch continued'
    ],
    lineCounts: {
      'enabled after first await': 1,
      'enabled after second await': 1
    },
    forbiddenSubstrings: [
      'enabled else should not run',
      'disabled before await should not run',
      'disabled after first await should not run',
      'disabled after second await should not run'
    ],
    successMessage: '[async-if-guard] await follows the selected if branch and preserves continuation'
  },
  'async:concurrent-rejections': {
    file: 'async_concurrent_rejections.js',
    name: 'async_concurrent_rejections',
    preload: "globalThis.failFirst = () => Promise.reject('first rejection retained'); globalThis.failSecond = () => Promise.reject('second rejection retained');",
    substrings: ['first rejection retained', 'second rejection retained'],
    successMessage: '[async-concurrent-rejections] both rejected promises reached their own catch handlers'
  },
  'es8:promise-object': {
    file: 'es8_promise_object_computed_test.js',
    name: 'es8_promise_object_computed_test',
    sourceExactLines: ['es8 promise object: 7 22 ready'],
    exactLines: ['es8 promise object: 7 22 ready', '[node-runner] program returned: 0'],
    successMessage: '[es8-promise-object] source and WASM markers match'
  }
};

function runCase(caseName) {
  const spec = CASES[caseName];
  if (!spec) {
    console.error(`Unknown validation case: ${caseName}`);
    console.error(`Available cases: ${Object.keys(CASES).join(', ')}`);
    process.exit(1);
  }

  const sourcePath = path.join(SCRIPT_DIR, spec.file);
  if (spec.sourceExactLines) {
    const srcOut = execFileSync(process.execPath, [sourcePath], { encoding: 'utf8' });
    const srcLines = srcOut.replace(/\r\n/g, '\n').split('\n');
    for (const expected of spec.sourceExactLines) {
      if (!srcLines.includes(expected)) {
        console.error(`[${caseName}] source marker mismatch: ${expected}`);
        console.error(srcOut);
        process.exit(1);
      }
    }
  }

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), `maiajs-${spec.name}-`));
  try {
    const distDir = path.join(workDir, 'dist');
    const cppOut = path.join(workDir, `${spec.name}.cpp`);
    execFileSync(
      process.execPath,
      [WEBJS_JS, '--file', sourcePath, '--cpp-out', cppOut, '--dist', '--out-dir', distDir, '--name', spec.name],
      { cwd: REPO_ROOT, stdio: 'inherit' }
    );

    const runnerJs = path.join(distDir, 'node-runner.js');
    let output;
    if (spec.preload) {
      const code = `${spec.preload}\nrequire(process.argv[1]);`;
      output = execFileSync(process.execPath, ['-e', code, runnerJs], { encoding: 'utf8' });
    } else {
      output = execFileSync(process.execPath, [runnerJs], { encoding: 'utf8' });
    }
    if (!spec.sourceExactLines) {
      process.stdout.write(output);
    }

    const lines = output.replace(/\r\n/g, '\n').split('\n');

    if (spec.exactLines) {
      for (const expected of spec.exactLines) {
        if (!lines.includes(expected)) {
          console.error(`[${caseName}] compiled runtime marker mismatch: ${expected}`);
          console.error(output);
          process.exit(1);
        }
      }
    }

    if (spec.substrings) {
      for (const sub of spec.substrings) {
        if (!output.includes(sub)) {
          console.error(`[${caseName}] missing substring: ${sub}`);
          process.exit(1);
        }
      }
    }

    if (spec.forbiddenSubstrings) {
      for (const bad of spec.forbiddenSubstrings) {
        if (output.includes(bad)) {
          console.error(`[${caseName}] forbidden substring present: ${bad}`);
          process.exit(1);
        }
      }
    }

    if (spec.lineCounts) {
      for (const [line, expectedCount] of Object.entries(spec.lineCounts)) {
        const count = lines.filter((l) => l === line).length;
        if (count !== expectedCount) {
          console.error(`[${caseName}] expected ${expectedCount} occurrences of "${line}", got ${count}`);
          process.exit(1);
        }
      }
    }

    if (spec.orderedSubstrings) {
      let prevLineIdx = -1;
      for (const sub of spec.orderedSubstrings) {
        const idx = lines.findIndex((l) => l.includes(sub));
        if (idx === -1) {
          console.error(`[${caseName}] missing ordered substring: ${sub}`);
          process.exit(1);
        }
        if (idx <= prevLineIdx) {
          console.error(`[${caseName}] out-of-order substring: ${sub} (line ${idx + 1} <= ${prevLineIdx + 1})`);
          process.exit(1);
        }
        prevLineIdx = idx;
      }
    }

    console.log(spec.successMessage);
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

const arg = process.argv[2];
if (!arg) {
  console.error('Usage: node validate_dist.js <case-name|--all>');
  process.exit(1);
}
if (arg === '--all') {
  for (const caseName of Object.keys(CASES)) {
    runCase(caseName);
  }
} else {
  runCase(arg);
}
