#!/usr/bin/env node
'use strict';

const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { execFile, execFileSync, spawn } = require('child_process');

const EXAMPLES_DIR = __dirname;
const REPO_ROOT = path.resolve(EXAMPLES_DIR, '../..');
const WEBJS_JS = path.join(REPO_ROOT, 'bin', 'webjs.js');
const CDP_PROBE_JS = path.join(EXAMPLES_DIR, 'validate_browser_runner_cdp.js');

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm'
};

const CASES = {
  'browser:es8': [
    {
      sourceFile: 'full_es8_test.js',
      appName: 'full_es8_test',
      runWaitMs: 12000,
      markers: [
        'ES8 SYNTAX TESTER - compatibility mode',
        '--- SECTION 1: OPERATORS ---',
        '--- SECTION 8: PROMISES ---',
        '--- SECTION 13: REFLECT + COLLECTIONS ---',
        'promise chain result: 13',
        'promise result: AB',
        'ES8 SYNTAX TEST COMPLETE (compatibility mode)',
        '[webc] program returned: 0'
      ]
    }
  ],
  'browser:async': [
    {
      sourceFile: 'async_state_machine_browser.js',
      appName: 'async_state_machine',
      runWaitMs: 4000,
      markers: [
        'async start',
        'async resumed',
        '[webc] program returned: 0'
      ]
    }
  ],
  'browser:async-locals': [
    {
      sourceFile: 'async_locals_across_await.js',
      appName: 'async_locals_across_await',
      runWaitMs: 4000,
      markers: [
        'async local start',
        'async local retained',
        '[webc] program returned: 0'
      ]
    }
  ],
  'browser:async-nested-loops': [
    {
      sourceFile: 'async_nested_for_while.js',
      appName: 'async_nested_for_while',
      runWaitMs: 4000,
      markers: [
        'async nested for while iteration',
        'async nested for while resumed',
        'async nested for while outer tail',
        'async nested for while done',
        '[webc] program returned: 0'
      ]
    },
    {
      sourceFile: 'async_nested_while_for.js',
      appName: 'async_nested_while_for',
      runWaitMs: 4000,
      markers: [
        'async nested while for iteration',
        'async nested while for resumed',
        'async nested while for outer tail',
        'async nested while for done',
        '[webc] program returned: 0'
      ]
    },
    {
      sourceFile: 'async_nested_for_while_break.js',
      appName: 'async_nested_for_while_break',
      runWaitMs: 4000,
      markers: [
        'async nested break before await',
        'async nested break after await',
        'async nested break outer tail',
        'async nested break done',
        '[webc] program returned: 0'
      ]
    },
    {
      sourceFile: 'async_nested_for_while_continue.js',
      appName: 'async_nested_for_while_continue',
      runWaitMs: 4000,
      markers: [
        'async nested continue before await',
        'async nested continue after await',
        'async nested continue outer tail',
        'async nested continue done',
        '[webc] program returned: 0'
      ]
    }
  ],
  'browser:promise-object': [
    {
      sourceFile: 'es8_promise_object_computed_test.js',
      appName: 'es8_promise_object_computed_test',
      runWaitMs: 12000,
      markers: [
        'es8 promise object: 7 22 ready',
        '[webc] program returned: 0'
      ]
    }
  ]
};

function findChromeBinary() {
  if (process.env.CHROME_BIN) {
    if (!fs.existsSync(process.env.CHROME_BIN)) {
      throw new Error(`CHROME_BIN not found: ${process.env.CHROME_BIN}`);
    }
    return process.env.CHROME_BIN;
  }

  const candidates = [];
  if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium'
    );
  } else if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || '';
    const programFiles = process.env.PROGRAMFILES || 'C:\\Program Files';
    const programFilesX86 = process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)';
    candidates.push(
      path.join(programFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(programFilesX86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe')
    );
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/snap/bin/chromium'
    );
  }

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `Chrome/Chromium binary not found. Set CHROME_BIN to your Chrome executable. Checked: ${candidates.join(', ')}`
  );
}

function startStaticServer(rootDir, requestedPort) {
  return new Promise((resolve, reject) => {
    const root = path.resolve(rootDir);
    const server = http.createServer((request, response) => {
      const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
      const filePath = path.resolve(root, pathname === '/' ? 'browser-runner.html' : `.${pathname}`);
      if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
        response.writeHead(403);
        response.end('Forbidden');
        return;
      }
      fs.readFile(filePath, (error, content) => {
        if (error) {
          response.writeHead(error.code === 'ENOENT' ? 404 : 500);
          response.end(error.code === 'ENOENT' ? 'Not found' : 'Server error');
          return;
        }
        response.writeHead(200, {
          'Content-Type': CONTENT_TYPES[path.extname(filePath)] || 'application/octet-stream'
        });
        response.end(content);
      });
    });

    server.on('error', reject);
    server.listen(requestedPort, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

function launchChromeAndGetCdpUrl(chromeBin, userDataDir, logPath) {
  return new Promise((resolve, reject) => {
    const chromeLogStream = fs.createWriteStream(logPath, { flags: 'a' });
    const child = spawn(
      chromeBin,
      [
        '--headless=new',
        '--disable-gpu',
        '--disable-background-networking',
        '--no-first-run',
        '--no-default-browser-check',
        `--user-data-dir=${userDataDir}`,
        '--remote-debugging-port=0',
        'about:blank'
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] }
    );

    let stderrBuf = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error(`Chrome did not expose DevTools within 10s. Log: ${logPath}`));
      }
    }, 10000);

    child.stderr.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      chromeLogStream.write(text);
      stderrBuf += text;
      const match = stderrBuf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (match && !settled) {
        settled = true;
        clearTimeout(timer);
        const wsUrl = match[1];
        const baseUrl = wsUrl.replace(/^ws:\/\//, 'http://').replace(/\/devtools\/.*$/, '');
        resolve({ child, baseUrl, chromeLogStream });
      }
    });

    child.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });

    child.on('exit', (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(`Chrome exited prematurely with code ${code}. Log: ${logPath}`));
      }
    });
  });
}

