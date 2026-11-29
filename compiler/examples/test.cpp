extern void __fn(double, double);
extern int __c__getValue(void);
extern int __box__setAt(int, int);
extern int __box__at(int);
extern int __b__value(void);
extern int __a__getValue(void);
extern int __p__getValue(void);
extern void __console__log(const char*);
extern void __new__C(void);
extern void __new__Box(void);
extern void __new__DDerived(void);
extern void __new__P(void);

extern "C" int strcmp(const char* a, const char* b);
extern "C" void free(void* ptr);
struct __maia_runtime_value {
  int tag;
  int a;
  int b;
  int c;
  char* k1;
  char* k2;
  char* k3;
  char* k4;
  char* k5;
  char* k6;
  char* k7;
  char* k8;
  long v1;
  long v2;
  long v3;
  long v4;
  long v5;
  long v6;
  long v7;
  long v8;
  long* items;
  int capacity;
  int fn_id;
  void* closure_env;
};
static void* __maia_runtime_alloc_value(int tag, int a, int b, int c) {
  __maia_runtime_value* v = new __maia_runtime_value();
  v->tag = tag;
  v->a = a;
  v->b = b;
  v->c = c;
  v->k1 = 0;
  v->k2 = 0;
  v->k3 = 0;
  v->k4 = 0;
  v->k5 = 0;
  v->k6 = 0;
  v->k7 = 0;
  v->k8 = 0;
  v->v1 = 0;
  v->v2 = 0;
  v->v3 = 0;
  v->v4 = 0;
  v->v5 = 0;
  v->v6 = 0;
  v->v7 = 0;
  v->v8 = 0;
  v->items = 0;
  v->capacity = 0;
  v->fn_id = 0;
  v->closure_env = 0;
  if ((tag == 2 || tag == 4) && a > 0) {
    v->items = new long[a];
    v->capacity = a;
    for (int i = 0; i < a; i++) { v->items[i] = 0; }
  }
  return (void*)v;
}
static int __maia_runtime_ensure_array_capacity(__maia_runtime_value* v, int needed) {
  int next_capacity = 0;
  long* next_items = 0;
  if (!v || needed <= 0) { return 0; }
  if (v->capacity >= needed) { return 0; }
  next_capacity = v->capacity > 0 ? v->capacity : 4;
  while (next_capacity < needed) { next_capacity *= 2; }
  next_items = new long[next_capacity];
  for (int i = 0; i < next_capacity; i++) { next_items[i] = 0; }
  if (v->items && v->capacity > 0) {
    for (int i = 0; i < v->capacity; i++) { next_items[i] = v->items[i]; }
    __free((void*)v->items);
  }
  v->items = next_items;
  v->capacity = next_capacity;
  return 0;
}
static int __maia_runtime_value_length(void* value) {
  if (!value || ((unsigned long)value) < 1024) { return 0; }
  __maia_runtime_value* v = (__maia_runtime_value*)value;
  if (v->tag == 1 || v->tag == 2) { return v->a; }
  if ((v->tag >= 3 && v->tag <= 8) || v->tag == 0x01000001 || v->tag == 0x01000002) { return 0; }
  const char* s = (const char*)value;
  int n = 0;
  while (s[n]) { n++; }
  return n;
}
static long __maia_runtime_value_get_index(void* value, int index) {
  if (!value || ((unsigned long)value) < 1024 || index < 0) { return 0; }
  __maia_runtime_value* v = (__maia_runtime_value*)value;
  int tag = v->tag;
  if (tag == 2 || tag == 4) {
    if (index >= v->a || !v->items) { return 0; }
    return v->items[index];
  }
  if ((tag >= 1 && tag <= 8) || (tag >= 1000 && tag <= 2000) || tag == 0x01000001 || tag == 0x01000002) { return 0; }
  const char* s = (const char*)value;
  int slen = 0;
  while (s[slen] && slen <= index) { slen += 1; }
  if (index >= slen) { return 0; }
  char* ch = new char[2];
  ch[0] = s[index];
  ch[1] = 0;
  return (long)ch;
}
static int __maia_runtime_value_set_index(void* value, int index, long element_value) {
  __maia_runtime_value* v = (__maia_runtime_value*)value;
  if (!v || (v->tag != 2 && v->tag != 4) || index < 0) { return 0; }
  __maia_runtime_ensure_array_capacity(v, index + 1);
  if (!v->items) { return 0; }
  v->items[index] = element_value;
  if (index >= v->a) { v->a = index + 1; }
  return 0;
}
static int __maia_array_push(void* arr_ptr, long value) {
  __maia_runtime_value* b = (__maia_runtime_value*)arr_ptr;
  if (!b || (b->tag != 2 && b->tag != 4)) { return 0; }
  __maia_runtime_value_set_index(arr_ptr, b->a, value);
  return b->a;
}
static long __maia_array_pop(void* arr_ptr) {
  __maia_runtime_value* b = (__maia_runtime_value*)arr_ptr;
  if (!b || (b->tag != 2 && b->tag != 4) || b->a <= 0) { return 0; }
  b->a -= 1;
  return b->items ? b->items[b->a] : 0;
}
static int __maia_array_push_spread(void* arr_ptr, void* src_ptr) {
  __maia_runtime_value* b = (__maia_runtime_value*)arr_ptr;
  if (!b || (b->tag != 2 && b->tag != 4)) { return 0; }
  if (!src_ptr || ((unsigned long)src_ptr) < 1024) { return b->a; }
  int slen = __maia_runtime_value_length(src_ptr);
  int si = 0;
  for (si = 0; si < slen; si++) {
    __maia_array_push(arr_ptr, (long)__maia_runtime_value_get_index(src_ptr, si));
  }
  return b->a;
}
static int __maia_array_isArray(const void* v) {
  if (!v || ((unsigned long)v) < 1024) { return 0; }
  int tag = *((const int*)v);
  return (tag == 2 || tag == 4) ? 1 : 0;
}
static void* __maia_dyn_slice(void* target, int start, int end, int has_end) {
  if (!target || ((unsigned long)target) < 1024) { return __maia_runtime_alloc_value(2, 0, 0, 0); }
  int tag = *((const int*)target);
  if (tag == 2 || tag == 4) {
    __maia_runtime_value* arr = (__maia_runtime_value*)target;
    int len = arr->a;
    int s = start < 0 ? len + start : start;
    if (s < 0) s = 0; if (s > len) s = len;
    int e = has_end ? (end < 0 ? len + end : end) : len;
    if (e < 0) e = 0; if (e > len) e = len;
    int n = e > s ? e - s : 0;
    void* out = __maia_runtime_alloc_value(2, n, 0, 0);
    int i = 0;
    for (i = 0; i < n; i++) { __maia_runtime_value_set_index(out, i, arr->items[s + i]); }
    return out;
  }
  const char* str = (const char*)target;
  int len = 0; while (str[len]) len++;
  int s = start < 0 ? len + start : start;
  if (s < 0) s = 0; if (s > len) s = len;
  int e = has_end ? (end < 0 ? len + end : end) : len;
  if (e < 0) e = 0; if (e > len) e = len;
  int n = e > s ? e - s : 0;
  char* out = (char*)__malloc((unsigned long)(n + 1));
  int i = 0; for (i = 0; i < n; i++) out[i] = str[s + i];
  out[n] = 0;
  return (void*)out;
}
static int __maia_str_charCodeAt(const char* s, int idx) {
  if (!s || idx < 0) { return 0; }
  int i = 0;
  while (s[i]) {
    if (i == idx) { return (int)((unsigned char)s[i]); }
    i++;
  }
  return 0;
}
static int __maia_str_startsWith(const char* s, const char* prefix) {
  if (!s || !prefix) { return 0; }
  int i = 0;
  while (prefix[i]) {
    if (s[i] != prefix[i]) { return 0; }
    i++;
  }
  return 1;
}
static int __maia_str_startsWith_at(const char* s, const char* prefix, int pos) {
  if (!s || !prefix) { return 0; }
  int slen = 0;
  while (s[slen]) { slen++; }
  if (pos < 0) { pos = 0; }
  if (pos > slen) { pos = slen; }
  int i = 0;
  while (prefix[i]) {
    if (pos + i >= slen || s[pos + i] != prefix[i]) { return 0; }
    i++;
  }
  return 1;
}
static int __maia_str_endsWith(const char* s, const char* suffix) {
  if (!s || !suffix) { return 0; }
  int slen = 0;
  while (s[slen]) { slen++; }
  int plen = 0;
  while (suffix[plen]) { plen++; }
  if (plen > slen) { return 0; }
  int i = 0;
  for (i = 0; i < plen; i++) {
    if (s[slen - plen + i] != suffix[i]) { return 0; }
  }
  return 1;
}
static int __maia_str_endsWith_at(const char* s, const char* suffix, int end_pos) {
  if (!s || !suffix) { return 0; }
  int slen = 0;
  while (s[slen]) { slen++; }
  if (end_pos < 0) { end_pos = 0; }
  if (end_pos > slen) { end_pos = slen; }
  int plen = 0;
  while (suffix[plen]) { plen++; }
  if (plen > end_pos) { return 0; }
  int i = 0;
  for (i = 0; i < plen; i++) {
    if (s[end_pos - plen + i] != suffix[i]) { return 0; }
  }
  return 1;
}
static int __maia_str_indexOf(const char* s, const char* sub, int pos) {
  if (!s || !sub) { return -1; }
  int slen = 0;
  while (s[slen]) { slen++; }
  int plen = 0;
  while (sub[plen]) { plen++; }
  if (pos < 0) { pos = 0; }
  if (pos > slen) { return plen == 0 ? slen : -1; }
  if (plen == 0) { return pos; }
  int i = 0;
  for (i = pos; i + plen <= slen; i++) {
    int j = 0;
    while (j < plen && s[i + j] == sub[j]) { j++; }
    if (j == plen) { return i; }
  }
  return -1;
}
static int __maia_str_lastIndexOf(const char* s, const char* sub, int pos, int has_pos) {
  if (!s || !sub) { return -1; }
  int slen = 0;
  while (s[slen]) { slen++; }
  int plen = 0;
  while (sub[plen]) { plen++; }
  int max_i = slen - plen;
  if (max_i < 0) { return -1; }
  int start = has_pos ? pos : max_i;
  if (start > max_i) { start = max_i; }
  if (start < 0) { start = 0; }
  if (plen == 0) { return has_pos ? (pos < 0 ? 0 : (pos > slen ? slen : pos)) : slen; }
  int i = 0;
  for (i = start; i >= 0; i--) {
    int j = 0;
    while (j < plen && s[i + j] == sub[j]) { j++; }
    if (j == plen) { return i; }
  }
  return -1;
}
static int __maia_dyn_includes(void* target, long item) {
  if (!target || ((unsigned long)target) < 1024) { return 0; }
  int tag = *((const int*)target);
  if (tag == 2 || tag == 4) {
    __maia_runtime_value* arr = (__maia_runtime_value*)target;
    int i = 0;
    for (i = 0; i < arr->a; i++) {
      long el = arr->items[i];
      if (el == item) { return 1; }
      if (el && item && ((unsigned long)el) >= 1024 && ((unsigned long)item) >= 1024) {
        int t1 = *((const int*)el);
        int t2 = *((const int*)item);
        if ((t1 < 1 || t1 > 16) && (t2 < 1 || t2 > 16) && strcmp((const char*)el, (const char*)item) == 0) { return 1; }
      }
    }
    return 0;
  }
  const char* s = (const char*)target;
  const char* sub = (const char*)item;
  if (!sub) { return 0; }
  if (!sub[0]) { return 1; }
  int i = 0;
  for (i = 0; s[i]; i++) {
    int j = 0;
    while (sub[j] && s[i + j] == sub[j]) { j++; }
    if (!sub[j]) { return 1; }
  }
  return 0;
}
static void* __maia_array_concat(void* a, void* b) {
  __maia_runtime_value* va = (__maia_runtime_value*)a;
  __maia_runtime_value* vb = (__maia_runtime_value*)b;
  int la = (va && (va->tag == 2 || va->tag == 4)) ? va->a : 0;
  int lb = (vb && (vb->tag == 2 || vb->tag == 4)) ? vb->a : (b ? 1 : 0);
  void* out = __maia_runtime_alloc_value(2, la + lb, 0, 0);
  int i = 0;
  for (i = 0; i < la; i++) { __maia_runtime_value_set_index(out, i, va->items[i]); }
  if (vb && (vb->tag == 2 || vb->tag == 4)) {
    for (i = 0; i < lb; i++) { __maia_runtime_value_set_index(out, la + i, vb->items[i]); }
  } else if (b) {
    __maia_runtime_value_set_index(out, la, (long)b);
  }
  return out;
}
static void* __maia_array_splice(void* arr_ptr, int start, int has_count, int del_count) {
  __maia_runtime_value* arr = (__maia_runtime_value*)arr_ptr;
  if (!arr || (arr->tag != 2 && arr->tag != 4)) { return __maia_runtime_alloc_value(2, 0, 0, 0); }
  int len = arr->a;
  if (start < 0) { start = len + start; if (start < 0) { start = 0; } }
  if (start > len) { start = len; }
  int count = has_count ? del_count : (len - start);
  if (count < 0) { count = 0; }
  if (start + count > len) { count = len - start; }
  void* removed = __maia_runtime_alloc_value(2, count, 0, 0);
  int i = 0;
  for (i = 0; i < count; i++) { __maia_runtime_value_set_index(removed, i, arr->items[start + i]); }
  for (i = start + count; i < len; i++) { arr->items[i - count] = arr->items[i]; }
  arr->a = len - count;
  return removed;
}
static const char* __maia_typeof(const void* v) {
  if (!v) { return "undefined"; }
  if (((unsigned long)v) < 1024) { return "number"; }
  int tag = *((const int*)v);
  if (tag == 5 || (tag >= 1000 && tag <= 2000)) { return "function"; }
  if ((tag >= 1 && tag <= 8) || tag == 0x01000001 || tag == 0x01000002) { return "object"; }
  return "string";
}
static int __maia_js_strict_eq(long a, long b) {
  if (a == b) { return 1; }
  if (((unsigned long)a) >= 1024 && ((unsigned long)b) >= 1024) {
    int ta = *((const int*)(unsigned long)a);
    int tb = *((const int*)(unsigned long)b);
    int a_is_obj = (ta >= 1 && ta <= 8) || ta == 0x01000001 || ta == 0x01000002 || (ta >= 1000 && ta <= 2000);
    int b_is_obj = (tb >= 1 && tb <= 8) || tb == 0x01000001 || tb == 0x01000002 || (tb >= 1000 && tb <= 2000);
    if (!a_is_obj && !b_is_obj) {
      return strcmp((const char*)(unsigned long)a, (const char*)(unsigned long)b) == 0 ? 1 : 0;
    }
  }
  return 0;
}
static void* __maia_runtime_arguments_slice(int argc, int start) {
  int length = argc - start;
  if (length < 0) { length = 0; }
  return __maia_runtime_alloc_value(2, length, 0, 0);
}
static void __maia_obj_set_overflow(__maia_runtime_value* v, const char* key, long property_value) {
  int i = 0;
  for (i = 0; i < v->b; i++) {
    const char* ek = (const char*)v->items[i * 2];
    if (ek && strcmp(ek, key) == 0) { v->items[i * 2 + 1] = property_value; return; }
  }
  int needed = (v->b + 1) * 2;
  if (needed > v->capacity) {
    int next_cap = v->capacity > 0 ? v->capacity * 2 : 16;
    while (next_cap < needed) { next_cap *= 2; }
    long* next_items = (long*)__malloc((unsigned long)(sizeof(long) * next_cap));
    for (i = 0; i < v->b * 2; i++) { next_items[i] = v->items[i]; }
    v->items = next_items;
    v->capacity = next_cap;
  }
  v->items[v->b * 2] = (long)key;
  v->items[v->b * 2 + 1] = property_value;
  v->b += 1;
  v->a += 1;
}
static long __maia_runtime_value_get_property(void* value, void* key) {
  __maia_runtime_value* v = (__maia_runtime_value*)value;
  const char* property_key = (const char*)key;
  if (v && property_key && (v->tag == 0x01000001 || v->tag == 0x01000002) && strcmp(property_key, "size") == 0) { return (long)v->a; }
  if (!v || !property_key || v->tag != 1) { return 0; }
  if (v->k1 && strcmp(v->k1, property_key) == 0) { return v->v1; }
  if (v->k2 && strcmp(v->k2, property_key) == 0) { return v->v2; }
  if (v->k3 && strcmp(v->k3, property_key) == 0) { return v->v3; }
  if (v->k4 && strcmp(v->k4, property_key) == 0) { return v->v4; }
  if (v->k5 && strcmp(v->k5, property_key) == 0) { return v->v5; }
  if (v->k6 && strcmp(v->k6, property_key) == 0) { return v->v6; }
  if (v->k7 && strcmp(v->k7, property_key) == 0) { return v->v7; }
  if (v->k8 && strcmp(v->k8, property_key) == 0) { return v->v8; }
  for (int i = 0; i < v->b; i++) { const char* ek = (const char*)v->items[i * 2]; if (ek && strcmp(ek, property_key) == 0) { return v->items[i * 2 + 1]; } }
  return 0;
}
static int __maia_runtime_value_has_property(void* value, void* key) {
  __maia_runtime_value* v = (__maia_runtime_value*)value;
  const char* property_key = (const char*)key;
  if (!v || !property_key || v->tag != 1) { return 0; }
  if (v->k1 && strcmp(v->k1, property_key) == 0) { return 1; }
  if (v->k2 && strcmp(v->k2, property_key) == 0) { return 1; }
  if (v->k3 && strcmp(v->k3, property_key) == 0) { return 1; }
  if (v->k4 && strcmp(v->k4, property_key) == 0) { return 1; }
  if (v->k5 && strcmp(v->k5, property_key) == 0) { return 1; }
  if (v->k6 && strcmp(v->k6, property_key) == 0) { return 1; }
  if (v->k7 && strcmp(v->k7, property_key) == 0) { return 1; }
  if (v->k8 && strcmp(v->k8, property_key) == 0) { return 1; }
  for (int i = 0; i < v->b; i++) { const char* ek = (const char*)v->items[i * 2]; if (ek && strcmp(ek, property_key) == 0) { return 1; } }
  return 0;
}
static int __maia_runtime_value_set_property(void* value, const char* key, long property_value) {
  __maia_runtime_value* v = (__maia_runtime_value*)value;
  if (!v || !key) { return 0; }
  if (v->tag == 2 && strcmp(key, "length") == 0) {
    int new_len = (int)property_value;
    if (new_len < 0) { new_len = 0; }
    if (new_len <= v->a) { v->a = new_len; }
    return 0;
  }
  if (v->tag != 1) { return 0; }
  if (v->k1 && strcmp(v->k1, key) == 0) { v->v1 = property_value; return 0; }
  if (v->k2 && strcmp(v->k2, key) == 0) { v->v2 = property_value; return 0; }
  if (v->k3 && strcmp(v->k3, key) == 0) { v->v3 = property_value; return 0; }
  if (v->k4 && strcmp(v->k4, key) == 0) { v->v4 = property_value; return 0; }
  if (v->k5 && strcmp(v->k5, key) == 0) { v->v5 = property_value; return 0; }
  if (v->k6 && strcmp(v->k6, key) == 0) { v->v6 = property_value; return 0; }
  if (v->k7 && strcmp(v->k7, key) == 0) { v->v7 = property_value; return 0; }
  if (v->k8 && strcmp(v->k8, key) == 0) { v->v8 = property_value; return 0; }
  if (!v->k1) { v->k1 = (char*)key; v->v1 = property_value; v->a += 1; return 0; }
  if (!v->k2) { v->k2 = (char*)key; v->v2 = property_value; v->a += 1; return 0; }
  if (!v->k3) { v->k3 = (char*)key; v->v3 = property_value; v->a += 1; return 0; }
  if (!v->k4) { v->k4 = (char*)key; v->v4 = property_value; v->a += 1; return 0; }
  if (!v->k5) { v->k5 = (char*)key; v->v5 = property_value; v->a += 1; return 0; }
  if (!v->k6) { v->k6 = (char*)key; v->v6 = property_value; v->a += 1; return 0; }
  if (!v->k7) { v->k7 = (char*)key; v->v7 = property_value; v->a += 1; return 0; }
  if (!v->k8) { v->k8 = (char*)key; v->v8 = property_value; v->a += 1; return 0; }
  __maia_obj_set_overflow(v, key, property_value);
  return 0;
}
static int __Reflect(void* target, const char* key, long value) {
  return __maia_runtime_value_set_property(target, key, value);
}
static void* __Object__values(void* target) {
  __maia_runtime_value* src = (__maia_runtime_value*)target;
  if (!src || src->tag != 1) { return __maia_runtime_alloc_value(2, 0, 0, 0); }
  return __maia_runtime_alloc_value(2, src->a, 0, 0);
}
static void* __Object__entries(void* target) {
  __maia_runtime_value* src = (__maia_runtime_value*)target;
  if (!src || src->tag != 1) { return __maia_runtime_alloc_value(2, 0, 0, 0); }
  return __maia_runtime_alloc_value(2, src->a, 0, 0);
}
static void* __maia_runtime_make_descriptor_enumerable(void) {
  __maia_runtime_value* descriptor = (__maia_runtime_value*)__maia_runtime_alloc_value(1, 1, 0, 0);
  descriptor->k1 = (char*)"enumerable";
  descriptor->v1 = 1;
  return (void*)descriptor;
}
static void* __Object__getOwnPropertyDescriptors(void* target) {
  __maia_runtime_value* src = (__maia_runtime_value*)target;
  __maia_runtime_value* out = (__maia_runtime_value*)__maia_runtime_alloc_value(1, 0, 0, 0);
  if (!src || src->tag != 1) { return (void*)out; }
  if (src->k1) { out->k1 = src->k1; out->v1 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }
  if (src->k2) { out->k2 = src->k2; out->v2 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }
  if (src->k3) { out->k3 = src->k3; out->v3 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }
  if (src->k4) { out->k4 = src->k4; out->v4 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }
  if (src->k5) { out->k5 = src->k5; out->v5 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }
  if (src->k6) { out->k6 = src->k6; out->v6 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }
  if (src->k7) { out->k7 = src->k7; out->v7 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }
  if (src->k8) { out->k8 = src->k8; out->v8 = (long)__maia_runtime_make_descriptor_enumerable(); out->a += 1; }
  return (void*)out;
}
static void* __Reflect__ownKeys(void* target) {
  __maia_runtime_value* src = (__maia_runtime_value*)target;
  if (!src || src->tag != 1) { return __maia_runtime_alloc_value(2, 0, 0, 0); }
  return __maia_runtime_alloc_value(2, src->a, 0, 0);
}
static void* __Symbol(const char* description) {
  static long __maia_symbol_counter = 1;
  (void)description;
  return (void*)(__maia_symbol_counter++);
}

