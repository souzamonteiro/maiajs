extern void __console__log(const char*);
extern int __rect__area(void);
extern void __new__Rectangle(void);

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

struct Shape {

};

void Shape_ctor_init(Shape* self) {
}
int Shape_meth_area(Shape* self) {
  return (int)(0.0);
}
void Shape_ctor_init__pv(Shape* self) {
  Shape_ctor_init(self);
}

struct Rectangle : public Shape {
  int h_;
  int w_;
};

void Rectangle_ctor_init(Rectangle* self, int w, int h) {
  Shape_ctor_init__pv((Shape*)self);
  self->w_ = w;
  self->h_ = h;
}
void Rectangle_ctor_init__pvii(Rectangle* self, int w, int h) {
  Rectangle_ctor_init(self, w, h);
}
int Rectangle_meth_area(Rectangle* self) {
  return (int)(self->w_ * self->h_);
}

struct Circle : public Shape {
  int r_;
};

void Circle_ctor_init(Circle* self, int r) {
  Shape_ctor_init__pv((Shape*)self);
  self->r_ = r;
}
void Circle_ctor_init__pvi(Circle* self, int r) {
  Circle_ctor_init(self, r);
}
int Circle_meth_area(Circle* self) {
  return (int)(3.14159 * self->r_ * self->r_);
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
  Rectangle rect;
  Rectangle_ctor_init__pvii((Rectangle*)&rect, 4.0, 3.0);
  if (Rectangle_meth_area(&rect) == 12.0) {
    {
      pass("rect_area");
    }
  }
  else {
    {
      fail("rect_area");
    }
  }
  __console__log("ALL PASS");
  return 0;
}

int main() {
  main();
  return 0;
}
