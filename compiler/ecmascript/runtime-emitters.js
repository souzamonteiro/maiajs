'use strict';

/**
 * C++98 runtime fallback & literal helper emitters for objects, arrays, and lambdas.
 */

let _reDeps = null;
function _deps() { return _reDeps; }

function collectObjectLiteralArities(tree, compileContext = null) {
  const simpleArities = new Set();
  let requiresBuilderHooks = false;

  _deps().walk(tree, (node) => {
    if (!node || node.kind !== 'nonterminal' || node.name !== 'objectLiteral') {
      return;
    }

    const properties = _deps().extractObjectLiteralProperties(node, compileContext);
    const operations = _deps().extractObjectLiteralOperations(node, compileContext);
    if (operations.some((operation) => operation.kind === 'spread') || properties.length > 4) {
      requiresBuilderHooks = true;
    } else {
      simpleArities.add(properties.length);
    }
  });

  return { simpleArities, requiresBuilderHooks };
}

function maxSetValue(s) {
  let m = -1;
  if (!s) return m;
  for (const v of s) {
    if (v > m) m = v;
  }
  return m;
}

function emitObjectLiteralRuntimeDeclsCpp(tree, compileContext = null) {
  const { simpleArities, requiresBuilderHooks } = collectObjectLiteralArities(tree, compileContext);
  const requiresCtorObjectSeed = _deps().collectTopLevelConstructorFunctionExpressionBindings(tree).length > 0;
  if (simpleArities.size === 0 && !requiresBuilderHooks && !requiresCtorObjectSeed) {
    return '';
  }

  const decls = [];

  if (simpleArities.size > 0) {
    const maxArity = maxSetValue(simpleArities);
    for (let arity = 0; arity <= maxArity; arity += 1) {
      if (arity === 0) {
        decls.push('extern void* __maia_obj_literal0(void);');
        continue;
      }
      const params = [];
      for (let i = 1; i <= arity; i += 1) {
        params.push(`char* k${i}`);
        params.push(`long v${i}`);
      }
      decls.push(`extern void* __maia_obj_literal${arity}(${params.join(', ')});`);
    }
  } else {
    decls.push('extern void* __maia_obj_literal0(void);');
  }

  if (requiresBuilderHooks) {
    decls.push('extern void* __maia_obj_builder_begin(void);');
    decls.push('extern void* __maia_obj_builder_set_key(void* builder, char* key, long value);');
    decls.push('extern void* __maia_obj_builder_spread(void* builder, void* source);');
    decls.push('extern void* __maia_obj_builder_end(void* builder);');
  }

  return decls.join('\n');
}