extern "C" int snprintf(char* buffer, unsigned long size, const char* format, ...);
static const char* __maia_console_to_cstr_string(const void* value) {
  const char* text = (const char*)value;
  const char* safe_text = text;
  if (!safe_text) { safe_text = ""; }
  return safe_text;
}
static const char* __maia_console_to_cstr_bool(int value) {
  const char* safe_text = "false";
  if (value) { safe_text = "true"; }
  return safe_text;
}
static const char* __maia_console_to_cstr_number(double value) {
  if (value >= 0.0 && value < 2147483647.0) {
    int iv = (int)value;
    if ((double)iv == value) {
      int len = 1;
      int t = iv;
      while (t >= 10) { t /= 10; len += 1; }
      char* buf = new char[len + 1];
      buf[len] = '\0';
      int pos = len - 1;
      if (iv == 0) { buf[0] = '0'; }
      else { while (iv > 0) { buf[pos] = (char)('0' + (iv % 10)); iv /= 10; pos -= 1; } }
      return buf;
    }
  }
  char* buffer = new char[256];
  buffer[0] = '\0';
  snprintf(buffer, 256, "%.17g", value);
  return buffer;
}
static const char* __maia_console_to_cstr_ptr(const void* value) {
  if (!value) { return "null"; }
  if (((unsigned long)value) < 1024) {
    return __maia_console_to_cstr_number((double)(long)value);
  }
  int tag = *((const int*)value);
  if ((tag >= 1 && tag <= 16) || tag == 0x01000001 || tag == 0x01000002) { return "[ptr]"; }
  return (const char*)value;
}
static const char* __maia_console_concat2(const void* left, const void* right) {
  const char* left_text = (const char*)left;
  const char* right_text = (const char*)right;
  const char* safe_left_text = left_text;
  const char* safe_right_text = right_text;
  if (!safe_left_text) { safe_left_text = ""; }
  if (!safe_right_text) { safe_right_text = ""; }
  int left_len = 0;
  while (safe_left_text[left_len]) { left_len += 1; }
  int right_len = 0;
  while (safe_right_text[right_len]) { right_len += 1; }
  char* buffer = new char[left_len + right_len + 1];
  int write_index = 0;
  int left_index = 0;
  while (left_index < left_len) {
    buffer[write_index] = safe_left_text[left_index];
    write_index += 1;
    left_index += 1;
  }
  int right_index = 0;
  while (right_index < right_len) {
    buffer[write_index] = safe_right_text[right_index];
    write_index += 1;
    right_index += 1;
  }
  buffer[write_index] = '\0';
  return buffer;
}

