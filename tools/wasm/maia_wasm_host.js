'use strict';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8');

function createMemoryVfs(initialFiles = {}) {
  const files = new Map();
  const dirs = new Set(['/', '.']);

  function normPath(p) {
    const raw = String(p || '').replace(/\\/g, '/');
    const parts = raw.split('/');
    const stack = [];
    const abs = raw.startsWith('/');
    for (const part of parts) {
      if (!part || part === '.') continue;
      if (part === '..') {
        if (stack.length > 0 && stack[stack.length - 1] !== '..') stack.pop();
        else if (!abs) stack.push('..');
      } else {
        stack.push(part);
      }
    }
    return (abs ? '/' : '') + stack.join('/');
  }

  for (const [k, v] of Object.entries(initialFiles)) {
    const np = normPath(k);
    files.set(np, typeof v === 'string' ? textEncoder.encode(v) : new Uint8Array(v));
  }

  return {
    existsSync(p) {
      const np = normPath(p);
      return files.has(np) || dirs.has(np);
    },
    mkdirSync(p) {
      dirs.add(normPath(p));
    },
    readFileSync(p, encoding) {
      const np = normPath(p);
      if (!files.has(np)) {
        throw new Error(`ENOENT: no such file or directory, open '${p}'`);
      }
      const bytes = files.get(np);
      return encoding === 'utf8' || encoding === 'utf-8' ? textDecoder.decode(bytes) : bytes;
    },
    writeFileSync(p, content) {
      const np = normPath(p);
      files.set(np, typeof content === 'string' ? textEncoder.encode(content) : new Uint8Array(content));
    },
    listFiles() {
      return [...files.keys()];
    }
  };
}