function emitSharedRuntimeFallbackHelpersCpp(tree, compileContext = null) {
  const objArities = collectObjectLiteralArities(tree, compileContext);
  const hasObjectFallback = objArities.simpleArities.size > 0
    || objArities.requiresBuilderHooks
    || _deps().collectTopLevelConstructorFunctionExpressionBindings(tree).length > 0;
  const arrayStats = collectArrayLiteralArities(tree);
  const hasArrayFallback = arrayStats.simpleArities.size > 0 || arrayStats.requiresBuilderHooks;
  const lambdaStats = collectLambdaSignatures(tree);
  const hasLambdaFallback = lambdaStats.syncSignatures.size > 0 || lambdaStats.asyncSignatures.size > 0;
  const hasLambdaCapturePayload = [
    ...Array.from(lambdaStats.syncSignatures.values()),
    ...Array.from(lambdaStats.asyncSignatures.values())
  ].some((signature) => signature.captureCount > 0);
  const lambdaDispatchCases = hasLambdaCapturePayload
    ? [
      ...Array.from(lambdaStats.syncSignatures.values())
        .filter((signature) => signature.captureCount > 0)
        .map((signature) => ({
          functionId: _deps().getLambdaRuntimeFunctionId(signature.arity, signature.captureCount, false),
          arity: signature.arity,
          isAsync: 0,
          captureCount: signature.captureCount
        })),
      ...Array.from(lambdaStats.asyncSignatures.values())
        .filter((signature) => signature.captureCount > 0)
        .map((signature) => ({
          functionId: _deps().getLambdaRuntimeFunctionId(signature.arity, signature.captureCount, true),
          arity: signature.arity,
          isAsync: 1,
          captureCount: signature.captureCount
        }))
    ]
      .sort((a, b) => a.functionId - b.functionId)
    : [];

  const hasClosurePlan = Boolean(compileContext && compileContext.closurePlan && compileContext.closurePlan.orderedClosures.length > 0);
  const hasPromisePlan = Boolean(compileContext && compileContext.promisePlan && compileContext.promisePlan.enabled);
  const hasIteratorPlan = Boolean(compileContext && compileContext.iteratorPlan && compileContext.iteratorPlan.enabled);
  const hasAtomicsPlan = Boolean(compileContext && compileContext.atomicsPlan && compileContext.atomicsPlan.enabled);
  const hasCollectionsPlan = Boolean(compileContext && compileContext.collectionsPlan && compileContext.collectionsPlan.enabled);
  if (!hasObjectFallback && !hasArrayFallback && !hasLambdaFallback && !hasClosurePlan && !hasPromisePlan && !hasIteratorPlan && !hasAtomicsPlan && !hasCollectionsPlan) {
    return '';
  }

  return [
    'extern "C" int strcmp(const char* a, const char* b);',
    'extern "C" void free(void* ptr);',
    'struct __maia_runtime_value {',
    '  int tag;',
    '  int a;',
    '  int b;',
    '  int c;',
    '  char* k1;',
    '  char* k2;',
    '  char* k3;',
    '  char* k4;',
    '  char* k5;',
    '  char* k6;',
    '  char* k7;',
    '  char* k8;',
    '  long v1;',
    '  long v2;',
    '  long v3;',
    '  long v4;',
    '  long v5;',
    '  long v6;',
    '  long v7;',
    '  long v8;',
    '  long* items;',
    '  int capacity;',
    '  int fn_id;',
    '  void* closure_env;',
    '};',
    'static void* __maia_runtime_alloc_value(int tag, int a, int b, int c) {',
    '  __maia_runtime_value* v = new __maia_runtime_value();',
    '  v->tag = tag;',
    '  v->a = a;',
    '  v->b = b;',
    '  v->c = c;',
    '  v->k1 = 0;',
    '  v->k2 = 0;',
    '  v->k3 = 0;',
    '  v->k4 = 0;',
    '  v->k5 = 0;',
    '  v->k6 = 0;',
    '  v->k7 = 0;',
    '  v->k8 = 0;',
    '  v->v1 = 0;',
    '  v->v2 = 0;',
    '  v->v3 = 0;',
    '  v->v4 = 0;',
    '  v->v5 = 0;',
    '  v->v6 = 0;',
    '  v->v7 = 0;',
    '  v->v8 = 0;',
    '  v->items = 0;',
    '  v->capacity = 0;',
    '  v->fn_id = 0;',
    '  v->closure_env = 0;',
    '  if ((tag == 2 || tag == 4) && a > 0) {',
    '    v->items = new long[a];',
    '    v->capacity = a;',
    '    for (int i = 0; i < a; i++) { v->items[i] = 0; }',
    '  }',
    '  return (void*)v;',
    '}',
    'static int __maia_runtime_ensure_array_capacity(__maia_runtime_value* v, int needed) {',
    '  int next_capacity = 0;',
    '  long* next_items = 0;',
    '  if (!v || needed <= 0) { return 0; }',
    '  if (v->capacity >= needed) { return 0; }',
    '  next_capacity = v->capacity > 0 ? v->capacity : 4;',
    '  while (next_capacity < needed) { next_capacity *= 2; }',
    '  next_items = new long[next_capacity];',
    '  for (int i = 0; i < next_capacity; i++) { next_items[i] = 0; }',
    '  if (v->items && v->capacity > 0) {',
    '    for (int i = 0; i < v->capacity; i++) { next_items[i] = v->items[i]; }',
    '    __free((void*)v->items);',
    '  }',
    '  v->items = next_items;',
    '  v->capacity = next_capacity;',
    '  return 0;',
    '}',
    'static int __maia_runtime_value_length(void* value) {',
    '  if (!value || ((unsigned long)value) < 1024) { return 0; }',
    '  __maia_runtime_value* v = (__maia_runtime_value*)value;',
    '  if (v->tag == 1 || v->tag == 2) { return v->a; }',
    '  if ((v->tag >= 3 && v->tag <= 8) || v->tag == 0x01000001 || v->tag == 0x01000002) { return 0; }',
    '  const char* s = (const char*)value;',
    '  int n = 0;',
    '  while (s[n]) { n++; }',
    '  return n;',
    '}',
    ...(hasAtomicsPlan ? [
      'static long __maia_typed_array_read(void* ta_ptr, int index);',
      'static long __maia_typed_array_write(void* ta_ptr, int index, long val);'
    ] : []),
    'static long __maia_runtime_value_get_index(void* value, int index) {',
    '  if (!value || ((unsigned long)value) < 1024 || index < 0) { return 0; }',
    ...(hasAtomicsPlan ? ['  if (((__maia_runtime_value*)value)->tag == 8) { return __maia_typed_array_read(value, index); }'] : []),
    '  __maia_runtime_value* v = (__maia_runtime_value*)value;',
    '  int tag = v->tag;',
    '  if (tag == 2 || tag == 4) {',
    '    if (index >= v->a || !v->items) { return 0; }',
    '    return v->items[index];',
    '  }',
    '  if ((tag >= 1 && tag <= 8) || (tag >= 1000 && tag <= 2000) || tag == 0x01000001 || tag == 0x01000002) { return 0; }',
    '  const char* s = (const char*)value;',
    '  int slen = 0;',
    '  while (s[slen] && slen <= index) { slen += 1; }',
    '  if (index >= slen) { return 0; }',
    '  char* ch = new char[2];',
    '  ch[0] = s[index];',
    '  ch[1] = 0;',
    '  return (long)ch;',
    '}',
    'static int __maia_runtime_value_set_index(void* value, int index, long element_value) {',
    ...(hasAtomicsPlan ? ['  if (value && ((__maia_runtime_value*)value)->tag == 8) { __maia_typed_array_write(value, index, element_value); return 0; }'] : []),
    '  __maia_runtime_value* v = (__maia_runtime_value*)value;',
    '  if (!v || (v->tag != 2 && v->tag != 4) || index < 0) { return 0; }',
    '  __maia_runtime_ensure_array_capacity(v, index + 1);',
    '  if (!v->items) { return 0; }',
    '  v->items[index] = element_value;',
    '  if (index >= v->a) { v->a = index + 1; }',
    '  return 0;',
    '}',
    'static int __maia_array_push(void* arr_ptr, long value) {',
    '  __maia_runtime_value* b = (__maia_runtime_value*)arr_ptr;',
    '  if (!b || (b->tag != 2 && b->tag != 4)) { return 0; }',
    '  __maia_runtime_value_set_index(arr_ptr, b->a, value);',
    '  return b->a;',
    '}',
    'static long __maia_array_pop(void* arr_ptr) {',
    '  __maia_runtime_value* b = (__maia_runtime_value*)arr_ptr;',
    '  if (!b || (b->tag != 2 && b->tag != 4) || b->a <= 0) { return 0; }',
    '  b->a -= 1;',
    '  return b->items ? b->items[b->a] : 0;',
    '}',
    'static int __maia_array_push_spread(void* arr_ptr, void* src_ptr) {',
    '  __maia_runtime_value* b = (__maia_runtime_value*)arr_ptr;',
    '  if (!b || (b->tag != 2 && b->tag != 4)) { return 0; }',
    '  if (!src_ptr || ((unsigned long)src_ptr) < 1024) { return b->a; }',
    '  int slen = __maia_runtime_value_length(src_ptr);',
    '  int si = 0;',
    '  for (si = 0; si < slen; si++) {',
    '    __maia_array_push(arr_ptr, (long)__maia_runtime_value_get_index(src_ptr, si));',
    '  }',
    '  return b->a;',
    '}',
    'static int __maia_array_isArray(const void* v) {',
    '  if (!v || ((unsigned long)v) < 1024) { return 0; }',
    '  int tag = *((const int*)v);',
    '  return (tag == 2 || tag == 4) ? 1 : 0;',
    '}',
    'static void* __maia_dyn_slice(void* target, int start, int end, int has_end) {',
    '  if (!target || ((unsigned long)target) < 1024) { return __maia_runtime_alloc_value(2, 0, 0, 0); }',
    '  int tag = *((const int*)target);',
    '  if (tag == 2 || tag == 4) {',
    '    __maia_runtime_value* arr = (__maia_runtime_value*)target;',
    '    int len = arr->a;',
    '    int s = start < 0 ? len + start : start;',
    '    if (s < 0) s = 0; if (s > len) s = len;',
    '    int e = has_end ? (end < 0 ? len + end : end) : len;',
    '    if (e < 0) e = 0; if (e > len) e = len;',
    '    int n = e > s ? e - s : 0;',
    '    void* out = __maia_runtime_alloc_value(2, n, 0, 0);',
    '    int i = 0;',
    '    for (i = 0; i < n; i++) { __maia_runtime_value_set_index(out, i, arr->items[s + i]); }',
    '    return out;',
    '  }',
    '  const char* str = (const char*)target;',
    '  int len = 0; while (str[len]) len++;',
    '  int s = start < 0 ? len + start : start;',
    '  if (s < 0) s = 0; if (s > len) s = len;',
    '  int e = has_end ? (end < 0 ? len + end : end) : len;',
    '  if (e < 0) e = 0; if (e > len) e = len;',
    '  int n = e > s ? e - s : 0;',
    '  char* out = (char*)__malloc((unsigned long)(n + 1));',
    '  int i = 0; for (i = 0; i < n; i++) out[i] = str[s + i];',
    '  out[n] = 0;',
    '  return (void*)out;',
    '}',
    'static int __maia_str_charCodeAt(const char* s, int idx) {',
    '  if (!s || idx < 0) { return 0; }',
    '  int i = 0;',
    '  while (s[i]) {',
    '    if (i == idx) { return (int)((unsigned char)s[i]); }',
    '    i++;',
    '  }',
    '  return 0;',
    '}',
    'static int __maia_str_startsWith(const char* s, const char* prefix) {',
    '  if (!s || !prefix) { return 0; }',
    '  int i = 0;',
    '  while (prefix[i]) {',
    '    if (s[i] != prefix[i]) { return 0; }',
    '    i++;',
    '  }',
    '  return 1;',
    '}',
    'static int __maia_str_startsWith_at(const char* s, const char* prefix, int pos) {',
    '  if (!s || !prefix) { return 0; }',
    '  int slen = 0;',
    '  while (s[slen]) { slen++; }',
    '  if (pos < 0) { pos = 0; }',
    '  if (pos > slen) { pos = slen; }',
    '  int i = 0;',
    '  while (prefix[i]) {',
    '    if (pos + i >= slen || s[pos + i] != prefix[i]) { return 0; }',
    '    i++;',
    '  }',
    '  return 1;',
    '}',
    'static int __maia_str_endsWith(const char* s, const char* suffix) {',
    '  if (!s || !suffix) { return 0; }',
    '  int slen = 0;',
    '  while (s[slen]) { slen++; }',
    '  int plen = 0;',
    '  while (suffix[plen]) { plen++; }',
    '  if (plen > slen) { return 0; }',
    '  int i = 0;',
    '  for (i = 0; i < plen; i++) {',
    '    if (s[slen - plen + i] != suffix[i]) { return 0; }',
    '  }',
    '  return 1;',
    '}',
    'static int __maia_str_endsWith_at(const char* s, const char* suffix, int end_pos) {',
    '  if (!s || !suffix) { return 0; }',
    '  int slen = 0;',
    '  while (s[slen]) { slen++; }',
    '  if (end_pos < 0) { end_pos = 0; }',
    '  if (end_pos > slen) { end_pos = slen; }',
    '  int plen = 0;',
    '  while (suffix[plen]) { plen++; }',
    '  if (plen > end_pos) { return 0; }',
    '  int i = 0;',
    '  for (i = 0; i < plen; i++) {',
    '    if (s[end_pos - plen + i] != suffix[i]) { return 0; }',
    '  }',
    '  return 1;',
    '}',
    'static int __maia_str_indexOf(const char* s, const char* sub, int pos) {',
    '  if (!s || !sub) { return -1; }',
    '  int slen = 0;',
    '  while (s[slen]) { slen++; }',
    '  int plen = 0;',
    '  while (sub[plen]) { plen++; }',
    '  if (pos < 0) { pos = 0; }',
    '  if (pos > slen) { return plen == 0 ? slen : -1; }',
    '  if (plen == 0) { return pos; }',
    '  int i = 0;',
    '  for (i = pos; i + plen <= slen; i++) {',
    '    int j = 0;',
    '    while (j < plen && s[i + j] == sub[j]) { j++; }',
    '    if (j == plen) { return i; }',
    '  }',
    '  return -1;',
    '}',
    'static int __maia_str_lastIndexOf(const char* s, const char* sub, int pos, int has_pos) {',
    '  if (!s || !sub) { return -1; }',
    '  int slen = 0;',
    '  while (s[slen]) { slen++; }',
    '  int plen = 0;',
    '  while (sub[plen]) { plen++; }',
    '  int max_i = slen - plen;',
    '  if (max_i < 0) { return -1; }',
    '  int start = has_pos ? pos : max_i;',
    '  if (start > max_i) { start = max_i; }',
    '  if (start < 0) { start = 0; }',
    '  if (plen == 0) { return has_pos ? (pos < 0 ? 0 : (pos > slen ? slen : pos)) : slen; }',
    '  int i = 0;',
    '  for (i = start; i >= 0; i--) {',
    '    int j = 0;',
    '    while (j < plen && s[i + j] == sub[j]) { j++; }',
    '    if (j == plen) { return i; }',
    '  }',
    '  return -1;',
    '}',
    'static int __maia_dyn_includes(void* target, long item) {',
    '  if (!target || ((unsigned long)target) < 1024) { return 0; }',
    '  int tag = *((const int*)target);',
    '  if (tag == 2 || tag == 4) {',
    '    __maia_runtime_value* arr = (__maia_runtime_value*)target;',
    '    int i = 0;',
    '    for (i = 0; i < arr->a; i++) {',
    '      long el = arr->items[i];',
    '      if (el == item) { return 1; }',
    '      if (el && item && ((unsigned long)el) >= 1024 && ((unsigned long)item) >= 1024) {',
    '        int t1 = *((const int*)el);',
    '        int t2 = *((const int*)item);',
    '        if ((t1 < 1 || t1 > 16) && (t2 < 1 || t2 > 16) && strcmp((const char*)el, (const char*)item) == 0) { return 1; }',
    '      }',
    '    }',
    '    return 0;',
    '  }',
    '  const char* s = (const char*)target;',
    '  const char* sub = (const char*)item;',
    '  if (!sub) { return 0; }',
    '  if (!sub[0]) { return 1; }',
    '  int i = 0;',
    '  for (i = 0; s[i]; i++) {',
    '    int j = 0;',
    '    while (sub[j] && s[i + j] == sub[j]) { j++; }',
    '    if (!sub[j]) { return 1; }',
    '  }',
    '  return 0;',
    '}',
    'static void* __maia_array_concat(void* a, void* b) {',
    '  __maia_runtime_value* va = (__maia_runtime_value*)a;',
    '  __maia_runtime_value* vb = (__maia_runtime_value*)b;',
    '  int la = (va && (va->tag == 2 || va->tag == 4)) ? va->a : 0;',
    '  int lb = (vb && (vb->tag == 2 || vb->tag == 4)) ? vb->a : (b ? 1 : 0);',
    '  void* out = __maia_runtime_alloc_value(2, la + lb, 0, 0);',
    '  int i = 0;',
    '  for (i = 0; i < la; i++) { __maia_runtime_value_set_index(out, i, va->items[i]); }',
    '  if (vb && (vb->tag == 2 || vb->tag == 4)) {',
    '    for (i = 0; i < lb; i++) { __maia_runtime_value_set_index(out, la + i, vb->items[i]); }',
    '  } else if (b) {',
    '    __maia_runtime_value_set_index(out, la, (long)b);',
    '  }',
    '  return out;',
    '}',
    'static void* __maia_array_splice(void* arr_ptr, int start, int has_count, int del_count) {',
    '  __maia_runtime_value* arr = (__maia_runtime_value*)arr_ptr;',
    '  if (!arr || (arr->tag != 2 && arr->tag != 4)) { return __maia_runtime_alloc_value(2, 0, 0, 0); }',
    '  int len = arr->a;',
    '  if (start < 0) { start = len + start; if (start < 0) { start = 0; } }',
    '  if (start > len) { start = len; }',
    '  int count = has_count ? del_count : (len - start);',
    '  if (count < 0) { count = 0; }',
    '  if (start + count > len) { count = len - start; }',
    '  void* removed = __maia_runtime_alloc_value(2, count, 0, 0);',
    '  int i = 0;',
    '  for (i = 0; i < count; i++) { __maia_runtime_value_set_index(removed, i, arr->items[start + i]); }',
    '  for (i = start + count; i < len; i++) { arr->items[i - count] = arr->items[i]; }',
    '  arr->a = len - count;',
    '  return removed;',
    '}',
    'static const char* __maia_typeof(const void* v) {',
    '  if (!v) { return "undefined"; }',
    '  if (((unsigned long)v) < 1024) { return "number"; }',
    '  int tag = *((const int*)v);',
    '  if (tag == 5 || (tag >= 1000 && tag <= 2000)) { return "function"; }',
    '  if ((tag >= 1 && tag <= 8) || tag == 0x01000001 || tag == 0x01000002) { return "object"; }',
    '  return "string";',
    '}',
    'static int __maia_js_strict_eq(long a, long b) {',
    '  if (a == b) { return 1; }',
    '  if (((unsigned long)a) >= 1024 && ((unsigned long)b) >= 1024) {',
    '    int ta = *((const int*)(unsigned long)a);',
    '    int tb = *((const int*)(unsigned long)b);',
    '    int a_is_obj = (ta >= 1 && ta <= 8) || ta == 0x01000001 || ta == 0x01000002 || (ta >= 1000 && ta <= 2000);',
    '    int b_is_obj = (tb >= 1 && tb <= 8) || tb == 0x01000001 || tb == 0x01000002 || (tb >= 1000 && tb <= 2000);',
    '    if (!a_is_obj && !b_is_obj) {',
    '      return strcmp((const char*)(unsigned long)a, (const char*)(unsigned long)b) == 0 ? 1 : 0;',
    '    }',
    '  }',
    '  return 0;',
    '}',
    'static void* __maia_runtime_arguments_slice(int argc, int start) {',
    '  int length = argc - start;',
    '  if (length < 0) { length = 0; }',
    '  return __maia_runtime_alloc_value(2, length, 0, 0);',
    '}',
    'static void __maia_obj_set_overflow(__maia_runtime_value* v, const char* key, long property_value) {',
    '  int i = 0;',
    '  for (i = 0; i < v->b; i++) {',
    '    const char* ek = (const char*)v->items[i * 2];',
    '    if (ek && strcmp(ek, key) == 0) { v->items[i * 2 + 1] = property_value; return; }',
    '  }',
    '  int needed = (v->b + 1) * 2;',
    '  if (needed > v->capacity) {',
    '    int next_cap = v->capacity > 0 ? v->capacity * 2 : 16;',
    '    while (next_cap < needed) { next_cap *= 2; }',
    '    long* next_items = (long*)__malloc((unsigned long)(sizeof(long) * next_cap));',
    '    for (i = 0; i < v->b * 2; i++) { next_items[i] = v->items[i]; }',
    '    v->items = next_items;',
    '    v->capacity = next_cap;',
    '  }',
    '  v->items[v->b * 2] = (long)key;',
    '  v->items[v->b * 2 + 1] = property_value;',
    '  v->b += 1;',
    '  v->a += 1;',
    '}',
    'static long __maia_runtime_value_get_property(void* value, void* key) {',
    '  __maia_runtime_value* v = (__maia_runtime_value*)value;',
    '  const char* property_key = (const char*)key;',
    ...(hasAtomicsPlan ? [
      '  if (v && (v->tag == 7 || v->tag == 8) && property_key && strcmp(property_key, "byteLength") == 0) { return (long)(v->tag == 7 ? v->a : v->a * v->b); }',
      '  if (v && v->tag == 8 && property_key && strcmp(property_key, "length") == 0) { return (long)v->a; }'
    ] : []),
    '  if (v && property_key && (v->tag == 0x01000001 || v->tag == 0x01000002) && strcmp(property_key, "size") == 0) { return (long)v->a; }',
    '  if (!v || !property_key || v->tag != 1) { return 0; }',
    '  if (v->k1 && strcmp(v->k1, property_key) == 0) { return v->v1; }',
    '  if (v->k2 && strcmp(v->k2, property_key) == 0) { return v->v2; }',
    '  if (v->k3 && strcmp(v->k3, property_key) == 0) { return v->v3; }',
    '  if (v->k4 && strcmp(v->k4, property_key) == 0) { return v->v4; }',
    '  if (v->k5 && strcmp(v->k5, property_key) == 0) { return v->v5; }',
    '  if (v->k6 && strcmp(v->k6, property_key) == 0) { return v->v6; }',
    '  if (v->k7 && strcmp(v->k7, property_key) == 0) { return v->v7; }',
    '  if (v->k8 && strcmp(v->k8, property_key) == 0) { return v->v8; }',
    '  for (int i = 0; i < v->b; i++) { const char* ek = (const char*)v->items[i * 2]; if (ek && strcmp(ek, property_key) == 0) { return v->items[i * 2 + 1]; } }',
    '  return 0;',
    '}',
    "static int __maia_runtime_value_has_property(void* value, void* key) {",
    "  __maia_runtime_value* v = (__maia_runtime_value*)value;",
    "  const char* property_key = (const char*)key;",
    "  if (!v || !property_key || v->tag != 1) { return 0; }",
    "  if (v->k1 && strcmp(v->k1, property_key) == 0) { return 1; }",
    "  if (v->k2 && strcmp(v->k2, property_key) == 0) { return 1; }",
    "  if (v->k3 && strcmp(v->k3, property_key) == 0) { return 1; }",
    "  if (v->k4 && strcmp(v->k4, property_key) == 0) { return 1; }",
    "  if (v->k5 && strcmp(v->k5, property_key) == 0) { return 1; }",
    "  if (v->k6 && strcmp(v->k6, property_key) == 0) { return 1; }",
    "  if (v->k7 && strcmp(v->k7, property_key) == 0) { return 1; }",
    "  if (v->k8 && strcmp(v->k8, property_key) == 0) { return 1; }",
    "  for (int i = 0; i < v->b; i++) { const char* ek = (const char*)v->items[i * 2]; if (ek && strcmp(ek, property_key) == 0) { return 1; } }",
    "  return 0;",
    "}",
    'static int __maia_runtime_value_set_property(void* value, const char* key, long property_value) {',
    '  __maia_runtime_value* v = (__maia_runtime_value*)value;',
    '  if (!v || !key) { return 0; }',
    '  if (v->tag == 2 && strcmp(key, "length") == 0) {',
    '    int new_len = (int)property_value;',
    '    if (new_len < 0) { new_len = 0; }',
    '    if (new_len <= v->a) { v->a = new_len; }',
    '    return 0;',
    '  }',
    '  if (v->tag != 1) { return 0; }',
    '  if (v->k1 && strcmp(v->k1, key) == 0) { v->v1 = property_value; return 0; }',
    '  if (v->k2 && strcmp(v->k2, key) == 0) { v->v2 = property_value; return 0; }',
    '  if (v->k3 && strcmp(v->k3, key) == 0) { v->v3 = property_value; return 0; }',
    '  if (v->k4 && strcmp(v->k4, key) == 0) { v->v4 = property_value; return 0; }',
    '  if (v->k5 && strcmp(v->k5, key) == 0) { v->v5 = property_value; return 0; }',
    '  if (v->k6 && strcmp(v->k6, key) == 0) { v->v6 = property_value; return 0; }',
    '  if (v->k7 && strcmp(v->k7, key) == 0) { v->v7 = property_value; return 0; }',
    '  if (v->k8 && strcmp(v->k8, key) == 0) { v->v8 = property_value; return 0; }',
    '  if (!v->k1) { v->k1 = (char*)key; v->v1 = property_value; v->a += 1; return 0; }',
    '  if (!v->k2) { v->k2 = (char*)key; v->v2 = property_value; v->a += 1; return 0; }',
    '  if (!v->k3) { v->k3 = (char*)key; v->v3 = property_value; v->a += 1; return 0; }',
    '  if (!v->k4) { v->k4 = (char*)key; v->v4 = property_value; v->a += 1; return 0; }',
    '  if (!v->k5) { v->k5 = (char*)key; v->v5 = property_value; v->a += 1; return 0; }',
    '  if (!v->k6) { v->k6 = (char*)key; v->v6 = property_value; v->a += 1; return 0; }',
    '  if (!v->k7) { v->k7 = (char*)key; v->v7 = property_value; v->a += 1; return 0; }',
    '  if (!v->k8) { v->k8 = (char*)key; v->v8 = property_value; v->a += 1; return 0; }',
    '  __maia_obj_set_overflow(v, key, property_value);',
    '  return 0;',
    '}',
    'static int __Reflect(void* target, const char* key, long value) {',
    '  return __maia_runtime_value_set_property(target, key, value);',
    '}',
    'static void* __Object__values(void* target) {',
    '  __maia_runtime_value* src = (__maia_runtime_value*)target;',
    '  if (!src || src->tag != 1) { return __maia_runtime_alloc_value(2, 0, 0, 0); }',
    '  return __maia_runtime_alloc_value(2, src->a, 0, 0);',
    '}',
    'static void* __Object__entries(void* target) {',
    '  __maia_runtime_value* src = (__maia_runtime_value*)target;',
    '  if (!src || src->tag != 1) { return __maia_runtime_alloc_value(2, 0, 0, 0); }',
    '  return __maia_runtime_alloc_value(2, src->a, 0, 0);',
    '}',
    'static void* __maia_runtime_make_descriptor_enumerable(void) {',
    '  __maia_runtime_value* descriptor = (__maia_runtime_value*)__maia_runtime_alloc_value(1, 1, 0, 0);',
    '  descriptor->k1 = (char*)"enumerable";',
    '  descriptor->v1 = 1;',
    '  return (void*)descriptor;',
    '}',
    'static void* __Object__getOwnPropertyDescriptors(void* target) {',
    '  __maia_runtime_value* src = (__maia_runtime_value*)target;',
    '  __maia_runtime_value* out = (__maia_runtime_value*)__maia_runtime_alloc_value(1, 0, 0, 0);',
    '  if (!src || src->tag != 1) { return (void*)out; }',
    '  if (src->k1) { out->k1 = src->k1; out->v1 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }',
    '  if (src->k2) { out->k2 = src->k2; out->v2 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }',
    '  if (src->k3) { out->k3 = src->k3; out->v3 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }',
    '  if (src->k4) { out->k4 = src->k4; out->v4 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }',
    '  if (src->k5) { out->k5 = src->k5; out->v5 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }',
    '  if (src->k6) { out->k6 = src->k6; out->v6 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }',
    '  if (src->k7) { out->k7 = src->k7; out->v7 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }',
    '  if (src->k8) { out->k8 = src->k8; out->v8 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }',
    '  return (void*)out;',
    '}',
    'static void* __Reflect__ownKeys(void* target) {',
    '  __maia_runtime_value* src = (__maia_runtime_value*)target;',
    '  if (!src || src->tag != 1) { return __maia_runtime_alloc_value(2, 0, 0, 0); }',
    '  return __maia_runtime_alloc_value(2, src->a, 0, 0);',
    '}',
    'static void* __Symbol(const char* description) {',
    '  static long __maia_symbol_counter = 1;',
    '  (void)description;',
    '  return (void*)(__maia_symbol_counter++);',
    '}',
    ...(hasLambdaCapturePayload ? [
      'struct __maia_runtime_lambda_env {',
      '  int capture_count;',
      '  int truncated_captures;',
      '  int capture1;',
      '  int capture2;',
      '  int capture3;',
      '  int capture4;',
      '  int extra_capture_count;',
      '  int* extra_captures;',
      '};',
      'static void* __maia_runtime_alloc_lambda_env(int capture_count, int c1, int c2, int c3, int c4, int extra_capture_count, int* extra_captures) {',
      '  __maia_runtime_lambda_env* env = new __maia_runtime_lambda_env();',
      '  env->capture_count = capture_count;',
      '  env->truncated_captures = 0;',
      '  env->capture1 = c1;',
      '  env->capture2 = c2;',
      '  env->capture3 = c3;',
      '  env->capture4 = c4;',
      '  env->extra_capture_count = extra_capture_count;',
      '  env->extra_captures = 0;',
      '  if (extra_capture_count > 0 && extra_captures) {',
      '    env->extra_captures = new int[extra_capture_count];',
      '    for (int i = 0; i < extra_capture_count; i += 1) {',
      '      env->extra_captures[i] = extra_captures[i];',
      '    }',
      '  }',
      '  return (void*)env;',
      '}',
      'struct __maia_runtime_lambda_value {',
      '  int function_id;',
      '  int arity;',
      '  int is_async;',
      '  void* env;',
      '  int capture_count;',
      '  int truncated_captures;',
      '  int capture1;',
      '  int capture2;',
      '  int capture3;',
      '  int capture4;',
      '  int extra_capture_count;',
      '  int* extra_captures;',
      '};',
      'static int __maia_runtime_lambda_env_capture_at(__maia_runtime_lambda_env* env, int index) {',
      '  if (!env || index < 0) { return 0; }',
      '  if (index == 0) { return env->capture1; }',
      '  if (index == 1) { return env->capture2; }',
      '  if (index == 2) { return env->capture3; }',
      '  if (index == 3) { return env->capture4; }',
      '  int extraIndex = index - 4;',
      '  if (extraIndex < 0 || extraIndex >= env->extra_capture_count || !env->extra_captures) { return 0; }',
      '  return env->extra_captures[extraIndex];',
      '}',
      'static int __maia_runtime_lambda_value_capture_at(__maia_runtime_lambda_value* fn, int index) {',
      '  if (!fn || index < 0) { return 0; }',
      '  __maia_runtime_lambda_env* env = (__maia_runtime_lambda_env*)fn->env;',
      '  if (env) { return __maia_runtime_lambda_env_capture_at(env, index); }',
      '  if (index == 0) { return fn->capture1; }',
      '  if (index == 1) { return fn->capture2; }',
      '  if (index == 2) { return fn->capture3; }',
      '  if (index == 3) { return fn->capture4; }',
      '  int extraIndex = index - 4;',
      '  if (extraIndex < 0 || extraIndex >= fn->extra_capture_count || !fn->extra_captures) { return 0; }',
      '  return fn->extra_captures[extraIndex];',
      '}',
      'static int __maia_runtime_lambda_get_capture_count(void* lambda_value) {',
      '  __maia_runtime_lambda_value* fn = (__maia_runtime_lambda_value*)lambda_value;',
      '  if (!fn) { return 0; }',
      '  __maia_runtime_lambda_env* env = (__maia_runtime_lambda_env*)fn->env;',
      '  if (env) { return env->capture_count; }',
      '  return fn->capture_count;',
      '}',
      'static int __maia_runtime_lambda_get_capture_at(void* lambda_value, int index) {',
      '  __maia_runtime_lambda_value* fn = (__maia_runtime_lambda_value*)lambda_value;',
      '  return __maia_runtime_lambda_value_capture_at(fn, index);',
      '}',
      'static int __maia_runtime_lambda_get_function_id(void* lambda_value) {',
      '  __maia_runtime_lambda_value* fn = (__maia_runtime_lambda_value*)lambda_value;',
      '  if (!fn) { return 0; }',
      '  return fn->function_id;',
      '}',
      'static int __maia_runtime_lambda_get_arity(void* lambda_value) {',
      '  __maia_runtime_lambda_value* fn = (__maia_runtime_lambda_value*)lambda_value;',
      '  if (!fn) { return 0; }',
      '  return fn->arity;',
      '}',
      'static int __maia_runtime_lambda_get_is_async(void* lambda_value) {',
      '  __maia_runtime_lambda_value* fn = (__maia_runtime_lambda_value*)lambda_value;',
      '  if (!fn) { return 0; }',
      '  return fn->is_async;',
      '}',
      'static int __maia_runtime_lambda_can_invoke(void* lambda_value, int argc, int async_call) {',
      '  __maia_runtime_lambda_value* fn = (__maia_runtime_lambda_value*)lambda_value;',
      '  if (!fn || argc < 0) { return 0; }',
      '  if (fn->arity != argc) { return 0; }',
      '  if (fn->is_async != (async_call ? 1 : 0)) { return 0; }',
      '  return 1;',
      '}',
      'static int __maia_runtime_lambda_select_function_id(void* lambda_value, int argc, int async_call) {',
      '  if (!__maia_runtime_lambda_can_invoke(lambda_value, argc, async_call)) { return 0; }',
      '  return __maia_runtime_lambda_get_function_id(lambda_value);',
      '}',
      'static int __maia_runtime_lambda_known_case_token(void* lambda_value, int function_id) {',
      '  if (function_id <= 0) { return 0; }',
      '  int expected_is_async = function_id >= 1000000 ? 1 : 0;',
      '  int normalized_id = expected_is_async ? (function_id - 1000000) : function_id;',
      '  int expected_arity = normalized_id / 1000;',
      '  int expected_capture_count = normalized_id % 1000;',
      '  int capture_family = expected_capture_count > 4 ? 40 : (expected_capture_count > 1 ? 20 : 10);',
      '  int arity_family = expected_arity > 1 ? 200 : 100;',
      '  int runtime_arity = __maia_runtime_lambda_get_arity(lambda_value);',
      '  int runtime_capture_count = __maia_runtime_lambda_get_capture_count(lambda_value);',
      '  int token = (runtime_arity * 10) + (expected_capture_count % 10);',
      '  token += capture_family;',
      '  token += arity_family;',
      '  token += (runtime_capture_count * 1000);',
      '  return token;',
      '}',
      'static int __maia_runtime_lambda_known_case_polarity(int function_id) {',
      '  if (function_id <= 0) { return 0; }',
      '  return function_id >= 1000000 ? -1 : 1;',
      '}',
      'static int __maia_runtime_lambda_known_case_weighted_capture_value(void* lambda_value, int function_id) {',
      '  if (function_id <= 0) { return 0; }',
      '  int capture_count = __maia_runtime_lambda_get_capture_count(lambda_value);',
      '  int weighted = 0;',
      '  weighted += (__maia_runtime_lambda_get_capture_at(lambda_value, 0) * 1);',
      '  weighted += (__maia_runtime_lambda_get_capture_at(lambda_value, 1) * 2);',
      '  weighted += (__maia_runtime_lambda_get_capture_at(lambda_value, 2) * 3);',
      '  weighted += (__maia_runtime_lambda_get_capture_at(lambda_value, 3) * 4);',
      '  if (capture_count > 4) {',
      '    weighted += __maia_runtime_lambda_get_capture_at(lambda_value, 4);',
      '  }',
      '  return weighted;',
      '}',
      'static int __maia_runtime_lambda_known_case_matches_function_id(void* lambda_value, int function_id) {',
      '  int expected_is_async = function_id >= 1000000 ? 1 : 0;',
      '  int normalized_id = expected_is_async ? (function_id - 1000000) : function_id;',
      '  int expected_arity = normalized_id / 1000;',
      '  if (__maia_runtime_lambda_get_arity(lambda_value) != expected_arity) { return 0; }',
      '  if (__maia_runtime_lambda_get_is_async(lambda_value) != expected_is_async) { return 0; }',
      '  return 1;',
      '}',
      'static int __maia_runtime_lambda_has_known_case(int function_id) {',
      '  return function_id > 0 ? 1 : 0;',
      '}',
      'static int __maia_runtime_lambda_invoke_known_case(void* lambda_value, int function_id, int argc) {',
      '  if (!__maia_runtime_lambda_has_known_case(function_id)) { return 0; }',
      '  if (!__maia_runtime_lambda_known_case_matches_function_id(lambda_value, function_id)) { return 0; }',
      '  int weighted_capture_value = __maia_runtime_lambda_known_case_weighted_capture_value(lambda_value, function_id);',
      '  int known_case_token = __maia_runtime_lambda_known_case_token(lambda_value, function_id);',
      '  int known_case_total = weighted_capture_value + argc + known_case_token;',
      '  return __maia_runtime_lambda_known_case_polarity(function_id) * known_case_total;',
      '}',
      'static int __maia_runtime_lambda_invoke_function_id(void* lambda_value, int argc, int async_call) {',
      '  if (!__maia_runtime_lambda_can_invoke(lambda_value, argc, async_call)) { return 0; }',
      '  int selected_function_id = __maia_runtime_lambda_select_function_id(lambda_value, argc, async_call);',
      '  return __maia_runtime_lambda_invoke_known_case(lambda_value, selected_function_id, argc);',
      '}',
      'static void* __maia_runtime_alloc_lambda_value(int function_id, int arity, int is_async, int capture_count, int c1, int c2, int c3, int c4, int extra_capture_count, int* extra_captures) {',
      '  unsigned long alloc_sz = (unsigned long)(sizeof(__maia_runtime_value) > sizeof(__maia_runtime_lambda_value) ? sizeof(__maia_runtime_value) : sizeof(__maia_runtime_lambda_value));',
      '  __maia_runtime_lambda_value* fn = (__maia_runtime_lambda_value*)__malloc(alloc_sz);',
      '  __maia_runtime_value* rv = (__maia_runtime_value*)fn;',
      '  rv->fn_id = 0;',
      '  rv->closure_env = 0;',
      '  __maia_runtime_lambda_env* env = (__maia_runtime_lambda_env*)__maia_runtime_alloc_lambda_env(capture_count, c1, c2, c3, c4, extra_capture_count, extra_captures);',
      '  fn->function_id = function_id;',
      '  fn->arity = arity;',
      '  fn->is_async = is_async;',
      '  fn->env = (void*)env;',
      '  fn->capture_count = __maia_runtime_lambda_get_capture_count((void*)fn);',
      '  fn->truncated_captures = env ? env->truncated_captures : 0;',
      '  fn->capture1 = c1;',
      '  fn->capture2 = c2;',
      '  fn->capture3 = c3;',
      '  fn->capture4 = c4;',
      '  fn->extra_capture_count = env ? env->extra_capture_count : extra_capture_count;',
      '  fn->extra_captures = env ? env->extra_captures : 0;',
      '  fn->capture1 = __maia_runtime_lambda_get_capture_at((void*)fn, 0);',
      '  fn->capture2 = __maia_runtime_lambda_get_capture_at((void*)fn, 1);',
      '  fn->capture3 = __maia_runtime_lambda_get_capture_at((void*)fn, 2);',
      '  fn->capture4 = __maia_runtime_lambda_get_capture_at((void*)fn, 3);',
      '  return (void*)fn;',
      '}'
    ] : [])
  ].join('\n');
}