static void* __maia_closure_alloc(int fn_id, int arity, int is_async, void* env) {
  __maia_runtime_value* v = (__maia_runtime_value*)__maia_runtime_alloc_value(3, arity, is_async, 0);
  v->fn_id = fn_id;
  v->closure_env = env;
  return (void*)v;
}
static void* __maia_closure_alloc_from_hook(void* ignored, int fn_id, int arity, int is_async, void* env) {
  return __maia_closure_alloc(fn_id, arity, is_async, env);
}
static void* __maia_closure_bind(void* raw, int fn_id, void* env) {
  __maia_runtime_value* v = (__maia_runtime_value*)raw;
  if (v) {
    v->fn_id = fn_id;
    v->closure_env = env;
  }
  return raw;
}
static int __maia_closure_impl_1(void* __maia_env, int __p0, int __p1);
static int __maia_closure_impl_2(void* __maia_env, int __p0, int __p1);
static int __maia_closure_call_i32_0(void* __fn_ptr);
static void* __maia_closure_call_ptr_0(void* __fn_ptr);
static double __maia_closure_call_f64_0(void* __fn_ptr);
static int __maia_closure_call_i32_1(void* __fn_ptr, int __a0);
static void* __maia_closure_call_ptr_1(void* __fn_ptr, int __a0);
static double __maia_closure_call_f64_1(void* __fn_ptr, int __a0);
static int __maia_closure_call_i32_2(void* __fn_ptr, int __a0, int __a1);
static void* __maia_closure_call_ptr_2(void* __fn_ptr, int __a0, int __a1);
static double __maia_closure_call_f64_2(void* __fn_ptr, int __a0, int __a1);
static int __maia_closure_call_i32_3(void* __fn_ptr, int __a0, int __a1, int __a2);
static void* __maia_closure_call_ptr_3(void* __fn_ptr, int __a0, int __a1, int __a2);
static double __maia_closure_call_f64_3(void* __fn_ptr, int __a0, int __a1, int __a2);
static int __maia_closure_call_i32_4(void* __fn_ptr, int __a0, int __a1, int __a2, int __a3);
static void* __maia_closure_call_ptr_4(void* __fn_ptr, int __a0, int __a1, int __a2, int __a3);
static double __maia_closure_call_f64_4(void* __fn_ptr, int __a0, int __a1, int __a2, int __a3);
static int __maia_closure_call_i32_0(void* __fn_ptr) {
  __maia_runtime_value* __c = (__maia_runtime_value*)__fn_ptr;
  if (!__c) { return 0; }
  int __fid = __c->fn_id;
  if (__fid == 1) { return __maia_closure_impl_1(__c->closure_env, 0, 0); }
  if (__fid == 2) { return __maia_closure_impl_2(__c->closure_env, 0, 0); }
  return 0;
}
static void* __maia_closure_call_ptr_0(void* __fn_ptr) {
  __maia_runtime_value* __c = (__maia_runtime_value*)__fn_ptr;
  if (!__c) { return 0; }
  int __fid = __c->fn_id;
  if (__fid == 1) { return (void*)(__maia_closure_impl_1(__c->closure_env, 0, 0)); }
  if (__fid == 2) { return (void*)(__maia_closure_impl_2(__c->closure_env, 0, 0)); }
  return 0;
}
static double __maia_closure_call_f64_0(void* __fn_ptr) {
  __maia_runtime_value* __c = (__maia_runtime_value*)__fn_ptr;
  if (!__c) { return 0.0; }
  int __fid = __c->fn_id;
  if (__fid == 1) { return (double)(__maia_closure_impl_1(__c->closure_env, 0, 0)); }
  if (__fid == 2) { return (double)(__maia_closure_impl_2(__c->closure_env, 0, 0)); }
  return 0.0;
}
static int __maia_closure_call_i32_1(void* __fn_ptr, int __a0) {
  __maia_runtime_value* __c = (__maia_runtime_value*)__fn_ptr;
  if (!__c) { return 0; }
  int __fid = __c->fn_id;
  if (__fid == 1) { return __maia_closure_impl_1(__c->closure_env, __a0, 0); }
  if (__fid == 2) { return __maia_closure_impl_2(__c->closure_env, __a0, 0); }
  return 0;
}
static void* __maia_closure_call_ptr_1(void* __fn_ptr, int __a0) {
  __maia_runtime_value* __c = (__maia_runtime_value*)__fn_ptr;
  if (!__c) { return 0; }
  int __fid = __c->fn_id;
  if (__fid == 1) { return (void*)(__maia_closure_impl_1(__c->closure_env, __a0, 0)); }
  if (__fid == 2) { return (void*)(__maia_closure_impl_2(__c->closure_env, __a0, 0)); }
  return 0;
}
static double __maia_closure_call_f64_1(void* __fn_ptr, int __a0) {
  __maia_runtime_value* __c = (__maia_runtime_value*)__fn_ptr;
  if (!__c) { return 0.0; }
  int __fid = __c->fn_id;
  if (__fid == 1) { return (double)(__maia_closure_impl_1(__c->closure_env, __a0, 0)); }
  if (__fid == 2) { return (double)(__maia_closure_impl_2(__c->closure_env, __a0, 0)); }
  return 0.0;
}
static int __maia_closure_call_i32_2(void* __fn_ptr, int __a0, int __a1) {
  __maia_runtime_value* __c = (__maia_runtime_value*)__fn_ptr;
  if (!__c) { return 0; }
  int __fid = __c->fn_id;
  if (__fid == 1) { return __maia_closure_impl_1(__c->closure_env, __a0, __a1); }
  if (__fid == 2) { return __maia_closure_impl_2(__c->closure_env, __a0, __a1); }
  return 0;
}
static void* __maia_closure_call_ptr_2(void* __fn_ptr, int __a0, int __a1) {
  __maia_runtime_value* __c = (__maia_runtime_value*)__fn_ptr;
  if (!__c) { return 0; }
  int __fid = __c->fn_id;
  if (__fid == 1) { return (void*)(__maia_closure_impl_1(__c->closure_env, __a0, __a1)); }
  if (__fid == 2) { return (void*)(__maia_closure_impl_2(__c->closure_env, __a0, __a1)); }
  return 0;
}
static double __maia_closure_call_f64_2(void* __fn_ptr, int __a0, int __a1) {
  __maia_runtime_value* __c = (__maia_runtime_value*)__fn_ptr;
  if (!__c) { return 0.0; }
  int __fid = __c->fn_id;
  if (__fid == 1) { return (double)(__maia_closure_impl_1(__c->closure_env, __a0, __a1)); }
  if (__fid == 2) { return (double)(__maia_closure_impl_2(__c->closure_env, __a0, __a1)); }
  return 0.0;
}
static int __maia_closure_call_i32_3(void* __fn_ptr, int __a0, int __a1, int __a2) {
  __maia_runtime_value* __c = (__maia_runtime_value*)__fn_ptr;
  if (!__c) { return 0; }
  int __fid = __c->fn_id;
  if (__fid == 1) { return __maia_closure_impl_1(__c->closure_env, __a0, __a1); }
  if (__fid == 2) { return __maia_closure_impl_2(__c->closure_env, __a0, __a1); }
  return 0;
}
static void* __maia_closure_call_ptr_3(void* __fn_ptr, int __a0, int __a1, int __a2) {
  __maia_runtime_value* __c = (__maia_runtime_value*)__fn_ptr;
  if (!__c) { return 0; }
  int __fid = __c->fn_id;
  if (__fid == 1) { return (void*)(__maia_closure_impl_1(__c->closure_env, __a0, __a1)); }
  if (__fid == 2) { return (void*)(__maia_closure_impl_2(__c->closure_env, __a0, __a1)); }
  return 0;
}
static double __maia_closure_call_f64_3(void* __fn_ptr, int __a0, int __a1, int __a2) {
  __maia_runtime_value* __c = (__maia_runtime_value*)__fn_ptr;
  if (!__c) { return 0.0; }
  int __fid = __c->fn_id;
  if (__fid == 1) { return (double)(__maia_closure_impl_1(__c->closure_env, __a0, __a1)); }
  if (__fid == 2) { return (double)(__maia_closure_impl_2(__c->closure_env, __a0, __a1)); }
  return 0.0;
}
static int __maia_closure_call_i32_4(void* __fn_ptr, int __a0, int __a1, int __a2, int __a3) {
  __maia_runtime_value* __c = (__maia_runtime_value*)__fn_ptr;
  if (!__c) { return 0; }
  int __fid = __c->fn_id;
  if (__fid == 1) { return __maia_closure_impl_1(__c->closure_env, __a0, __a1); }
  if (__fid == 2) { return __maia_closure_impl_2(__c->closure_env, __a0, __a1); }
  return 0;
}
static void* __maia_closure_call_ptr_4(void* __fn_ptr, int __a0, int __a1, int __a2, int __a3) {
  __maia_runtime_value* __c = (__maia_runtime_value*)__fn_ptr;
  if (!__c) { return 0; }
  int __fid = __c->fn_id;
  if (__fid == 1) { return (void*)(__maia_closure_impl_1(__c->closure_env, __a0, __a1)); }
  if (__fid == 2) { return (void*)(__maia_closure_impl_2(__c->closure_env, __a0, __a1)); }
  return 0;
}
static double __maia_closure_call_f64_4(void* __fn_ptr, int __a0, int __a1, int __a2, int __a3) {
  __maia_runtime_value* __c = (__maia_runtime_value*)__fn_ptr;
  if (!__c) { return 0.0; }
  int __fid = __c->fn_id;
  if (__fid == 1) { return (double)(__maia_closure_impl_1(__c->closure_env, __a0, __a1)); }
  if (__fid == 2) { return (double)(__maia_closure_impl_2(__c->closure_env, __a0, __a1)); }
  return 0.0;
}
static int __maia_array_forEach(void* arr_ptr, void* fn_ptr) {
  __maia_runtime_value* arr = (__maia_runtime_value*)arr_ptr;
  if (!arr || !fn_ptr) { return 0; }
  for (int i = 0; i < arr->a; i++) {
    __maia_closure_call_i32_3(fn_ptr, (int)(arr->items[i]), i, (int)arr_ptr);
  }
  return 0;
}
static void* __maia_array_map(void* arr_ptr, void* fn_ptr) {
  __maia_runtime_value* arr = (__maia_runtime_value*)arr_ptr;
  if (!arr) { return __maia_runtime_alloc_value(2, 0, 0, 0); }
  __maia_runtime_value* out = (__maia_runtime_value*)__maia_runtime_alloc_value(2, arr->a, 0, 0);
  if (!fn_ptr) { return (void*)out; }
  for (int i = 0; i < arr->a; i++) {
    out->items[i] = (long)__maia_closure_call_i32_3(fn_ptr, (int)(arr->items[i]), i, (int)arr_ptr);
  }
  return (void*)out;
}
static void* __maia_array_filter(void* arr_ptr, void* fn_ptr) {
  __maia_runtime_value* arr = (__maia_runtime_value*)arr_ptr;
  if (!arr) { return __maia_runtime_alloc_value(2, 0, 0, 0); }
  __maia_runtime_value* out = (__maia_runtime_value*)__maia_runtime_alloc_value(2, arr->a, 0, 0);
  int count = 0;
  if (fn_ptr) {
    for (int i = 0; i < arr->a; i++) {
      if (__maia_closure_call_i32_3(fn_ptr, (int)(arr->items[i]), i, (int)arr_ptr)) {
        out->items[count] = arr->items[i];
        count++;
      }
    }
  }
  out->a = count;
  return (void*)out;
}
static int __maia_array_reduce(void* arr_ptr, void* fn_ptr, int has_init, int init_val) {
  __maia_runtime_value* arr = (__maia_runtime_value*)arr_ptr;
  if (!arr || !fn_ptr) { return init_val; }
  int start = 0;
  int acc = init_val;
  if (!has_init) {
    if (arr->a <= 0) { return 0; }
    acc = (int)(arr->items[0]);
    start = 1;
  }
  for (int i = start; i < arr->a; i++) {
    acc = __maia_closure_call_i32_4(fn_ptr, acc, (int)(arr->items[i]), i, (int)arr_ptr);
  }
  return acc;
}
static int __maia_array_reduceRight(void* arr_ptr, void* fn_ptr, int has_init, int init_val) {
  __maia_runtime_value* arr = (__maia_runtime_value*)arr_ptr;
  if (!arr || !fn_ptr) { return init_val; }
  int start = arr->a - 1;
  int acc = init_val;
  if (!has_init) {
    if (arr->a <= 0) { return 0; }
    acc = (int)(arr->items[start]);
    start = start - 1;
  }
  for (int i = start; i >= 0; i--) {
    acc = __maia_closure_call_i32_4(fn_ptr, acc, (int)(arr->items[i]), i, (int)arr_ptr);
  }
  return acc;
}
static int __maia_array_find(void* arr_ptr, void* fn_ptr) {
  __maia_runtime_value* arr = (__maia_runtime_value*)arr_ptr;
  if (!arr || !fn_ptr) { return 0; }
  for (int i = 0; i < arr->a; i++) {
    if (__maia_closure_call_i32_3(fn_ptr, (int)(arr->items[i]), i, (int)arr_ptr)) {
      return (int)(arr->items[i]);
    }
  }
  return 0;
}
static int __maia_array_findIndex(void* arr_ptr, void* fn_ptr) {
  __maia_runtime_value* arr = (__maia_runtime_value*)arr_ptr;
  if (!arr || !fn_ptr) { return -1; }
  for (int i = 0; i < arr->a; i++) {
    if (__maia_closure_call_i32_3(fn_ptr, (int)(arr->items[i]), i, (int)arr_ptr)) {
      return i;
    }
  }
  return -1;
}
static int __maia_array_some(void* arr_ptr, void* fn_ptr) {
  __maia_runtime_value* arr = (__maia_runtime_value*)arr_ptr;
  if (!arr || !fn_ptr) { return 0; }
  for (int i = 0; i < arr->a; i++) {
    if (__maia_closure_call_i32_3(fn_ptr, (int)(arr->items[i]), i, (int)arr_ptr)) {
      return 1;
    }
  }
  return 0;
}
static int __maia_array_every(void* arr_ptr, void* fn_ptr) {
  __maia_runtime_value* arr = (__maia_runtime_value*)arr_ptr;
  if (!arr || !fn_ptr) { return 1; }
  for (int i = 0; i < arr->a; i++) {
    if (!__maia_closure_call_i32_3(fn_ptr, (int)(arr->items[i]), i, (int)arr_ptr)) {
      return 0;
    }
  }
  return 1;
}

