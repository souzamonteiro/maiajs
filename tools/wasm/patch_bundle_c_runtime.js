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
].join('\n');

code = code.replace(/^extern\s+void\*\s+__malloc\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+void\s+__free\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+unsigned\s+int\s+strlen\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+int\s+strcmp\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+int\s+strncmp\([^)]*\);\s*$/gm, '');
code = code.replace(/^extern\s+char\*\s+strcpy\([^)]*\);\s*$/gm, '');

const marker = '/* Runtime interface */';
if (code.includes(marker)) {
  code = code.replace(marker, `${marker}\n${nativeRuntimeBlock}`);
} else {
  code = `${nativeRuntimeBlock}\n${code}`;
}

fs.writeFileSync(cPath, code, 'utf8');
console.log('[patch_bundle_c_runtime] Patched native WASM libc/malloc into', cPath);
