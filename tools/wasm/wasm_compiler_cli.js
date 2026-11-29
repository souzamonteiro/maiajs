'use strict';

const fs = require('fs');
const path = require('path');
const compilerDir = path.resolve(__dirname, '../../compiler');
const astUtils = require(path.join(compilerDir, 'ecmascript/ast-utils'));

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
let memRef = null;
let instRef = null;
let nextPtr = 2097152;
const ptrToAst = new Map();
const astToPtr = new Map();
const regexList = [null];
const regexCache = new Map();
const calledUnimpl = new Map();
let currentTree = null;
let idxKeyPtr = 0;
let lastMatchStrPtr = 0;
let lastMatchStr = '';
let lastMatchBasePtr = 0;
let lastMatchBaseEndPtr = 0;
let lastMatchBaseStr = '';
let lastMatchBaseCharOffset = 0;
let lastSlicePtr = 0;
let lastSliceByteLen = 0;
let lastSliceBuf = null;

function readCStr(ptr) {
  if (!ptr || !memRef) return '';
  const mem = new Uint8Array(memRef.buffer);
  const p = ptr >>> 0;
  if (p >= mem.length) return '';
  const end = mem.indexOf(0, p);
  const stop = end === -1 ? mem.length : end;
  return Buffer.from(memRef.buffer, p, stop - p).toString('utf8');
}