struct C {
  int value;
};

void C_ctor_init(C* self, int x) {
  self->value = x;
}
void C_ctor_init__pvi(C* self, int x) {
  C_ctor_init(self, x);
}
int C_meth_getValue(C* self) {
  return (int)(self->value);
}

struct Box {
  int d0;
  int d1;
  int d2;
  int d3;
};

void Box_ctor_init(Box* self) {
  self->d0 = 0;
  self->d1 = 0;
  self->d2 = 0;
  self->d3 = 0;
}
void Box_ctor_init__pv(Box* self) {
  Box_ctor_init(self);
}
int Box_meth_at(Box* self, int i) {
  if (i == 0) {
    {
      return (int)(self->d0);
    }
  }
  if (i == 1) {
    {
      return (int)(self->d1);
    }
  }
  if (i == 2) {
    {
      return (int)(self->d2);
    }
  }
  return (int)(self->d3);
}
int Box_meth_setAt(Box* self, int i, int v) {
  if (i == 0) {
    {
      self->d0 = v;
      return (int)(0);
    }
  }
  if (i == 1) {
    {
      self->d1 = v;
      return (int)(0);
    }
  }
  if (i == 2) {
    {
      self->d2 = v;
      return (int)(0);
    }
  }
  self->d3 = v;
  return (int)(0);
}