function stopChild(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null || child.signalCode !== null) {
      resolve();
      return;
    }
    const done = () => {
      clearTimeout(killTimer);
      resolve();
    };
    child.once('exit', done);
    try {
      child.kill('SIGTERM');
    } catch {
      done();
      return;
    }
    const killTimer = setTimeout(() => {
      if (child.exitCode === null && child.signalCode === null) {
        try {
          child.kill('SIGKILL');
        } catch {
          // ignore
        }
      }
      setTimeout(resolve, 250);
    }, 2000);
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function execFileAsync(file, args, options) {
  return new Promise((resolve, reject) => {
    execFile(file, args, options, (error, stdout, stderr) => {
      if (error) {
        if (stderr) {
          error.message = `${error.message}\n${stderr}`;
        }
        reject(error);
        return;
      }
      resolve(stdout);
    });
  });
}

async function cleanupTmpDir(tmpDir) {
  if (process.env.KEEP_TMP === '1') {
    console.error(`[validate-browser] keeping temp dir: ${tmpDir}`);
    return;
  }
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      return;
    } catch (err) {
      if (attempt === 9) {
        console.warn(`[validate-browser] warning: failed to remove ${tmpDir}: ${err.message}`);
        return;
      }
      await sleep(200);
    }
  }
}

async function runSingleCase(chromeBin, spec) {
  const sourceJs = process.env.BROWSER_SOURCE_JS || path.join(EXAMPLES_DIR, spec.sourceFile);
  const appName = process.env.BROWSER_APP_NAME || spec.appName;
  const runWaitMs = Number(process.env.BROWSER_RUN_WAIT_MS || spec.runWaitMs);
  const requestedPort = Number(process.env.BROWSER_PORT || 0);
  const requiredMarkers = process.env.BROWSER_REQUIRED_MARKERS
    ? process.env.BROWSER_REQUIRED_MARKERS.split(/\r?\n/).filter(Boolean)
    : spec.markers;

  if (!fs.existsSync(sourceJs)) {
    throw new Error(`Required source file not found: ${sourceJs}`);
  }
  if (!fs.existsSync(WEBJS_JS)) {
    throw new Error(`Required compiler entrypoint not found: ${WEBJS_JS}`);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'validate-browser-'));
  const cppOut = path.join(tmpDir, `${appName}.cpp`);
  const distDir = path.join(tmpDir, 'dist');
  const chromeLog = path.join(tmpDir, 'chrome.log');
  const chromeProfile = path.join(tmpDir, 'chrome-profile');
  const domOut = path.join(tmpDir, 'browser-dom.html');

  let serverInfo = null;
  let chromeInfo = null;

  try {
    console.log(`[validate-browser] building ${appName} dist through MaiaJS`);
    execFileSync(
      process.execPath,
      [WEBJS_JS, '--file', sourceJs, '--cpp-out', cppOut, '--out-dir', distDir, '--name', appName, '--dist'],
      { stdio: 'inherit', cwd: REPO_ROOT }
    );

    console.log('[validate-browser] serving temporary dist');
    serverInfo = await startStaticServer(distDir, requestedPort);

    console.log(`[validate-browser] running Chrome headless (${chromeBin})`);
    chromeInfo = await launchChromeAndGetCdpUrl(chromeBin, chromeProfile, chromeLog);

    const targetUrl = `http://127.0.0.1:${serverInfo.port}/browser-runner.html?app=${encodeURIComponent(appName)}`;
    const domHtml = await execFileAsync(
      process.execPath,
      [CDP_PROBE_JS, chromeInfo.baseUrl, targetUrl, String(runWaitMs)],
      { encoding: 'utf8', cwd: REPO_ROOT, maxBuffer: 16 * 1024 * 1024 }
    );
    fs.writeFileSync(domOut, domHtml, 'utf8');

    const missing = requiredMarkers.filter((marker) => !domHtml.includes(marker));
    if (missing.length > 0) {
      for (const m of missing) {
        console.error(`[validate-browser] missing browser marker: ${m}`);
      }
      throw new Error(`FAIL (${appName}): browser runner output did not reproduce all required markers.`);
    }

    console.log(`[validate-browser] PASS (${appName}): Chrome headless reproduced all required markers.`);
  } finally {
    if (chromeInfo) {
      await stopChild(chromeInfo.child);
      chromeInfo.chromeLogStream.end();
    }
    if (serverInfo) {
      await new Promise((resolve) => serverInfo.server.close(() => resolve()));
    }
    await cleanupTmpDir(tmpDir);
  }
}

async function main() {
  const arg = process.argv[2];
  if (!arg || arg === '--help' || arg === '-h') {
    console.log(`Usage: node compiler/examples/validate_browser.js <case|--all>\nCases: ${Object.keys(CASES).join(', ')}`);
    process.exit(arg ? 0 : 1);
  }

  const chromeBin = findChromeBinary();
  const keys = arg === '--all' ? Object.keys(CASES) : [arg];

  for (const key of keys) {
    const specs = CASES[key];
    if (!specs) {
      console.error(`Unknown browser test case: ${key}`);
      process.exit(1);
    }
    for (const spec of specs) {
      await runSingleCase(chromeBin, spec);
    }
  }
}

main().catch((err) => {
  console.error(`[validate-browser] ERROR: ${err.message}`);
  process.exit(1);
});