function writeCStr(str) {
  const bytes = Buffer.from(String(str) + '\0', 'utf8');
  let p;
  if (instRef && typeof instRef.exports.__malloc === 'function') {
    p = Number(instRef.exports.__malloc(BigInt(bytes.length))) >>> 0;
  } else {
    p = nextPtr;
    nextPtr = (nextPtr + bytes.length + 7) & ~7;
    if (p + bytes.length > memRef.buffer.byteLength) {
      memRef.grow(Math.ceil((p + bytes.length - memRef.buffer.byteLength) / 65536) + 4);
    }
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

const env = new Proxy({}, {
  get(_, k) {
    if (k === '__maia_grow_mem') return (needed) => {
      const cur = memRef.buffer.byteLength;
      const need = Number(needed) >>> 0;
      if (need > cur) {
        memRef.grow(Math.ceil((need - cur) / 65536) + 64);
      }
      return memRef.buffer.byteLength;
    };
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
    if (k === '__String__fromCharCode') return (c) => writeCStr(String.fromCharCode(Number(c) & 0xffff));
    if (k === '__JSON__stringify') return (p) => {
      if (!p) return writeCStr('null');
      if (p > 0 && p < 16) return writeCStr(String(p));
      return writeCStr(JSON.stringify(readCStr(p)));
    };
    if (k === '__Date__now') return () => Date.now();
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
      if (!strPtr || !memRef) return writeCStr('');
      const mem = new Uint8Array(memRef.buffer);
      const p = strPtr >>> 0;
      if (p >= mem.length) return writeCStr('');
      let byteLen;
      if (p === lastSlicePtr && memRef.buffer === lastSliceBuf) {
        byteLen = lastSliceByteLen;
      } else {
        const zero = mem.indexOf(0, p);
        byteLen = (zero === -1 ? mem.length : zero) - p;
        lastSlicePtr = p;
        lastSliceByteLen = byteLen;
        lastSliceBuf = memRef.buffer;
      }
      let st = Number(start) | 0;
      let en = hasEnd ? (Number(end) | 0) : byteLen;
      if (st < 0) st = Math.max(0, byteLen + st);
      if (en < 0) en = Math.max(0, byteLen + en);
      if (st > byteLen) st = byteLen;
      if (en > byteLen) en = byteLen;
      if (en < st) en = st;
      if (en === byteLen && (p + st) >= 1024) {
        return p + st;
      }
      return writeCStr(Buffer.from(memRef.buffer, p + st, en - st).toString('utf8'));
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
      const pat = readCStr(patPtr);
      const flags = readCStr(flagsPtr);
      const key = `${pat}\0${flags}`;
      const cached = regexCache.get(key);
      if (cached !== undefined) return cached;
      const id = regexList.length;
      regexList.push(new RegExp(pat, flags));
      regexCache.set(key, id);
      return id;
    };
    if (k === '__maiaregex__test') return (id, strPtr) => {
      const re = regexList[id];
      if (!re) return 0;
      if (re.global || re.sticky) re.lastIndex = 0;
      return re.test(readCStr(strPtr)) ? 1 : 0;
    };
    if (k === '__maiaregex__replace') return (strPtr, id, replPtr) => {
      const re = regexList[id];
      if (!re) return strPtr;
      if (re.global || re.sticky) re.lastIndex = 0;
      return writeCStr(readCStr(strPtr).replace(re, readCStr(replPtr)));
    };
    if (k === '__maiaregex__match') return (strPtr, id) => {
      const re = regexList[id];
      if (!re) return 0;
      if (re.global || re.sticky) re.lastIndex = 0;
      let s;
      const p = strPtr >>> 0;
      if (p === lastMatchStrPtr) {
        s = lastMatchStr;
      } else if (lastMatchStrPtr > 0 && p > lastMatchStrPtr && p < lastMatchBaseEndPtr && (p - lastMatchStrPtr) <= 65536 && memRef) {
        const charDelta = Buffer.from(memRef.buffer, lastMatchStrPtr, p - lastMatchStrPtr).toString('utf8').length;
        lastMatchBaseCharOffset += charDelta;
        s = lastMatchBaseStr.slice(lastMatchBaseCharOffset);
        lastMatchStrPtr = p;
        lastMatchStr = s;
      } else {
        s = readCStr(p);
        lastMatchBasePtr = p;
        lastMatchBaseEndPtr = p + Buffer.byteLength(s, 'utf8');
        lastMatchBaseStr = s;
        lastMatchBaseCharOffset = 0;
        lastMatchStrPtr = p;
        lastMatchStr = s;
      }
      const m = re.exec(s);
      if (!m) return 0;
      const arr = instRef.exports.maia_runtime_alloc_value__iiii(2, m.length, 0, 0);
      for (let i = 0; i < m.length; i++) {
        instRef.exports.maia_runtime_value_set_index__pvil(arr, i, BigInt(m[i] ? writeCStr(m[i]) : 0));
      }
      if (!idxKeyPtr) idxKeyPtr = writeCStr('index');
      instRef.exports.maia_runtime_value_set_property__pvpvl(arr, idxKeyPtr, BigInt(m.index || 0));
      return arr;
    };
    return (...args) => {
      calledUnimpl.set(k, (calledUnimpl.get(k) || 0) + 1);
      return 0;
    };
  }
});

function wasmValToJs(val, keyHint = '', seen = new Map()) {
  const n = Number(val);
  if (n === 0) {
    if (keyHint === 'awaitedExpr' || keyHint === 'paramName' || keyHint === 'returnExpr') return null;
    return 0;
  }
  if (n > 0 && n < 1024) return n;
  if (seen.has(n)) return seen.get(n);
  if (n % 4 === 0 && n + 16 <= memRef.buffer.byteLength) {
    const view = new Int32Array(memRef.buffer);
    const tag = view[n >> 2];
    if (tag === 1) {
      const obj = {};
      seen.set(n, obj);
      const dv = new DataView(memRef.buffer);
      for (let i = 0; i < 8; i++) {
        const kPtr = dv.getUint32(n + 16 + i * 4, true);
        if (!kPtr) continue;
        const key = readCStr(kPtr);
        if (key.startsWith('__maia_weakmap_')) continue;
        const vVal = dv.getBigInt64(n + 48 + i * 8, true);
        obj[key] = wasmValToJs(vVal, key, seen);
      }
      return obj;
    }
    if (tag === 2) {
      const len = instRef.exports.maia_runtime_value_length__pv(n);
      if (len >= 0 && len < 1000000) {
        const arr = [];
        seen.set(n, arr);
        for (let i = 0; i < len; i++) {
          const item = instRef.exports.maia_runtime_value_get_index__pvi(n, i);
          arr.push(wasmValToJs(item, '', seen));
        }
        return arr;
      }
    }
  }
  return readCStr(n);
}

(async () => {
  const src = fs.readFileSync(inputFile, 'utf8');

  const { instance } = await WebAssembly.instantiate(wasmBytes, { env });
  instRef = instance;
  memRef = instance.exports.memory;
  memRef.grow(64);
  try { instance.exports.main(); } catch (e) {}

  const inputFilePtr = writeCStr(inputFile);
  const ptcPtr = Number(instance.exports.__malloc(256n));
  instance.exports.ParseTreeCollector_ctor_init__pv(ptcPtr);
  const parserPtr = Number(instance.exports.__malloc(256n));
  instance.exports.Parser_ctor_init__pvii(parserPtr, writeCStr(src), ptcPtr);
  const parsedOk = instance.exports.Parser_meth_parseprogram__pv(parserPtr);
  if (!parsedOk) {
    const errMsg = readCStr(instance.exports.Parser_meth_getErrorMessage__pv(parserPtr));
    throw new Error(`Parse failed for ${inputFile}: ${errMsg}`);
  }
  const treePtr = new DataView(memRef.buffer).getInt32(ptcPtr + 4, true);
  if (!treePtr) {
    throw new Error(`Parse failed for ${inputFile}: missing parse tree root`);
  }
  const optionsPtr = instance.exports.maia_runtime_alloc_value__iiii(1, 0, 0, 0);
  if (args.includes('--strict-lowering')) {
    instRef.exports.maia_runtime_value_set_property__pvpvl(optionsPtr, writeCStr('strictLowering'), 1n);
  }
  const ctxPtr = instance.exports.buildCompileContext__pvpvpv(treePtr, 0, optionsPtr);
  const hostCallsPtr = instance.exports.extractHostCallsFromTree__pvpv(treePtr, ctxPtr);

  if (irJsonOutFile) {
    const asyncIrPtr = instance.exports.buildAsyncIRWithContext__pvpv(treePtr, ctxPtr);
    const asyncFnsPtr = Number(instRef.exports.maia_runtime_value_get_property__pvpv(asyncIrPtr, writeCStr('asyncFunctions')));
    const resumeBridgesPtr = instance.exports.buildAsyncRuntimeBridgePlan__pv(asyncFnsPtr);
    const hostRegPtr = Number(instRef.exports.maia_runtime_value_get_property__pvpv(ctxPtr, writeCStr('hostRegistry')));
    const strategyPtr = hostRegPtr ? instRef.exports.HostRegistry_meth_strategy__pv(hostRegPtr) : 0;
    const mappingsPtr = hostRegPtr ? instRef.exports.HostRegistry_meth_listMappings__pv(hostRegPtr) : 0;
    const ir = {
      version: 1,
      kind: 'placeholder-ir',
      source: inputFile,
      hostInterop: {
        strategy: strategyPtr ? wasmValToJs(strategyPtr) : { mode: 'dynamic-prefix', hostPrefix: '__', separator: '__' },
        mappings: mappingsPtr ? wasmValToJs(mappingsPtr) : [],
        detectedCalls: wasmValToJs(hostCallsPtr)
      },
      asyncIR: wasmValToJs(asyncIrPtr),
      asyncRuntime: {
        resumeBridges: wasmValToJs(resumeBridgesPtr)
      },
      notes: [
        'Replace with semantic/lowering pipeline described in docs/ECMAScript_Compiler_Architecture.md'
      ]
    };
    fs.mkdirSync(path.dirname(path.resolve(irJsonOutFile)), { recursive: true });
    fs.writeFileSync(irJsonOutFile, JSON.stringify(ir, null, 2) + '\n', 'utf8');
  }

  if (cppOutFile || !irJsonOutFile) {
    const cppPtr = instance.exports.generateCpp__dpvpvpv(inputFilePtr, treePtr, hostCallsPtr, ctxPtr);
    const cpp = readCStr(cppPtr);
    if (cppOutFile) {
      fs.mkdirSync(path.dirname(path.resolve(cppOutFile)), { recursive: true });
      fs.writeFileSync(cppOutFile, cpp, 'utf8');
    } else {
      process.stdout.write(cpp);
    }
  }
})();