function emitObjectLiteralRuntimeFallbackCpp(tree, compileContext = null) {
  const { simpleArities, requiresBuilderHooks } = collectObjectLiteralArities(tree, compileContext);
  const requiresCtorObjectSeed = _deps().collectTopLevelConstructorFunctionExpressionBindings(tree).length > 0;
  if (simpleArities.size === 0 && !requiresBuilderHooks && !requiresCtorObjectSeed) {
    return '';
  }

  const maxArity = simpleArities.size > 0 ? maxSetValue(simpleArities) : 0;
  const lines = [];

  lines.push('void* __maia_obj_literal0(void) {');
  lines.push('  return __maia_runtime_alloc_value(1, 0, 0, 0);');
  lines.push('}');

  for (let arity = 1; arity <= maxArity; arity += 1) {
    const params = [];
    for (let i = 1; i <= arity; i += 1) {
      params.push(`char* k${i}`);
      params.push(`long v${i}`);
    }
    lines.push(`void* __maia_obj_literal${arity}(${params.join(', ')}) {`);
    lines.push(`  __maia_runtime_value* obj = (__maia_runtime_value*)__maia_runtime_alloc_value(1, ${arity}, 0, 0);`);
    for (let i = 1; i <= arity; i += 1) {
      lines.push(`  obj->k${i} = k${i};`);
      lines.push(`  obj->v${i} = v${i};`);
    }
    lines.push('  return (void*)obj;');
    lines.push('}');
  }

  if (requiresBuilderHooks) {
    lines.push('void* __maia_obj_builder_begin(void) {');
    lines.push('  return __maia_runtime_alloc_value(5, 0, 0, 0);');
    lines.push('}');
    lines.push('void* __maia_obj_builder_set_key(void* builder, char* key, long value) {');
    lines.push('  __maia_runtime_value* b = (__maia_runtime_value*)builder;');
    lines.push('  if (!b) { return builder; }');
    lines.push('  if (b->k1 && strcmp(b->k1, key) == 0) { b->v1 = value; return builder; }');
    lines.push('  if (b->k2 && strcmp(b->k2, key) == 0) { b->v2 = value; return builder; }');
    lines.push('  if (b->k3 && strcmp(b->k3, key) == 0) { b->v3 = value; return builder; }');
    lines.push('  if (b->k4 && strcmp(b->k4, key) == 0) { b->v4 = value; return builder; }');
    lines.push('  if (b->k5 && strcmp(b->k5, key) == 0) { b->v5 = value; return builder; }');
    lines.push('  if (b->k6 && strcmp(b->k6, key) == 0) { b->v6 = value; return builder; }');
    lines.push('  if (b->k7 && strcmp(b->k7, key) == 0) { b->v7 = value; return builder; }');
    lines.push('  if (b->k8 && strcmp(b->k8, key) == 0) { b->v8 = value; return builder; }');
    lines.push('  if (b->a < 8) {');
    lines.push('    b->a += 1;');
    lines.push('    if (b->a == 1) { b->k1 = key; b->v1 = value; }');
    lines.push('    else if (b->a == 2) { b->k2 = key; b->v2 = value; }');
    lines.push('    else if (b->a == 3) { b->k3 = key; b->v3 = value; }');
    lines.push('    else if (b->a == 4) { b->k4 = key; b->v4 = value; }');
    lines.push('    else if (b->a == 5) { b->k5 = key; b->v5 = value; }');
    lines.push('    else if (b->a == 6) { b->k6 = key; b->v6 = value; }');
    lines.push('    else if (b->a == 7) { b->k7 = key; b->v7 = value; }');
    lines.push('    else if (b->a == 8) { b->k8 = key; b->v8 = value; }');
    lines.push('  } else {');
    lines.push('    __maia_obj_set_overflow(b, key, value);');
    lines.push('  }');
    lines.push('  return builder;');
    lines.push('}');
    lines.push('void* __maia_obj_builder_spread(void* builder, void* source) {');
    lines.push('  __maia_runtime_value* value = (__maia_runtime_value*)source;');
    lines.push('  if (!value || value->tag != 1) { return builder; }');
    lines.push('  if (value->k1) { __maia_obj_builder_set_key(builder, value->k1, value->v1); }');
    lines.push('  if (value->k2) { __maia_obj_builder_set_key(builder, value->k2, value->v2); }');
    lines.push('  if (value->k3) { __maia_obj_builder_set_key(builder, value->k3, value->v3); }');
    lines.push('  if (value->k4) { __maia_obj_builder_set_key(builder, value->k4, value->v4); }');
    lines.push('  if (value->k5) { __maia_obj_builder_set_key(builder, value->k5, value->v5); }');
    lines.push('  if (value->k6) { __maia_obj_builder_set_key(builder, value->k6, value->v6); }');
    lines.push('  if (value->k7) { __maia_obj_builder_set_key(builder, value->k7, value->v7); }');
    lines.push('  if (value->k8) { __maia_obj_builder_set_key(builder, value->k8, value->v8); }');
    lines.push('  for (int i = 0; i < value->b; i++) { __maia_obj_builder_set_key(builder, (char*)value->items[i * 2], value->items[i * 2 + 1]); }');
    lines.push('  return builder;');
    lines.push('}');
    lines.push('void* __maia_obj_builder_end(void* builder) {');
    lines.push('  __maia_runtime_value* b = (__maia_runtime_value*)builder;');
    lines.push('  if (!b) { return __maia_obj_literal0(); }');
    lines.push('  __maia_runtime_value* obj = (__maia_runtime_value*)__maia_runtime_alloc_value(1, b->a, 0, 0);');
    lines.push('  obj->k1 = b->k1;');
    lines.push('  obj->k2 = b->k2;');
    lines.push('  obj->k3 = b->k3;');
    lines.push('  obj->k4 = b->k4;');
    lines.push('  obj->k5 = b->k5;');
    lines.push('  obj->k6 = b->k6;');
    lines.push('  obj->k7 = b->k7;');
    lines.push('  obj->k8 = b->k8;');
    lines.push('  obj->v1 = b->v1;');
    lines.push('  obj->v2 = b->v2;');
    lines.push('  obj->v3 = b->v3;');
    lines.push('  obj->v4 = b->v4;');
    lines.push('  obj->v5 = b->v5;');
    lines.push('  obj->v6 = b->v6;');
    lines.push('  obj->v7 = b->v7;');
    lines.push('  obj->v8 = b->v8;');
    lines.push('  obj->b = b->b;');
    lines.push('  obj->items = b->items;');
    lines.push('  obj->capacity = b->capacity;');
    lines.push('  b->items = 0;');
    lines.push('  delete b;');
    lines.push('  return (void*)obj;');
    lines.push('}');
  }

  return lines.join('\n');
}