struct BBase {

};

void BBase_ctor_init(BBase* self) {
}
void BBase_ctor_init__pv(BBase* self) {
  BBase_ctor_init(self);
}

struct DDerived : public BBase {
  int number;
};

void DDerived_ctor_init(DDerived* self, int n) {
  BBase_ctor_init__pv((BBase*)self);
  self->number = n;
}
void DDerived_ctor_init__pvi(DDerived* self, int n) {
  DDerived_ctor_init(self, n);
}
int DDerived_meth_value(DDerived* self) {
  return (int)(self->number);
}

struct P {
  int value;
};

void P_ctor_init(P* self, int x) {
  self->value = x;
}
void P_ctor_init__pvi(P* self, int x) {
  P_ctor_init(self, x);
}
int P_meth_getValue(P* self) {
  return (int)(self->value);
}

int add(int a, int b);
int multiply(int a, int b);
int execute(int a, int b, int fn);
int run_class_tests(void);
int run_template_tests(void);
int run_function_pointer_tests(void);
int run_cast_tests(void);
int run_new_delete_tests(void);
int run_cout_stress_tests(void);
int run_for_cout_test(void);
int run_main_baseline_sections(void);
int run_program(void);

static int __maia_closure_impl_1(void* __maia_env, int a, int b) {
  return (int)(a + b);
}

