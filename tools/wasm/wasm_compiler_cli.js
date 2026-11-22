'use strict';

const fs = require('fs');
const path = require('path');
const compilerDir = path.resolve(__dirname, '../../compiler');
const Parser = require(path.join(compilerDir, 'ecmascript-parser'));
const { ParseTreeCollector } = require(path.join(compilerDir, 'parse-tree-collector'));
const astUtils = require(path.join(compilerDir, 'ecmascript/ast-utils'));
const compilerDeps = Object.assign({}, astUtils);
const astCollectors = require(path.join(compilerDir, 'ecmascript/ast-collectors')).createAstCollectors(compilerDeps);
Object.assign(compilerDeps, astCollectors);
const literalLambdaLowering = require(path.join(compilerDir, 'ecmascript/literal-lambda-lowering')).createLiteralLambdaLowering(compilerDeps);
Object.assign(compilerDeps, literalLambdaLowering);
const promisesMod = require(path.join(compilerDir, 'ecmascript/promises'));
const iteratorsMod = require(path.join(compilerDir, 'ecmascript/iterators'));
const atomicsMod = require(path.join(compilerDir, 'ecmascript/atomics'));
const collectionsMod = require(path.join(compilerDir, 'ecmascript/collections'));
const closuresMod = require(path.join(compilerDir, 'ecmascript/closures'));

const args = process.argv.slice(2);
const fileIdx = args.indexOf('--file');
const cppOutIdx = args.indexOf('--cpp-out');
const inputFile = fileIdx >= 0 ? args[fileIdx + 1] : null;
const cppOutFile = cppOutIdx >= 0 ? args[cppOutIdx + 1] : null;
if (!inputFile) {
  console.error('Missing --file');
  process.exit(1);
}

const wasmBytes = fs.readFileSync(path.resolve(__dirname, '../../dist/maiajs_bundle.wasm'));
let memRef = null;
let instRef = null;
let nextPtr = 2097152;
const ptrToAst = new Map();
const astToPtr = new Map();
const regexTable = new Map();
let nextRegexId = 1;
const calledUnimpl = new Map();
let currentTree = null;

function readCStr(ptr) {
  if (!ptr || !memRef) return '';
  const mem = new Uint8Array(memRef.buffer);
  let out = '';
  let p = ptr >>> 0;
  while (p < mem.length && mem[p] !== 0) {
    out += String.fromCharCode(mem[p++]);
  }
  return out;
}

function writeCStr(str) {
  const bytes = Buffer.from(String(str) + '\0', 'utf8');
  const p = nextPtr;
  nextPtr = (nextPtr + bytes.length + 7) & ~7;
  if (p + bytes.length > memRef.buffer.byteLength) {
    memRef.grow(Math.ceil((p + bytes.length - memRef.buffer.byteLength) / 65536) + 4);
  }
  new Uint8Array(memRef.buffer).set(bytes, p);
  return p;
}

function allocAstNode(node) {
  if (!node || typeof node !== 'object') return 0;
  if (astToPtr.has(node)) return astToPtr.get(node);
  const objPtr = instRef.exports.maia_runtime_alloc_value__iiii(1, 0, 0, 0);
  astToPtr.set(node, objPtr);
  ptrToAst.set(objPtr, node);
  const setProp = (k, vPtr) => instRef.exports.maia_runtime_value_set_property__pvpvl(objPtr, writeCStr(k), BigInt(vPtr));
  if (node.kind) setProp('kind', writeCStr(node.kind));
  if (node.name) setProp('name', writeCStr(node.name));
  if (node.token) setProp('token', writeCStr(node.token));
  if (node.value !== undefined) setProp('value', writeCStr(node.value));
  if (Array.isArray(node.children)) {
    const arrPtr = instRef.exports.maia_runtime_alloc_value__iiii(2, node.children.length, 0, 0);
    for (let i = 0; i < node.children.length; i++) {
      instRef.exports.maia_runtime_value_set_index__pvil(arrPtr, i, BigInt(allocAstNode(node.children[i])));
    }
    setProp('children', arrPtr);
  }
  return objPtr;
}

