'use strict';

const fs = require('fs');
const path = require('path');

const cPath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(__dirname, '../../out/maiajs_bundle.c');

let code = fs.readFileSync(cPath, 'utf8');

const nativeRuntimeBlock = [
  '/* Native WASM libc & bump-allocator runtime (avoids JS<->WASM boundary overhead) */',
  'extern int __maia_grow_mem(int needed_end);',
  'static unsigned int __maia_heap_ptr = 2097152;',
  'static unsigned int __maia_heap_limit = 2097152;',
  'void* __malloc(unsigned long size) {',
  '  unsigned int sz = (unsigned int)size;',
  '  unsigned int p = (__maia_heap_ptr + 7u) & ~7u;',
  '  unsigned int next = p + sz;',
  '  if (next > __maia_heap_limit) {',
  '    __maia_heap_limit = (unsigned int)__maia_grow_mem((int)next);',
  '  }',
  '  __maia_heap_ptr = (next + 7u) & ~7u;',
  '  return (void*)p;',
  '}',
  'static void __free(void* ptr) { (void)ptr; }',
  'static unsigned int strlen(const char* s) {',
  '  unsigned int n = 0;',
  '  if (!s) return 0;',
  '  while (s[n]) n++;',
  '  return n;',
  '}',
  'static int strcmp(const char* s1, const char* s2) {',
  '  unsigned int i = 0;',
  '  if (s1 == s2) return 0;',
  '  if (!s1) return -1;',
  '  if (!s2) return 1;',
  '  while (s1[i] && s1[i] == s2[i]) i++;',
  '  return (s1[i] & 255) - (s2[i] & 255);',
  '}',
  'static int strncmp(const char* s1, const char* s2, unsigned int n) {',
  '  unsigned int i = 0;',
  '  if (n == 0) return 0;',
  '  if (!s1 && !s2) return 0;',
  '  if (!s1) return -1;',
  '  if (!s2) return 1;',
  '  while (i + 1 < n && s1[i] && s1[i] == s2[i]) i++;',
  '  return (s1[i] & 255) - (s2[i] & 255);',
  '}',
  'static char* strcpy(char* dest, const char* src) {',
  '  unsigned int i = 0;',
  '  if (!dest || !src) return dest;',
  '  while (src[i]) { dest[i] = src[i]; i++; }',
  '  dest[i] = 0;',
  '  return dest;',
  '}',
  'static int __maia_exc_depth = 0;',
  'static int __maia_exc_active_flag = 0;',
  'static int __maia_exc_type_val = 0;',
  'static void* __maia_exc_data_val = 0;',
  'void __exc_push(void) { __maia_exc_depth++; }',
  'void __exc_pop(void) { if (__maia_exc_depth > 0) __maia_exc_depth--; }',
  'int __exc_active(void) { return __maia_exc_active_flag; }',
  'int __exc_type(void) { return __maia_exc_type_val; }',
  'void* __exc_data(void) { return __maia_exc_data_val; }',
  'void __exc_throw(int type, void* data) { __maia_exc_active_flag = 1; __maia_exc_type_val = type; __maia_exc_data_val = data; }',
  'void __exc_clear(void) { __maia_exc_active_flag = 0; __maia_exc_type_val = 0; __maia_exc_data_val = 0; }',
  'int __exc_matches(int thrown_type, int catch_type) { return (catch_type == 0 || thrown_type == catch_type) ? 1 : 0; }',
].join('\n');