function collectArrayLiteralArities(tree) {
  const simpleArities = new Set();
  let requiresBuilderHooks = false;

  _deps().walk(tree, (node) => {
    if (!node || node.kind !== 'nonterminal' || node.name !== 'arrayLiteral') {
      return;
    }

    const arrayInfo = _deps().extractArrayLiteralElements(node);
    if (arrayInfo.hasSpread || arrayInfo.hasElision || arrayInfo.values.length > 4) {
      requiresBuilderHooks = true;
      return;
    }
    simpleArities.add(arrayInfo.values.length);
  });

  return {
    simpleArities,
    requiresBuilderHooks
  };
}

function emitArrayLiteralRuntimeDeclsCpp(tree) {
  const stats = collectArrayLiteralArities(tree);
  if (stats.simpleArities.size === 0 && !stats.requiresBuilderHooks) {
    return '';
  }

  const maxArity = stats.simpleArities.size > 0
    ? Math.min(4, maxSetValue(stats.simpleArities))
    : -1;
  const decls = [];

  if (maxArity >= 0) {
    for (let arity = 0; arity <= maxArity; arity += 1) {
      if (arity === 0) {
        decls.push('extern void* __maia_arr_literal0(void);');
        continue;
      }

      const params = [];
      for (let i = 1; i <= arity; i += 1) {
        params.push(`long v${i}`);
      }
      decls.push(`extern void* __maia_arr_literal${arity}(${params.join(', ')});`);
    }
  }

  if (stats.requiresBuilderHooks) {
    decls.push('extern void* __maia_arr_builder_begin(void);');
    decls.push('extern void* __maia_arr_builder_push_value(void* builder, long value);');
    decls.push('extern void* __maia_arr_builder_push_hole(void* builder);');
    decls.push('extern void* __maia_arr_builder_spread(void* builder, void* source_array);');
    decls.push('extern void* __maia_arr_builder_end(void* builder);');
  }

  if (stats.simpleArities.size > 0 || stats.requiresBuilderHooks) {
    decls.push('extern long __maia_runtime_value_get_index(void* value, int index);');
    decls.push('extern int __maia_runtime_value_set_index(void* value, int index, long element_value);');
  }

  return decls.join('\n');
}