static int __maia_closure_impl_2(void* __maia_env, int a, int b) {
  return (int)(a * b);
}

int add(int a, int b) {
  return (int)(a + b);
}

int multiply(int a, int b) {
  return (int)(a * b);
}

int execute(int a, int b, int fn) {
  return (int)(__maia_closure_call_i32_2((void*)(fn), (int)(a), (int)(b)));
}

int run_class_tests(void) {
  C c;
  C_ctor_init__pvi((C*)&c, 42);
  return (int)(((C_meth_getValue(&c) == 42) ? (1) : (0)));
}

int run_template_tests(void) {
  Box box;
  Box_ctor_init__pv((Box*)&box);
  Box_meth_setAt(&box, 0, 10);
  Box_meth_setAt(&box, 1, 20);
  return (int)(((Box_meth_at(&box, 0) + Box_meth_at(&box, 1) == 30) ? (1) : (0)));
}

int run_function_pointer_tests(void) {
  int __maia_call_arg_1 = (int)(__maia_closure_alloc(1, 2, 0, 0));
  const double s = execute(7, 3, __maia_call_arg_1);
  int __maia_call_arg_2 = (int)(__maia_closure_alloc(2, 2, 0, 0));
  const double m = execute(7, 3, __maia_call_arg_2);
  double __maia_logical_tmp4 = (double)(s == 10);
  return (int)((((((__maia_logical_tmp4 != 0)) ? m == 21 : __maia_logical_tmp4)) ? (1) : (0)));
}