function jsToWasmVal(val, seen = new Map()) {
  if (val && typeof val === 'object' && seen.has(val)) return seen.get(val);
  if (val === null || val === undefined) return 0;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'number') return val | 0;
  if (typeof val === 'string') return writeCStr(val);
  if (astToPtr.has(val)) return astToPtr.get(val);
  if (val instanceof Set) {
    const s = instRef.exports.maia_set_new__pv(0);
    for (const item of val) instRef.exports.maia_set_add__pvl(s, BigInt(jsToWasmVal(item)));
    return s;
  }
  if (val instanceof Map) {
    const m = instRef.exports.maia_map_new__pv(0);
    for (const [k, v] of val.entries()) instRef.exports.maia_map_set__pvll(m, BigInt(jsToWasmVal(k)), BigInt(jsToWasmVal(v)));
    return m;
  }
  if (Array.isArray(val)) {
    const arr = instRef.exports.maia_runtime_alloc_value__iiii(2, val.length, 0, 0);
    seen.set(val, arr);
    for (let i = 0; i < val.length; i++) instRef.exports.maia_runtime_value_set_index__pvil(arr, i, BigInt(jsToWasmVal(val[i], seen)));
    return arr;
  }
  if (typeof val === 'object') {
    const obj = instRef.exports.maia_runtime_alloc_value__iiii(1, 0, 0, 0);
    seen.set(val, obj);
    for (const [k, v] of Object.entries(val)) {
      if (k === 'parentScope' || k === 'parent') continue;
      instRef.exports.maia_runtime_value_set_property__pvpvl(obj, writeCStr(k), BigInt(jsToWasmVal(v, seen)));
    }
    return obj;
  }
  return 0;
}