const maiaregexDirCandidates = [
  path.resolve(__dirname, '../../maiacc/maiaregex'),
  path.resolve(__dirname, '../../../maiacc/maiaregex')
];
const maiaregexDir = maiaregexDirCandidates.find((d) =>
  fs.existsSync(path.join(d, 'maia_js_regex.h')) && fs.existsSync(path.join(d, 'maia_js_regex.c'))
);
if (!maiaregexDir) {
  throw new Error(`maia_js_regex.{h,c} not found in: ${maiaregexDirCandidates.join(', ')}`);
}
const maiaJsRegexH = fs.readFileSync(path.join(maiaregexDir, 'maia_js_regex.h'), 'utf8');
const maiaJsRegexC = fs.readFileSync(path.join(maiaregexDir, 'maia_js_regex.c'), 'utf8')
  .replace(/^\s*#include\s+"maia_js_regex\.h"\s*$/m, '');

const { preprocessCSource } = require(path.resolve(__dirname, '../../maiac/compiler/c-preprocessor.js'));
const rawRegexBridgeBlock = [
  '/* Native WASM JS RegExp engine via maiaregex */',
  '#define MAIA_JS_REGEX_USE_MAIA_MALLOC 1',
  maiaJsRegexH,
  maiaJsRegexC,
  'void* maia_runtime_alloc_value__iiii(int tag, int a, int b, int c);',
  'int maia_runtime_value_set_index__pvil(void* value, int index, long element_value);',
  'int maia_runtime_value_set_property__pvpvl(void* value, char* key, long property_value);',
  'typedef struct {',
  '  const char* pat;',
  '  const char* flags;',
  '  MaiaJsRegex* re;',
  '} MaiaJsRegexCacheEntry;',
  '#define MJR_CACHE_CAP 1024',
  'static MaiaJsRegexCacheEntry mjr_cache[MJR_CACHE_CAP];',
  'static unsigned int mjr_cache_len = 0;',
  'static char* mjr_strdup_maia(const char* s, unsigned int len) {',
  '  char* out = (char*)__malloc((unsigned long)(len + 1));',
  '  unsigned int i;',
  '  if (!out) return 0;',
  '  for (i = 0; i < len; i++) out[i] = s[i];',
  '  out[len] = 0;',
  '  return out;',
  '}',
  'void* __maiaregex__new(const char* pat, const char* flags) {',
  '  unsigned int i;',
  '  const char* p = pat ? pat : "";',
  '  const char* f = flags ? flags : "";',
  '  MaiaJsRegex* re;',
  '  for (i = 0; i < mjr_cache_len; i++) {',
  '    if ((mjr_cache[i].pat == p || strcmp(mjr_cache[i].pat, p) == 0) &&',
  '        (mjr_cache[i].flags == f || strcmp(mjr_cache[i].flags, f) == 0)) {',
  '      return (void*)mjr_cache[i].re;',
  '    }',
  '  }',
  '  re = maia_js_regex_compile(p, f);',
  '  if (re && mjr_cache_len < MJR_CACHE_CAP) {',
  '    mjr_cache[mjr_cache_len].pat = mjr_strdup_maia(p, strlen(p));',
  '    mjr_cache[mjr_cache_len].flags = mjr_strdup_maia(f, strlen(f));',
  '    mjr_cache[mjr_cache_len].re = re;',
  '    mjr_cache_len++;',
  '  }',
  '  return (void*)re;',
  '}',
  'int __maiaregex__test(void* re_ptr, const char* str) {',
  '  if (!re_ptr || !str) return 0;',
  '  return maia_js_regex_test_utf8((const MaiaJsRegex*)re_ptr, str);',
  '}',
  'const char* __maiaregex__replace(const char* str, void* re_ptr, const char* repl) {',
  '  char* out;',
  '  if (!str) return "";',
  '  if (!re_ptr) return str;',
  '  out = maia_js_regex_replace_utf8((const MaiaJsRegex*)re_ptr, str, repl ? repl : "");',
  '  return out ? (const char*)out : str;',
  '}',
  'void* __maiaregex__match(const char* str, void* re_ptr) {',
  '  MaiaJsRegexMatch m;',
  '  void* arr;',
  '  unsigned int i;',
  '  if (!str || !re_ptr) return 0;',
  '  if (!maia_js_regex_exec_utf8((const MaiaJsRegex*)re_ptr, str, 0U, &m)) return 0;',
  '  arr = maia_runtime_alloc_value__iiii(2, (int)m.capture_count, 0, 0);',
  '  for (i = 0; i < m.capture_count; i++) {',
  '    if (m.cap_matched[i]) {',
  '      unsigned int clen = m.cap_end[i] - m.cap_start[i];',
  '      char* cstr = mjr_strdup_maia(str + m.cap_start[i], clen);',
  '      maia_runtime_value_set_index__pvil(arr, (int)i, (long)cstr);',
  '    } else {',
  '      maia_runtime_value_set_index__pvil(arr, (int)i, 0L);',
  '    }',
  '  }',
  '  maia_runtime_value_set_property__pvpvl(arr, (char*)"index", (long)m.start_utf16);',
  '  return arr;',
  '}',
].join('\n');
const nativeRegexBridgeBlock = preprocessCSource(rawRegexBridgeBlock, {
  sourceFile: path.join(maiaregexDir, 'maia_js_regex.c'),
  resolveSystemIncludes: false
});

code = code.replace(/^extern\s+void\*\s+__malloc\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+void\s+__free\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+unsigned\s+int\s+strlen\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+int\s+strcmp\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+int\s+strncmp\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+char\*\s+strcpy\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+void\*\s+__maiaregex__new\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+int\s+__maiaregex__test\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+const\s+char\*\s+__maiaregex__replace\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+void\*\s+__maiaregex__match\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+void\s+__exc_push\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+void\s+__exc_pop\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+int\s+__exc_active\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+int\s+__exc_type\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+void\*\s+__exc_data\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+void\s+__exc_throw\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+void\s+__exc_clear\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+int\s+__exc_matches\([^)]*\);\s*$/gm, '');

const marker = '/* Runtime interface */';
const fullBlock = `${nativeRuntimeBlock}\n${nativeRegexBridgeBlock}`;
if (code.includes(marker)) {
  code = code.replace(marker, `${marker}\n${fullBlock}`);
} else {
  code = `${fullBlock}\n${code}`;
}

fs.writeFileSync(cPath, code, 'utf8');
console.log('[patch_bundle_c_runtime] Patched native WASM libc/malloc into', cPath);