int run_cast_tests(void) {
  DDerived b;
  DDerived_ctor_init__pvi((DDerived*)&b, 15);
  const double isDerived = ((1) ? (1) : (0));
  const int n = (int)(3.2) | (int)(0);
  if (isDerived != 1) {
    {
      return (int)(0);
    }
  }
  if (DDerived_meth_value(&b) != 15) {
    {
      return (int)(0);
    }
  }
  if (n != 3) {
    {
      return (int)(0);
    }
  }
  return (int)(1);
}

int run_new_delete_tests(void) {
  C a;
  C_ctor_init__pvi((C*)&a, 1);
  if (C_meth_getValue(&a) != 1) {
    {
      return (int)(0);
    }
  }
  P p;
  P_ctor_init__pvi((P*)&p, 10);
  const double v = P_meth_getValue(&p);
  return (int)(((v == 10) ? (1) : (0)));
}

int run_cout_stress_tests(void) {
  double cout_acc = 0;
  double i = 1;
  cout_acc = cout_acc + i;
  if (cout_acc != 1) {
    {
      return (int)(0);
    }
  }
  __console__log("[cout-test] i=1 acc=1 int=42 double=3.25 char=Q");
  i = i + 1;
  cout_acc = cout_acc + i;
  if (cout_acc != 3) {
    {
      return (int)(0);
    }
  }
  __console__log("[cout-test] i=2 acc=3 int=42 double=3.25 char=Q");
  i = i + 1;
  cout_acc = cout_acc + i;
  if (cout_acc != 6) {
    {
      return (int)(0);
    }
  }
  __console__log("[cout-test] i=3 acc=6 int=42 double=3.25 char=Q");
  return (int)(((cout_acc == 6) ? (1) : (0)));
}

int run_for_cout_test(void) {
  double sum = 0;
  const double ratio = 1.5;
  {
    double i = 1;
    for (; i < 4; i = i + 1) {
      {
        sum = sum + i;
        double __maia_logical_tmp5 = (double)(i == 1);
        if ((((__maia_logical_tmp5 != 0)) ? sum == 1 : __maia_logical_tmp5)) {
          {
            __console__log("[for-cout] i=1 sum=1 ratio=1.5");
            continue;
          }
        }
        double __maia_logical_tmp6 = (double)(i == 2);
        if ((((__maia_logical_tmp6 != 0)) ? sum == 3 : __maia_logical_tmp6)) {
          {
            __console__log("[for-cout] i=2 sum=3 ratio=1.5");
            continue;
          }
        }
        double __maia_logical_tmp7 = (double)(i == 3);
        if ((((__maia_logical_tmp7 != 0)) ? sum == 6 : __maia_logical_tmp7)) {
          {
            __console__log("[for-cout] i=3 sum=6 ratio=1.5");
            continue;
          }
        }
        return (int)(0);
      }
    }
  }
  return (int)(((sum == 6) ? (1) : (0)));
}