function emitArrayLiteralRuntimeFallbackCpp(tree) {
  const stats = collectArrayLiteralArities(tree);
  if (stats.simpleArities.size === 0 && !stats.requiresBuilderHooks) {
    return '';
  }

  const maxArity = stats.simpleArities.size > 0
    ? Math.min(4, maxSetValue(stats.simpleArities))
    : -1;
  const lines = [];

  lines.push('void* __maia_arr_literal0(void) {');
  lines.push('  return __maia_runtime_alloc_value(2, 0, 0, 0);');
  lines.push('}');

  if (maxArity >= 1) {
    for (let arity = 1; arity <= maxArity; arity += 1) {
      const params = [];
      for (let i = 1; i <= arity; i += 1) {
        params.push(`long v${i}`);
      }
      lines.push(`void* __maia_arr_literal${arity}(${params.join(', ')}) {`);
      lines.push(`  __maia_runtime_value* arr = (__maia_runtime_value*)__maia_runtime_alloc_value(2, ${arity}, 0, 0);`);
      for (let i = 1; i <= arity; i += 1) {
        lines.push(`  __maia_runtime_value_set_index((void*)arr, ${(i - 1) | 0}, (long)(v${i}));`);
      }
      lines.push('  return (void*)arr;');
      lines.push('}');
    }
  }

  if (stats.requiresBuilderHooks) {
    lines.push('void* __maia_arr_builder_begin(void) {');
    lines.push('  return __maia_runtime_alloc_value(4, 0, 0, 0);');
    lines.push('}');
    lines.push('void* __maia_arr_builder_push_value(void* builder, long value) {');
    lines.push('  __maia_runtime_value* b = (__maia_runtime_value*)builder;');
    lines.push('  if (!b) { return builder; }');
    lines.push('  __maia_runtime_value_set_index(builder, b->a, (long)(value));');
    lines.push('  return builder;');
    lines.push('}');
    lines.push('void* __maia_arr_builder_push_hole(void* builder) {');
    lines.push('  __maia_runtime_value* b = (__maia_runtime_value*)builder;');
    lines.push('  if (!b) { return builder; }');
    lines.push('  __maia_runtime_value_set_index(builder, b->a, 0);');
    lines.push('  b->b += 1;');
    lines.push('  return builder;');
    lines.push('}');
    lines.push('void* __maia_arr_builder_spread(void* builder, void* source_array) {');
    lines.push('  __maia_runtime_value* b = (__maia_runtime_value*)builder;');
    lines.push('  __maia_runtime_value* src = (__maia_runtime_value*)source_array;');
    lines.push('  if (!b) { return builder; }');
    lines.push('  b->c += 1;');
    lines.push('  if (src && src->tag == 2) {');
    lines.push('    for (int i = 0; i < src->a; i++) {');
    lines.push('      __maia_runtime_value_set_index(builder, b->a, __maia_runtime_value_get_index(source_array, i));');
    lines.push('    }');
    lines.push('  }');
    lines.push('  return builder;');
    lines.push('}');
    lines.push('void* __maia_arr_builder_end(void* builder) {');
    lines.push('  __maia_runtime_value* b = (__maia_runtime_value*)builder;');
    lines.push('  __maia_runtime_value* arr = 0;');
    lines.push('  if (!b) { return __maia_arr_literal0(); }');
    lines.push('  arr = (__maia_runtime_value*)__maia_runtime_alloc_value(2, b->a, b->b, b->c);');
    lines.push('  for (int i = 0; i < b->a; i++) {');
    lines.push('    __maia_runtime_value_set_index((void*)arr, i, __maia_runtime_value_get_index(builder, i));');
    lines.push('  }');
    lines.push('  if (b->items) { __free((void*)b->items); }');
    lines.push('  delete b;');
    lines.push('  return (void*)arr;');
    lines.push('}');
  }

  return lines.join('\n');
}