const env = new Proxy({}, {
  get(_, k) {
    if (k === '__malloc') return (sz) => {
      const p = nextPtr;
      nextPtr = (nextPtr + Number(sz) + 7) & ~7;
      if (memRef && nextPtr > memRef.buffer.byteLength) {
        memRef.grow(Math.ceil((nextPtr - memRef.buffer.byteLength) / 65536) + 4);
      }
      return p;
    };
    if (k === '__free') return () => {};
    if (k === '__console__log') return (ptr) => console.log('[WASM LOG]', readCStr(ptr));
    if (k === '__console__error') return (ptr) => console.error('[WASM ERR]', readCStr(ptr));
    if (k === '__process__exit') return (code) => { throw new Error('EXIT:' + code); };
    if (k === '__process__stderr__write') return (ptr) => process.stderr.write(readCStr(ptr));
    if (k === 'strlen') return (p) => readCStr(p).length;
    if (k === 'strcmp') return (a, b) => {
      const sa = readCStr(a), sb = readCStr(b);
      return sa < sb ? -1 : (sa > sb ? 1 : 0);
    };
    if (k === 'strncmp') return (a, b, n) => {
      const sa = readCStr(a).slice(0, n), sb = readCStr(b).slice(0, n);
      return sa < sb ? -1 : (sa > sb ? 1 : 0);
    };
    if (k === 'strcpy') return (dst, src) => {
      const s = readCStr(src);
      const mem = new Uint8Array(memRef.buffer);
      for (let i = 0; i < s.length; i++) mem[dst + i] = s.charCodeAt(i);
      mem[dst + s.length] = 0;
      return dst;
    };
    if (k === 'sprintf' || k === 'snprintf') return (...args) => {
      const isSn = k === 'snprintf';
      const bufPtr = args[0] >>> 0;
      const maxLen = isSn ? (Number(args[1]) >>> 0) : 0x7fffffff;
      const fmtPtr = (isSn ? args[2] : args[1]) >>> 0;
      const fmt = readCStr(fmtPtr);
      const rest = args.slice(isSn ? 3 : 2);
      let ai = 0;
      const formatted = fmt.replace(/%([#0\- +]*)(\d*)(\.\d+)?([hlL]*)([dfsuxXcgGeE%])/g, (_m, _f, _w, _p, _l, conv) => {
        if (conv === '%') return '%';
        const val = rest[ai++];
        if (conv === 's') return readCStr(Number(val));
        if (conv === 'c') return String.fromCharCode(Number(val) & 0xff);
        if (conv === 'd' || conv === 'i') return String(Number(val) | 0);
        if (conv === 'u') return String(Number(val) >>> 0);
        if (conv === 'x') return (Number(val) >>> 0).toString(16);
        if (conv === 'X') return (Number(val) >>> 0).toString(16).toUpperCase();
        if (conv === 'g' || conv === 'G' || conv === 'e' || conv === 'E' || conv === 'f') {
          return String(Number(val));
        }
        return String(val);
      });
      const mem = new Uint8Array(memRef.buffer);
      const n = maxLen > 0 ? Math.min(formatted.length, maxLen - 1) : 0;
      for (let i = 0; i < n; i++) mem[bufPtr + i] = formatted.charCodeAt(i) & 0xff;
      if (maxLen > 0) mem[bufPtr + n] = 0;
      return formatted.length;
    };
    if (k === '__exc_push' || k === '__exc_pop' || k === '__exc_clear') return () => {};
    if (k === '__exc_active') return () => 0;
    if (k === '__new__WeakMap') return () => instRef.exports.maia_map_new__pv(0);
    if (k === '__Boolean') return (x) => (x ? 1 : 0);
    if (k === '__Number') return (p) => {
      if (!p) return 0;
      if (p > 0 && p < 4096) return p;
      const n = Number(readCStr(p));
      return Number.isFinite(n) ? (n | 0) : 0;
    };
    if (k === '__String') return (p) => {
      if (!p) return writeCStr('0');
      if (p > 0 && p < 4096) return writeCStr(String(p));
      return p;
    };
    if (k === '__JSON__stringify') return (p) => {
      if (!p) return writeCStr('null');
      if (p > 0 && p < 16) return writeCStr(String(p));
      return writeCStr(JSON.stringify(readCStr(p)));
    };
    if (k === '__Date__now') return () => Date.now();
    if (k === '__promises__analyzePromiseUsage') return (treePtr) => jsToWasmVal(promisesMod.analyzePromiseUsage(ptrToAst.get(treePtr) || currentTree, { findFirstIdentifierValue: astUtils.findFirstIdentifierValue }));
    if (k === '__iterators__analyzeIteratorUsage') return (treePtr) => jsToWasmVal(iteratorsMod.analyzeIteratorUsage(ptrToAst.get(treePtr) || currentTree));
    if (k === '__atomics__analyzeAtomicsUsage') return (treePtr) => jsToWasmVal(atomicsMod.analyzeAtomicsUsage(ptrToAst.get(treePtr) || currentTree));
    if (k === '__collections__analyzeCollectionsPlan') return (treePtr) => jsToWasmVal(collectionsMod.analyzeCollectionsPlan(ptrToAst.get(treePtr) || currentTree, { walk: astUtils.walk, findFirstIdentifierValue: astUtils.findFirstIdentifierValue }));
    if (k === '__closures__analyzeClosures') return (treePtr) => {
      const t = ptrToAst.get(treePtr) || currentTree;
      const closureCtx = {
        localFunctionNames: astCollectors.collectTopLevelFunctionNames(t),
        topLevelBindingNames: astCollectors.collectTopLevelBindingNames(t)
      };
      return jsToWasmVal(closuresMod.analyzeClosures(t, closureCtx, {
        extractLambdaParameterNames: literalLambdaLowering.extractLambdaParameterNames,
        extractFunctionParameterNames: astCollectors.extractFunctionParameterNames,
        extractLambdaBodyNode: literalLambdaLowering.extractLambdaBodyNode,
        extractFunctionDeclarationName: astCollectors.extractFunctionDeclarationName,
        findFirstNonterminal: astUtils.findFirstNonterminal,
        findFirstIdentifierValue: astUtils.findFirstIdentifierValue
      }));
    };
    if (k === '__ast_utils__walk') return (nodePtr, cbPtr) => {
      const node = ptrToAst.get(nodePtr) || currentTree;
      astUtils.walk(node, (n) => { instRef.exports.maia_closure_call_i32_1__pvi(cbPtr, allocAstNode(n)); });
      return 0;
    };
    if (k === '__maia_js_trim') return (sPtr) => writeCStr(readCStr(sPtr).trim());
    if (k === '__maia_js_split') return (sPtr, sepPtr) => {
      const s = readCStr(sPtr);
      const sep = sepPtr ? readCStr(Number(sepPtr)) : '';
      const parts = s.split(sep);
      const arr = instRef.exports.maia_runtime_alloc_value__iiii(2, parts.length, 0, 0);
      for (let i = 0; i < parts.length; i++) {
        instRef.exports.maia_runtime_value_set_index__pvil(arr, i, BigInt(writeCStr(parts[i])));
      }
      return arr;
    };
    if (k === '__maia_str_slice') return (strPtr, start, end, hasEnd) => {
      const s = readCStr(strPtr);
      const st = Number(start) | 0;
      const en = Number(end) | 0;
      return writeCStr(hasEnd ? s.slice(st, en) : s.slice(st));
    };
    if (k === '__maia_array_join') return (arrPtr, sepPtr) => {
      const len = instRef.exports.maia_runtime_value_length__pv(arrPtr);
      const sep = sepPtr ? readCStr(sepPtr) : ',';
      const parts = [];
      for (let i = 0; i < len; i++) {
        const item = Number(instRef.exports.maia_runtime_value_get_index__pvi(arrPtr, i));
        parts.push(item ? readCStr(item) : '');
      }
      return writeCStr(parts.join(sep));
    };
    if (k === '__maiaregex__new') return (patPtr, flagsPtr) => {
      const id = nextRegexId++;
      regexTable.set(id, new RegExp(readCStr(patPtr), readCStr(flagsPtr)));
      return id;
    };
    if (k === '__maiaregex__test') return (id, strPtr) => {
      const re = regexTable.get(id);
      return re && re.test(readCStr(strPtr)) ? 1 : 0;
    };
    if (k === '__maiaregex__replace') return (strPtr, id, replPtr) => {
      const re = regexTable.get(id);
      return writeCStr(re ? readCStr(strPtr).replace(re, readCStr(replPtr)) : readCStr(strPtr));
    };
    if (k === '__maiaregex__match') return (strPtr, id) => {
      const re = regexTable.get(id);
      const m = re ? readCStr(strPtr).match(re) : null;
      if (!m) return 0;
      const arr = instRef.exports.maia_runtime_alloc_value__iiii(2, m.length, 0, 0);
      for (let i = 0; i < m.length; i++) {
        instRef.exports.maia_runtime_value_set_index__pvil(arr, i, BigInt(m[i] ? writeCStr(m[i]) : 0));
      }
      return arr;
    };
    return (...args) => {
      calledUnimpl.set(k, (calledUnimpl.get(k) || 0) + 1);
      return 0;
    };
  }
});

(async () => {
  const src = fs.readFileSync(inputFile, 'utf8');
  const collector = new ParseTreeCollector();
  const parser = new Parser(src, collector);
  collector.parse(parser, src);
  currentTree = collector.root;

  const { instance } = await WebAssembly.instantiate(wasmBytes, { env });
  instRef = instance;
  memRef = instance.exports.memory;
  memRef.grow(64);
  try { instance.exports.main(); } catch (e) {}

  const treePtr = allocAstNode(currentTree);
  const optionsPtr = instance.exports.maia_runtime_alloc_value__iiii(1, 0, 0, 0);
  if (args.includes('--strict-lowering')) {
    instRef.exports.maia_runtime_value_set_property__pvpvl(optionsPtr, writeCStr('strictLowering'), 1n);
  }
  const ctxPtr = instance.exports.buildCompileContext__pvpvpv(treePtr, 0, optionsPtr);
  const hostCallsPtr = instance.exports.extractHostCallsFromTree__pvpv(treePtr, ctxPtr);
  const cppPtr = instance.exports.generateCpp__dpvpvpv(writeCStr(inputFile), treePtr, hostCallsPtr, ctxPtr);
  const cpp = readCStr(cppPtr);
  if (cppOutFile) {
    fs.writeFileSync(cppOutFile, cpp, 'utf8');
  } else {
    process.stdout.write(cpp);
  }
})();
