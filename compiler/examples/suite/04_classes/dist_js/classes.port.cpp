extern void __console__log(const char*);
extern int __q__set(double, double);
extern int __axis__isOnXAxis(void);
extern int __p__lengthSq(void);
extern void __new__Point(void);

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

struct Point {
  int x;
  int y;
};

void Point_ctor_init(Point* self, int x, int y) {
  self->x = x;
  self->y = y;
}
void Point_ctor_init__pvii(Point* self, int x, int y) {
  Point_ctor_init(self, x, y);
}
int Point_meth_set(Point* self, int x, int y) {
  self->x = x;
  self->y = y;
  return 0;
}
int Point_meth_isOnXAxis(Point* self) {
  return (int)(self->y == 0);
}
int Point_meth_lengthSq(Point* self) {
  return (int)(self->x * self->x + self->y * self->y);
}

int pass(const char* name);
int fail(const char* name);
int main(void);

int pass(const char* name) {
  const char* __maia_console_tmp0 = (const char*)__maia_console_concat2("PASS ", __maia_console_to_cstr_string((const char*)(name)));
  __console__log(__maia_console_tmp0);
  return 0;
}

int fail(const char* name) {
  const char* __maia_console_tmp1 = (const char*)__maia_console_concat2("FAIL ", __maia_console_to_cstr_string((const char*)(name)));
  __console__log(__maia_console_tmp1);
  return 0;
}

int main(void) {
  Point p;
  Point_ctor_init__pvii((Point*)&p, 3, 4);
  Point q;
  Point_ctor_init__pvii((Point*)&q, 0, 0);
  Point axis;
  Point_ctor_init__pvii((Point*)&axis, 9, 0);
  Point_meth_set(&q, p.x, p.y);
  if (p.x == 3) {
    {
      pass("ctor_x");
    }
  }
  else {
    {
      fail("ctor_x");
    }
  }
  if (p.y == 4) {
    {
      pass("ctor_y");
    }
  }
  else {
    {
      fail("ctor_y");
    }
  }
  double __maia_logical_tmp0 = (double)(q.x == 3);
  if ((((__maia_logical_tmp0 != 0)) ? q.y == 4 : __maia_logical_tmp0)) {
    {
      pass("copy_ctor");
    }
  }
  else {
    {
      fail("copy_ctor");
    }
  }
  double __maia_logical_tmp1 = (double)(q.x == 3);
  if ((((__maia_logical_tmp1 != 0)) ? q.y == 4 : __maia_logical_tmp1)) {
    {
      pass("assign_op");
    }
  }
  else {
    {
      fail("assign_op");
    }
  }
  if (Point_meth_isOnXAxis(&axis)) {
    {
      pass("dot_x_axis");
    }
  }
  else {
    {
      fail("dot_x_axis");
    }
  }
  if (Point_meth_lengthSq(&p) == 25) {
    {
      pass("length_sq");
    }
  }
  else {
    {
      fail("length_sq");
    }
  }
  __console__log("ALL PASS");
  return 0;
}

int main() {
  main();
  return 0;
}