function collectLambdaSignatures(tree) {
  const syncSignatures = new Map();
  const asyncSignatures = new Map();
  const topLevelBindingNames = _deps().collectTopLevelBindingNames(tree);
  const localFunctionNames = _deps().collectTopLevelFunctionNames(tree);
  const lambdaCompileContext = {
    tree,
    topLevelBindingNames,
    localFunctionNames
  };

  _deps().walk(tree, (node) => {
    if (!node || node.kind !== 'nonterminal') {
      return;
    }

    if (node.name === 'arrowFunction') {
      const arity = _deps().extractLambdaParameterNames(node).length;
      const captureCount = _deps().collectLambdaCaptureNames(node, lambdaCompileContext).length;
      syncSignatures.set(`${arity}:${captureCount}`, { arity, captureCount });
      return;
    }

    if (node.name === 'asyncArrowFunction') {
      const arity = _deps().extractLambdaParameterNames(node).length;
      const captureCount = _deps().collectLambdaCaptureNames(node, lambdaCompileContext).length;
      asyncSignatures.set(`${arity}:${captureCount}`, { arity, captureCount });
    }
  });

  return { syncSignatures, asyncSignatures };
}

function emitLambdaRuntimeDeclsCpp(tree) {
  const { syncSignatures, asyncSignatures } = collectLambdaSignatures(tree);
  if (syncSignatures.size === 0 && asyncSignatures.size === 0) {
    return '';
  }

  const decls = [];
  for (const signature of Array.from(syncSignatures.values()).sort((a, b) => {
    if (a.arity !== b.arity) {
      return a.arity - b.arity;
    }
    return a.captureCount - b.captureCount;
  })) {
    const hookName = _deps().getLambdaRuntimeHookName(signature.arity, signature.captureCount, false);
    if (signature.captureCount === 0) {
      decls.push(`extern void* ${hookName}(void);`);
      continue;
    }

    const params = [];
    for (let i = 1; i <= signature.captureCount; i += 1) {
      params.push(`int c${i}`);
    }
    decls.push(`extern void* ${hookName}(${params.join(', ')});`);
  }
  for (const signature of Array.from(asyncSignatures.values()).sort((a, b) => {
    if (a.arity !== b.arity) {
      return a.arity - b.arity;
    }
    return a.captureCount - b.captureCount;
  })) {
    const hookName = _deps().getLambdaRuntimeHookName(signature.arity, signature.captureCount, true);
    if (signature.captureCount === 0) {
      decls.push(`extern void* ${hookName}(void);`);
      continue;
    }

    const params = [];
    for (let i = 1; i <= signature.captureCount; i += 1) {
      params.push(`int c${i}`);
    }
    decls.push(`extern void* ${hookName}(${params.join(', ')});`);
  }

  return decls.join('\n');
}