function createPortableWasmHost(options = {}) {
  const vfs = options.fs || createMemoryVfs(options.files || {});
  const argv = options.argv || ['maiajs'];
  const environ = options.env || {};
  const stdoutWrite = options.stdoutWrite || ((s) => { if (typeof process !== 'undefined' && process.stdout) process.stdout.write(s); });
  const stderrWrite = options.stderrWrite || ((s) => { if (typeof process !== 'undefined' && process.stderr) process.stderr.write(s); });

  let memRef = null;
  let instRef = null;
  let nextPtr = 2097152;
  let lastSlicePtr = 0;
  let lastSliceByteLen = 0;
  let lastSliceBuf = null;
  const calledUnimpl = new Map();

  // WASI file descriptor table (0=stdin, 1=stdout, 2=stderr, 3=preopened '/')
  const fds = new Map();
  fds.set(0, { type: 'stdin', offset: 0 });
  fds.set(1, { type: 'stdout', offset: 0 });
  fds.set(2, { type: 'stderr', offset: 0 });
  fds.set(3, { type: 'dir', path: '/' });
  let nextFd = 4;

  function readCStr(ptr) {
    if (!ptr || !memRef) return '';
    const mem = new Uint8Array(memRef.buffer);
    const p = ptr >>> 0;
    if (p >= mem.length) return '';
    const end = mem.indexOf(0, p);
    const stop = end === -1 ? mem.length : end;
    return textDecoder.decode(mem.subarray(p, stop));
  }

  function writeCStr(str) {
    const encoded = textEncoder.encode(String(str));
    const bytes = new Uint8Array(encoded.length + 1);
    bytes.set(encoded, 0);
    bytes[encoded.length] = 0;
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

  const wasi_snapshot_preview1 = {
    args_sizes_get(argcPtr, argvBufSizePtr) {
      const dv = new DataView(memRef.buffer);
      let bufSize = 0;
      for (const a of argv) bufSize += textEncoder.encode(a).length + 1;
      dv.setUint32(argcPtr >>> 0, argv.length, true);
      dv.setUint32(argvBufSizePtr >>> 0, bufSize, true);
      return 0;
    },
    args_get(argvPtr, argvBufPtr) {
      const dv = new DataView(memRef.buffer);
      const mem = new Uint8Array(memRef.buffer);
      let p = argvPtr >>> 0;
      let bp = argvBufPtr >>> 0;
      for (const a of argv) {
        dv.setUint32(p, bp, true);
        p += 4;
        const enc = textEncoder.encode(a);
        mem.set(enc, bp);
        mem[bp + enc.length] = 0;
        bp += enc.length + 1;
      }
      return 0;
    },
    environ_sizes_get(countPtr, bufSizePtr) {
      const dv = new DataView(memRef.buffer);
      const entries = Object.entries(environ);
      let bufSize = 0;
      for (const [k, v] of entries) bufSize += textEncoder.encode(`${k}=${v}`).length + 1;
      dv.setUint32(countPtr >>> 0, entries.length, true);
      dv.setUint32(bufSizePtr >>> 0, bufSize, true);
      return 0;
    },
    environ_get(envPtr, envBufPtr) {
      const dv = new DataView(memRef.buffer);
      const mem = new Uint8Array(memRef.buffer);
      let p = envPtr >>> 0;
      let bp = envBufPtr >>> 0;
      for (const [k, v] of Object.entries(environ)) {
        dv.setUint32(p, bp, true);
        p += 4;
        const enc = textEncoder.encode(`${k}=${v}`);
        mem.set(enc, bp);
        mem[bp + enc.length] = 0;
        bp += enc.length + 1;
      }
      return 0;
    },
    fd_prestat_get(fd, bufPtr) {
      const entry = fds.get(fd);
      if (!entry || entry.type !== 'dir') return 8; // EBADF
      const dv = new DataView(memRef.buffer);
      dv.setUint8(bufPtr >>> 0, 0); // __WASI_PREOPENTYPE_DIR
      dv.setUint32((bufPtr >>> 0) + 4, textEncoder.encode(entry.path).length, true);
      return 0;
    },
    fd_prestat_dir_name(fd, pathPtr, pathLen) {
      const entry = fds.get(fd);
      if (!entry || entry.type !== 'dir') return 8;
      const enc = textEncoder.encode(entry.path);
      new Uint8Array(memRef.buffer).set(enc.subarray(0, pathLen), pathPtr >>> 0);
      return 0;
    },
    fd_fdstat_get(fd, statPtr) {
      const entry = fds.get(fd);
      if (!entry) return 8;
      const dv = new DataView(memRef.buffer);
      dv.setUint8(statPtr >>> 0, entry.type === 'dir' ? 3 : 4);
      dv.setUint16((statPtr >>> 0) + 2, 0, true);
      dv.setBigUint64((statPtr >>> 0) + 8, 0xffffffffffffffffn, true);
      dv.setBigUint64((statPtr >>> 0) + 16, 0xffffffffffffffffn, true);
      return 0;
    },
    path_open(dirFd, _dirFlags, pathPtr, pathLen, _oflags, _fsRightsBase, _fsRightsInheriting, _fdFlags, fdOutPtr) {
      const dir = fds.get(dirFd);
      if (!dir || dir.type !== 'dir') return 8;
      const rel = textDecoder.decode(new Uint8Array(memRef.buffer, pathPtr >>> 0, pathLen >>> 0));
      const fullPath = rel.startsWith('/') ? rel : `${dir.path.replace(/\/$/, '')}/${rel}`;
      const fd = nextFd++;
      let data = new Uint8Array(0);
      try {
        if (vfs.existsSync(fullPath)) {
          const content = vfs.readFileSync(fullPath);
          data = typeof content === 'string' ? textEncoder.encode(content) : new Uint8Array(content);
        }
      } catch {
        // new file
      }
      fds.set(fd, { type: 'file', path: fullPath, data, offset: 0, dirty: false });
      new DataView(memRef.buffer).setUint32(fdOutPtr >>> 0, fd, true);
      return 0;
    },
    fd_read(fd, iovsPtr, iovsLen, nreadPtr) {
      const entry = fds.get(fd);
      if (!entry || entry.type !== 'file') return 8;
      const dv = new DataView(memRef.buffer);
      const mem = new Uint8Array(memRef.buffer);
      let total = 0;
      for (let i = 0; i < (iovsLen >>> 0); i++) {
        const ptr = dv.getUint32((iovsPtr >>> 0) + i * 8, true);
        const len = dv.getUint32((iovsPtr >>> 0) + i * 8 + 4, true);
        const avail = Math.max(0, entry.data.length - entry.offset);
        const take = Math.min(len, avail);
        if (take > 0) {
          mem.set(entry.data.subarray(entry.offset, entry.offset + take), ptr);
          entry.offset += take;
          total += take;
        }
      }
      dv.setUint32(nreadPtr >>> 0, total, true);
      return 0;
    },
    fd_write(fd, iovsPtr, iovsLen, nwrittenPtr) {
      const entry = fds.get(fd);
      if (!entry) return 8;
      const dv = new DataView(memRef.buffer);
      const mem = new Uint8Array(memRef.buffer);
      let total = 0;
      const chunks = [];
      for (let i = 0; i < (iovsLen >>> 0); i++) {
        const ptr = dv.getUint32((iovsPtr >>> 0) + i * 8, true);
        const len = dv.getUint32((iovsPtr >>> 0) + i * 8 + 4, true);
        chunks.push(mem.slice(ptr, ptr + len));
        total += len;
      }
      const joined = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) {
        joined.set(c, off);
        off += c.length;
      }
      if (entry.type === 'stdout') {
        stdoutWrite(textDecoder.decode(joined));
      } else if (entry.type === 'stderr') {
        stderrWrite(textDecoder.decode(joined));
      } else if (entry.type === 'file') {
        const nextData = new Uint8Array(Math.max(entry.data.length, entry.offset + joined.length));
        nextData.set(entry.data, 0);
        nextData.set(joined, entry.offset);
        entry.data = nextData;
        entry.offset += joined.length;
        entry.dirty = true;
      }
      dv.setUint32(nwrittenPtr >>> 0, total, true);
      return 0;
    },
    fd_seek(fd, offset, whence, newOffsetPtr) {
      const entry = fds.get(fd);
      if (!entry || entry.type !== 'file') return 8;
      const off = Number(offset);
      if (whence === 0) entry.offset = Math.max(0, off);
      else if (whence === 1) entry.offset = Math.max(0, entry.offset + off);
      else if (whence === 2) entry.offset = Math.max(0, entry.data.length + off);
      new DataView(memRef.buffer).setBigUint64(newOffsetPtr >>> 0, BigInt(entry.offset), true);
      return 0;
    },
    fd_close(fd) {
      const entry = fds.get(fd);
      if (!entry) return 8;
      if (entry.type === 'file' && entry.dirty) {
        vfs.writeFileSync(entry.path, entry.data);
      }
      fds.delete(fd);
      return 0;
    },
    clock_time_get(_id, _precision, timePtr) {
      new DataView(memRef.buffer).setBigUint64(timePtr >>> 0, BigInt(Date.now()) * 1000000n, true);
      return 0;
    },
    random_get(bufPtr, bufLen) {
      const mem = new Uint8Array(memRef.buffer, bufPtr >>> 0, bufLen >>> 0);
      for (let i = 0; i < mem.length; i++) mem[i] = (Math.random() * 256) | 0;
      return 0;
    },
    proc_exit(code) {
      throw new Error(`EXIT:${code}`);
    }
  };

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
        if (nextPtr > memRef.buffer.byteLength) {
          memRef.grow(Math.ceil((nextPtr - memRef.buffer.byteLength) / 65536) + 64);
        }
        return p;
      };
      if (k === '__console__log') return (ptr) => stdoutWrite(`[WASM LOG] ${readCStr(ptr)}\n`);
      if (k === '__console__error') return (ptr) => stderrWrite(`[WASM ERR] ${readCStr(ptr)}\n`);
      if (k === '__process__exit') return (code) => { throw new Error(`EXIT:${code}`); };
      if (k === '__process__cwd') return () => writeCStr('/');
      if (k === '__process__stderr__write') return (ptr) => stderrWrite(readCStr(ptr));
      if (k === '__fs__existsSync') return (ptr) => (vfs.existsSync(readCStr(ptr)) ? 1 : 0);
      if (k === '__fs__mkdirSync') return (ptr) => { vfs.mkdirSync(readCStr(ptr), { recursive: true }); return 0; };
      if (k === '__fs__readFileSync') return (ptr) => writeCStr(vfs.readFileSync(readCStr(ptr), 'utf8'));
      if (k === '__fs__writeFileSync') return (pPtr, cPtr) => { vfs.writeFileSync(readCStr(pPtr), readCStr(cPtr), 'utf8'); return 0; };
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
        const enc = textEncoder.encode(readCStr(src));
        const mem = new Uint8Array(memRef.buffer);
        mem.set(enc, dst);
        mem[dst + enc.length] = 0;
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
        const enc = textEncoder.encode(formatted);
        const mem = new Uint8Array(memRef.buffer);
        const n = maxLen > 0 ? Math.min(enc.length, maxLen - 1) : 0;
        if (n > 0) mem.set(enc.subarray(0, n), bufPtr);
        if (maxLen > 0) mem[bufPtr + n] = 0;
        return enc.length;
      };
      if (k === '__exc_push') return () => { env._excDepth = (env._excDepth || 0) + 1; };
      if (k === '__exc_pop') return () => { if ((env._excDepth || 0) > 0) env._excDepth--; };
      if (k === '__exc_active') return () => (env._excActive || 0);
      if (k === '__exc_type') return () => (env._excType || 0);
      if (k === '__exc_data') return () => (env._excData || 0);
      if (k === '__exc_throw') return (t, d) => { env._excActive = 1; env._excType = t | 0; env._excData = d | 0; };
      if (k === '__exc_clear') return () => { env._excActive = 0; env._excType = 0; env._excData = 0; };
      if (k === '__exc_matches') return (t, c) => ((c === 0 || (t | 0) === (c | 0)) ? 1 : 0);
      if (k === '__new__Error') return (msgPtr) => msgPtr;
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
      if (k === '__parseInt') return (sPtr, radix) => {
        const s = typeof sPtr === 'number' ? (sPtr >= 1024 ? readCStr(sPtr) : String(sPtr)) : String(sPtr);
        const r = radix ? Number(radix) | 0 : undefined;
        const v = parseInt(s, r);
        return Number.isNaN(v) ? 0 : (v | 0);
      };
      if (k === '__maia_js_trim') return (sPtr) => writeCStr(readCStr(sPtr).trim());
      if (k === '__maia_js_padStart') return (sPtr, len, padPtr) => {
        const s = readCStr(sPtr);
        const pad = padPtr ? readCStr(Number(padPtr)) : ' ';
        return writeCStr(s.padStart(Number(len) | 0, pad));
      };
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
        return writeCStr(textDecoder.decode(mem.subarray(p + st, p + en)));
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
      return () => {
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

  async function instantiate(wasmBytes) {
    const { instance } = await WebAssembly.instantiate(wasmBytes, { env, wasi_snapshot_preview1 });
    instRef = instance;
    memRef = instance.exports.memory;
    if (memRef) {
      memRef.grow(64);
    }
    try {
      if (typeof instance.exports.main === 'function') instance.exports.main();
    } catch {
      // expected if bundle main() parses process.argv
    }
    return { instance, vfs, readCStr, writeCStr, wasmValToJs, calledUnimpl };
  }

  async function compileJs(wasmBytes, inputFile, compileOptions = {}) {
    const { instance } = await instantiate(wasmBytes);
    const src = vfs.readFileSync(inputFile, 'utf8');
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
    if (compileOptions.strictLowering) {
      instance.exports.maia_runtime_value_set_property__pvpvl(optionsPtr, writeCStr('strictLowering'), 1n);
    }
    const ctxPtr = instance.exports.buildCompileContext__pvpvpv(treePtr, 0, optionsPtr);
    const hostCallsPtr = instance.exports.extractHostCallsFromTree__pvpv(treePtr, ctxPtr);

    let ir = null;
    if (compileOptions.emitIr) {
      const asyncIrPtr = instance.exports.buildAsyncIRWithContext__pvpv(treePtr, ctxPtr);
      const asyncFnsPtr = Number(instance.exports.maia_runtime_value_get_property__pvpv(asyncIrPtr, writeCStr('asyncFunctions')));
      const resumeBridgesPtr = instance.exports.buildAsyncRuntimeBridgePlan__pv(asyncFnsPtr);
      const hostRegPtr = Number(instance.exports.maia_runtime_value_get_property__pvpv(ctxPtr, writeCStr('hostRegistry')));
      const strategyPtr = hostRegPtr ? instance.exports.HostRegistry_meth_strategy__pv(hostRegPtr) : 0;
      const mappingsPtr = hostRegPtr ? instance.exports.HostRegistry_meth_listMappings__pv(hostRegPtr) : 0;
      ir = {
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
    }

    let cpp = null;
    if (compileOptions.emitCpp !== false) {
      const cppPtr = instance.exports.generateCpp__dpvpvpv(inputFilePtr, treePtr, hostCallsPtr, ctxPtr);
      cpp = readCStr(cppPtr);
    }

    return { cpp, ir };
  }

  return { vfs, instantiate, compileJs, readCStr, writeCStr, wasmValToJs };
}

async function compileJsPipelineWasm(options = {}) {
  const fsModule = require('fs');
  const pathModule = require('path');
  const inputFile = options.inputFile;
  if (!inputFile) {
    throw new Error('compileJsPipelineWasm requires options.inputFile');
  }
  const jsWasm = options.jsWasm || fsModule.readFileSync(pathModule.resolve(__dirname, '../../dist/maiajs_bundle.wasm'));
  const cppWasm = options.cppWasm || fsModule.readFileSync(pathModule.resolve(__dirname, '../../../maiacpp/dist/maiacpp_bundle.wasm'));
  const cWasm = options.cWasm || fsModule.readFileSync(pathModule.resolve(__dirname, '../../../maiac/dist/maiac_bundle.wasm'));
  const watWasm = options.watWasm || fsModule.readFileSync(pathModule.resolve(__dirname, '../../../maiawasm/dist/maiawasm_bundle.wasm'));

  const jsHost = createPortableWasmHost({
    fs: options.fs || options.vfs,
    argv: options.argv || ['maiajs', '--file', inputFile],
    env: options.env || {}
  });
  const { cpp, ir } = await jsHost.compileJs(jsWasm, inputFile, {
    ...(options.compileOptions || {}),
    emitCpp: true
  });

  const cppHost = createPortableWasmHost();
  const cppRes = await cppHost.instantiate(cppWasm);
  const cOut = cppHost.readCStr(cppRes.instance.exports.compileCppToC__i(cppHost.writeCStr(cpp)));

  const cHost = createPortableWasmHost();
  const cRes = await cHost.instantiate(cWasm);
  const watOut = cHost.readCStr(cRes.instance.exports.compileCToWat__i(cHost.writeCStr(cOut)));

  const watHost = createPortableWasmHost();
  const watRes = await watHost.instantiate(watWasm);
  const binValPtr = watRes.instance.exports.assembleWat__i(watHost.writeCStr(watOut));
  const wasm = new Uint8Array(watHost.wasmValToJs(binValPtr));

  return { cpp, c: cOut, wat: watOut, wasm, ir };
}

module.exports = { createMemoryVfs, createPortableWasmHost, compileJsPipelineWasm };