int run_main_baseline_sections(void) {
  double a = 10;
  const double b = 20;
  double result = 0;
  double i = 0;
  double loop_sum = 0;
  double down = 5;
  double up = 0;
  __console__log("--- Arithmetic Operators ---");
  result = a + 20;
  if (result != 30) {
    {
      return (int)(0);
    }
  }
  __console__log("add result=30");
  result = 20 - a;
  if (result != 10) {
    {
      return (int)(0);
    }
  }
  __console__log("b-a=10");
  result = a * 3;
  if (result != 30) {
    {
      return (int)(0);
    }
  }
  __console__log("a*3=30");
  result = ((double)(20) / (double)(2));
  if (result != 10) {
    {
      return (int)(0);
    }
  }
  __console__log("b/2=10");
  result = (int)(20) % (int)(3);
  if (result != 2) {
    {
      return (int)(0);
    }
  }
  __console__log("b%3=2");
  __console__log("--- Assignment Operators ---");
  result = a;
  if (result != 10) {
    {
      return (int)(0);
    }
  }
  __console__log("result=10");
  result = result + 20;
  if (result != 30) {
    {
      return (int)(0);
    }
  }
  __console__log("result+=b => 30");
  result = result - 10;
  if (result != 20) {
    {
      return (int)(0);
    }
  }
  __console__log("result-=10 => 20");
  result = result * 2;
  if (result != 40) {
    {
      return (int)(0);
    }
  }
  __console__log("result*=2 => 40");
  result = ((double)(result) / (double)(5));
  if (result != 8) {
    {
      return (int)(0);
    }
  }
  __console__log("result/=5 => 8");
  result = result - ((double)(result) / (double)(4)) * 4;
  if (result != 0) {
    {
      return (int)(0);
    }
  }
  __console__log("result%=4 => 0");
  __console__log("--- Relational Operators ---");
  if (((a == 20) ? (1) : (0))) {
    {
      return (int)(0);
    }
  }
  if (((a != 20) ? (1) : (0)) != 1) {
    {
      return (int)(0);
    }
  }
  if (((a < 20) ? (1) : (0)) != 1) {
    {
      return (int)(0);
    }
  }
  if (((a > 20) ? (1) : (0))) {
    {
      return (int)(0);
    }
  }
  if (((a <= 20) ? (1) : (0)) != 1) {
    {
      return (int)(0);
    }
  }
  if (((a >= 20) ? (1) : (0))) {
    {
      return (int)(0);
    }
  }
  __console__log("a==b => 0");
  __console__log("a!=b => 1");
  __console__log("a<b => 1");
  __console__log("a>b => 0");
  __console__log("a<=b => 1");
  __console__log("a>=b => 0");
  __console__log("--- Logical Operators ---");
  double __maia_logical_tmp8 = (double)(a);
  if ((((((__maia_logical_tmp8 != 0)) ? 20 : __maia_logical_tmp8)) ? (1) : (0)) != 1) {
    {
      return (int)(0);
    }
  }
  double __maia_logical_tmp9 = (double)(a);
  if ((((((__maia_logical_tmp9 != 0)) ? __maia_logical_tmp9 : 0)) ? (1) : (0)) != 1) {
    {
      return (int)(0);
    }
  }
  __console__log("a&&b => 1");
  __console__log("a||0 => 1");
  __console__log("--- Bitwise Operators ---");
  const int bitAnd = (int)(a) & (int)(20);
  const int bitOr = (int)(a) | (int)(20);
  const int bitXor = (int)(a) ^ (int)(20);
  const int shiftLeft = (int)(a) << (int)(2);
  const int shiftRight = (int)(20) >> (int)(1);
  if (bitAnd != 0) {
    {
      return (int)(0);
    }
  }
  if (bitOr != 30) {
    {
      return (int)(0);
    }
  }
  if (bitXor != 30) {
    {
      return (int)(0);
    }
  }
  if (shiftLeft != 40) {
    {
      return (int)(0);
    }
  }
  if (shiftRight != 10) {
    {
      return (int)(0);
    }
  }
  __console__log("a&b => 0");
  __console__log("a|b => 30");
  __console__log("a^b => 30");
  __console__log("a<<2 => 40");
  __console__log("b>>1 => 10");
  __console__log("--- Pointer Operators ---");
  a = 100;
  __console__log("*ptr=100 => a=100");
  __console__log("--- Control Flow ---");
  for (i = 0; i < 8; i = i + 1) {
    {
      if (i == 5) {
        {
          continue;
        }
      }
      loop_sum = loop_sum + i;
      double __maia_logical_tmp10 = (double)(i == 0);
      if ((((__maia_logical_tmp10 != 0)) ? loop_sum == 0 : __maia_logical_tmp10)) {
        {
          __console__log("[for] i=0 loop_sum=0");
          continue;
        }
      }
      double __maia_logical_tmp11 = (double)(i == 1);
      if ((((__maia_logical_tmp11 != 0)) ? loop_sum == 1 : __maia_logical_tmp11)) {
        {
          __console__log("[for] i=1 loop_sum=1");
          continue;
        }
      }
      double __maia_logical_tmp12 = (double)(i == 2);
      if ((((__maia_logical_tmp12 != 0)) ? loop_sum == 3 : __maia_logical_tmp12)) {
        {
          __console__log("[for] i=2 loop_sum=3");
          continue;
        }
      }
      double __maia_logical_tmp13 = (double)(i == 3);
      if ((((__maia_logical_tmp13 != 0)) ? loop_sum == 6 : __maia_logical_tmp13)) {
        {
          __console__log("[for] i=3 loop_sum=6");
          continue;
        }
      }
      double __maia_logical_tmp14 = (double)(i == 4);
      if ((((__maia_logical_tmp14 != 0)) ? loop_sum == 10 : __maia_logical_tmp14)) {
        {
          __console__log("[for] i=4 loop_sum=10");
          continue;
        }
      }
      double __maia_logical_tmp15 = (double)(i == 6);
      if ((((__maia_logical_tmp15 != 0)) ? loop_sum == 16 : __maia_logical_tmp15)) {
        {
          __console__log("[for] i=6 loop_sum=16");
          continue;
        }
      }
      double __maia_logical_tmp16 = (double)(i == 7);
      if ((((__maia_logical_tmp16 != 0)) ? loop_sum == 23 : __maia_logical_tmp16)) {
        {
          __console__log("[for] i=7 loop_sum=23");
          continue;
        }
      }
      return (int)(0);
    }
  }
  __console__log("loop_sum=23");
  while (down > 0) {
    {
      down = down - 1;
    }
  }
  __console__log("while-down=0");
  do {
    {
      up = up + 1;
    }
  } while (up < 5);
  __console__log("do-while-up=5");
  double __maia_logical_tmp17 = (double)(loop_sum == 23);
  double __maia_logical_tmp18 = (double)((((__maia_logical_tmp17 != 0)) ? down == 0 : __maia_logical_tmp17));
  double __maia_logical_tmp19 = (double)((((__maia_logical_tmp18 != 0)) ? up == 5 : __maia_logical_tmp18));
  return (int)((((((__maia_logical_tmp19 != 0)) ? a == 100 : __maia_logical_tmp19)) ? (1) : (0)));
}

int run_program(void) {
  double failures = 0;
  __console__log("=== MaiaJS Comprehensive Runtime Baseline ===");
  if (!((int)(run_main_baseline_sections()))) {
    {
      __console__log("FAIL main baseline sections");
      return (int)(1);
    }
  }
  __console__log("1. class/ctor/const:");
  if (run_class_tests()) {
    {
      __console__log("OK");
    }
  }
  else {
    {
      __console__log("FAIL");
      failures = failures + 1;
    }
  }
  __console__log("2. template/operator[]:");
  if (run_template_tests()) {
    {
      __console__log("OK");
    }
  }
  else {
    {
      __console__log("FAIL");
      failures = failures + 1;
    }
  }
  __console__log("3. function pointer dispatch:");
  if (run_function_pointer_tests()) {
    {
      __console__log("OK");
    }
  }
  else {
    {
      __console__log("FAIL");
      failures = failures + 1;
    }
  }
  __console__log("4. casts (dynamic/static):");
  if (run_cast_tests()) {
    {
      __console__log("OK");
    }
  }
  else {
    {
      __console__log("FAIL");
      failures = failures + 1;
    }
  }
  __console__log("5. new/delete/placement-new:");
  if (run_new_delete_tests()) {
    {
      __console__log("OK");
    }
  }
  else {
    {
      __console__log("FAIL");
      failures = failures + 1;
    }
  }
  __console__log("6. cout stress (chain/loop/literals):");
  if (run_cout_stress_tests()) {
    {
      __console__log("OK");
    }
  }
  else {
    {
      __console__log("FAIL");
      failures = failures + 1;
    }
  }
  __console__log("7. for-loop with cout and double local:");
  if (run_for_cout_test()) {
    {
      __console__log("OK");
    }
  }
  else {
    {
      __console__log("FAIL");
      failures = failures + 1;
    }
  }
  if (failures == 0) {
    {
      __console__log("ALL TESTS PASSED");
      return (int)(0);
    }
  }
  __console__log("TESTS FAILED");
  return (int)(1);
}

int main() {
  run_program();
  return 0;
}