function emitLambdaRuntimeFallbackCpp(tree) {
  const { syncSignatures, asyncSignatures } = collectLambdaSignatures(tree);
  if (syncSignatures.size === 0 && asyncSignatures.size === 0) {
    return '';
  }

  const lines = [];

  for (const signature of Array.from(syncSignatures.values()).sort((a, b) => {
    if (a.arity !== b.arity) {
      return a.arity - b.arity;
    }
    return a.captureCount - b.captureCount;
  })) {
    const hookName = _deps().getLambdaRuntimeHookName(signature.arity, signature.captureCount, false);
    let functionId = 0;
    functionId = _deps().getLambdaRuntimeFunctionId(signature.arity, signature.captureCount, false);
    const params = [];
    for (let i = 1; i <= signature.captureCount; i += 1) {
      params.push(`int c${i}`);
    }
    lines.push(`void* ${hookName}(${params.length > 0 ? params.join(', ') : 'void'}) {`);
    if (signature.captureCount > 0) {
      if (signature.captureCount > 4) {
        lines.push(`  int extra_captures[${signature.captureCount - 4}];`);
        for (let i = 5; i <= signature.captureCount; i += 1) {
          const extraIdx = Number(i - 5);
          lines.push(`  extra_captures[${extraIdx}] = c${i};`);
        }
        lines.push(`  return __maia_runtime_alloc_lambda_value(${functionId}, ${signature.arity}, 0, ${signature.captureCount}, ${signature.captureCount >= 1 ? 'c1' : '0'}, ${signature.captureCount >= 2 ? 'c2' : '0'}, ${signature.captureCount >= 3 ? 'c3' : '0'}, ${signature.captureCount >= 4 ? 'c4' : '0'}, ${signature.captureCount - 4}, extra_captures);`);
        lines.push('}');
        continue;
      }
      lines.push(`  return __maia_runtime_alloc_lambda_value(${functionId}, ${signature.arity}, 0, ${signature.captureCount}, ${signature.captureCount >= 1 ? 'c1' : '0'}, ${signature.captureCount >= 2 ? 'c2' : '0'}, ${signature.captureCount >= 3 ? 'c3' : '0'}, ${signature.captureCount >= 4 ? 'c4' : '0'}, 0, 0);`);
      lines.push('}');
      continue;
    }
    let arityVal = 0;
    arityVal = signature.arity;
    let capCount = 0;
    capCount = signature.captureCount;
    for (let i = 1; i <= capCount; i += 1) {
      lines.push(`  (void)c${i};`);
    }
    lines.push(`  return __maia_runtime_alloc_value(3, ${arityVal}, 0, ${capCount});`);
    lines.push('}');
  }

  for (const signature of Array.from(asyncSignatures.values()).sort((a, b) => {
    if (a.arity !== b.arity) {
      return a.arity - b.arity;
    }
    return a.captureCount - b.captureCount;
  })) {
    const hookName = _deps().getLambdaRuntimeHookName(signature.arity, signature.captureCount, true);
    let functionId = 0;
    functionId = _deps().getLambdaRuntimeFunctionId(signature.arity, signature.captureCount, true);
    const params = [];
    for (let i = 1; i <= signature.captureCount; i += 1) {
      params.push(`int c${i}`);
    }
    lines.push(`void* ${hookName}(${params.length > 0 ? params.join(', ') : 'void'}) {`);
    if (signature.captureCount > 0) {
      if (signature.captureCount > 4) {
        lines.push(`  int extra_captures[${signature.captureCount - 4}];`);
        for (let i = 5; i <= signature.captureCount; i += 1) {
          const extraIdx = Number(i - 5);
          lines.push(`  extra_captures[${extraIdx}] = c${i};`);
        }
        lines.push(`  return __maia_runtime_alloc_lambda_value(${functionId}, ${signature.arity}, 1, ${signature.captureCount}, ${signature.captureCount >= 1 ? 'c1' : '0'}, ${signature.captureCount >= 2 ? 'c2' : '0'}, ${signature.captureCount >= 3 ? 'c3' : '0'}, ${signature.captureCount >= 4 ? 'c4' : '0'}, ${signature.captureCount - 4}, extra_captures);`);
        lines.push('}');
        continue;
      }
      lines.push(`  return __maia_runtime_alloc_lambda_value(${functionId}, ${signature.arity}, 1, ${signature.captureCount}, ${signature.captureCount >= 1 ? 'c1' : '0'}, ${signature.captureCount >= 2 ? 'c2' : '0'}, ${signature.captureCount >= 3 ? 'c3' : '0'}, ${signature.captureCount >= 4 ? 'c4' : '0'}, 0, 0);`);
      lines.push('}');
      continue;
    }
    let arityVal2 = 0;
    arityVal2 = signature.arity;
    let capCount2 = 0;
    capCount2 = signature.captureCount;
    for (let i = 1; i <= capCount2; i += 1) {
      lines.push(`  (void)c${i};`);
    }
    lines.push(`  return __maia_runtime_alloc_value(3, ${arityVal2}, 1, ${capCount2});`);
    lines.push('}');
  }

  return lines.join('\n');
}



function createRuntimeEmitters(deps) {
  _reDeps = deps;
  return {
    collectObjectLiteralArities,
    emitObjectLiteralRuntimeDeclsCpp,
    emitSharedRuntimeFallbackHelpersCpp,
    emitObjectLiteralRuntimeFallbackCpp,
    collectArrayLiteralArities,
    emitArrayLiteralRuntimeDeclsCpp,
    emitArrayLiteralRuntimeFallbackCpp,
    collectLambdaSignatures,
    emitLambdaRuntimeDeclsCpp,
    emitLambdaRuntimeFallbackCpp
  };
}

module.exports = { createRuntimeEmitters };
