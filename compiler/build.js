#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const SCRIPT_DIR = __dirname;
const REPO_DIR = path.resolve(SCRIPT_DIR, '..');
const TREX_JS = path.join(REPO_DIR, 'maiacc', 'bin', 'tREx.js');
const TREX_SH = path.join(REPO_DIR, 'maiacc', 'bin', 'tREx.sh');

function main() {
  const grammarFile = path.join(REPO_DIR, 'grammar', 'EcmaScript.ebnf');
  const outParser = path.join(SCRIPT_DIR, 'ecmascript-parser.js');

  if (fs.existsSync(TREX_JS)) {
    execFileSync(process.execPath, [TREX_JS, grammarFile, outParser], { stdio: 'inherit' });
  } else if (fs.existsSync(TREX_SH)) {
    execFileSync('bash', [TREX_SH, grammarFile, outParser], { stdio: 'inherit' });
  } else {
    console.error(`Erro: tREx nao encontrado no submodulo requerido '${TREX_JS}'.`);
    process.exit(127);
  }
}

main();
