import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DANH_SACH_PROFILE,
  chuyenSangTiengViet,
  chuyenVeMaGoc,
  nhanDienNgonNguTuTenFile,
} from './universalEngine';

test('Mọi profile ngôn ngữ phổ quát đều đảm bảo ánh xạ song ánh 1-1 (không trùng orig hoặc vi)', () => {
  for (const profile of DANH_SACH_PROFILE) {
    const origSet = new Set<string>();
    const viSet = new Set<string>();
    for (const kw of profile.keywords) {
      assert.equal(
        origSet.has(kw.orig),
        false,
        `Trùng orig "${kw.orig}" trong profile ${profile.id}`
      );
      assert.equal(
        viSet.has(kw.vi),
        false,
        `Trùng vi "${kw.vi}" trong profile ${profile.id}`
      );
      origSet.add(kw.orig);
      viSet.add(kw.vi);
    }
  }
});

test('Round-trip Rust giữ nguyên 100% lifetime, raw string, macro và số dòng', () => {
  const rust = [
    '// fn struct match trong comment không bị đổi',
    'pub struct Điểm {',
    '    pub x: i32,',
    '    pub y: i32,',
    '}',
    '',
    'pub fn chọn_dài_hơn<\'a>(trái: &\'a str, phải: &\'a str) -> &\'a str {',
    '    if trái.len() >= phải.len() {',
    '        return trái;',
    '    } else {',
    '        return phải;',
    '    }',
    '}',
    '',
    'fn main() {',
    '    let mut đếm = 0;',
    '    let raw = r#"fn let struct match"#;',
    '    for i in 0..3 {',
    '        đếm += i;',
    '    }',
    '    let kq: Result<i32, &str> = Ok(đếm);',
    '    match kq {',
    '        Ok(v) => println!("Kết quả: {} | {}", v, raw),',
    '        Err(e) => panic!("Lỗi: {}", e),',
    '    }',
    '}',
  ].join('\n');

  const vi = chuyenSangTiengViet(rust, 'rust');
  assert.equal(vi.code.split('\n').length, rust.split('\n').length);
  assert.ok(vi.code.includes('công_khai cấu_trúc Điểm'));
  assert.ok(vi.code.includes('khai_báo biến_đổi đếm = 0;'));
  assert.ok(vi.code.includes('in_dòng!("Kết quả: {} | {}", v, raw)'));
  assert.ok(vi.code.includes('let raw = r#"fn let struct match"#;') === false);
  assert.ok(vi.code.includes('khai_báo raw = r#"fn let struct match"#;'));
  assert.ok(vi.code.includes('// fn struct match trong comment không bị đổi'));

  const back = chuyenVeMaGoc(vi.code, 'rust');
  assert.equal(back.code, rust);
});

test('Round-trip C giữ nguyên #include <stdio.h>, chuỗi và comment', () => {
  const cCode = [
    '#include <stdio.h>',
    '#define MAX_LEN 100',
    '',
    '/* int return if else */',
    'struct SinhVien {',
    '    int id;',
    '    const char *ten;',
    '};',
    '',
    'int main(void) {',
    '    int tong = 0;',
    '    for (int i = 1; i <= 5; i++) {',
    '        if (i % 2 == 0) continue;',
    '        tong += i;',
    '    }',
    '    printf("Tổng = %d\\n", tong);',
    '    return 0;',
    '}',
  ].join('\n');

  const vi = chuyenSangTiengViet(cCode, 'c');
  assert.ok(vi.code.includes('#nhập_thư_viện <stdio.h>'));
  assert.ok(vi.code.includes('#định_nghĩa MAX_LEN 100'));
  assert.ok(vi.code.includes('cấu_trúc SinhVien'));
  assert.ok(vi.code.includes('in_định_dạng("Tổng = %d\\n", tong);'));

  const back = chuyenVeMaGoc(vi.code, 'c');
  assert.equal(back.code, cCode);
});

test('Round-trip C++ giữ nguyên raw string R"(...)", namespace, template và cout', () => {
  const cppCode = [
    '#include <iostream>',
    '#include <vector>',
    'using namespace std;',
    '',
    'template <typename T>',
    'T cong(T a, T b) {',
    '    return a + b;',
    '}',
    '',
    'int main() {',
    '    vector<int> ds = {1, 2, 3};',
    '    auto mau = R"(class int return)";',
    '    cout << cong(10, 20) << " " << mau << endl;',
    '    return 0;',
    '}',
  ].join('\n');

  const vi = chuyenSangTiengViet(cppCode, 'cpp');
  assert.ok(vi.code.includes('dùng không_gian_tên std;'));
  assert.ok(vi.code.includes('mẫu_tổng_quát <tên_kiểu T>'));
  assert.ok(vi.code.includes('mảng_động<số_nguyên> ds'));
  assert.ok(vi.code.includes('in_luồng << cong(10, 20)'));
  assert.ok(vi.code.includes('tự_động mau = R"(class int return)";'));

  const back = chuyenVeMaGoc(vi.code, 'cpp');
  assert.equal(back.code, cppCode);
});

test('Round-trip Python và TypeScript/HTML giữ nguyên 100%', () => {
  const py = [
    '# def if return',
    'def chao(ten):',
    '    if ten is None:',
    '        return False',
    '    print(f"Xin chào {ten}")',
    '    return True',
  ].join('\n');
  const pyVi = chuyenSangTiengViet(py, 'python');
  assert.ok(pyVi.code.includes('hàm chao(ten):'));
  assert.equal(chuyenVeMaGoc(pyVi.code, 'python').code, py);

  const ts = [
    'export interface User {',
    '  readonly id: number;',
    '  type: string;',
    '}',
    'export async function fetchUser(id: number): Promise<User | null> {',
    '  if (id <= 0) return null;',
    '  return { id, type: "member" };',
    '}',
  ].join('\n');
  const tsVi = chuyenSangTiengViet(ts, 'typescript');
  assert.ok(tsVi.code.includes('xuất giao_diện User'));
  assert.ok(tsVi.code.includes('type: string;')); // giữ nguyên khóa thuộc tính!
  assert.equal(chuyenVeMaGoc(tsVi.code, 'typescript').code, ts);

  const html = '<div>function if else</div>\n<script>\nconst x = 1;\nreturn x;\n</script>';
  const htmlVi = chuyenSangTiengViet(html, 'html');
  assert.ok(htmlVi.code.includes('<khối>function if else</khối>'));
  assert.ok(htmlVi.code.includes('<mã_lệnh>'));
  assert.ok(htmlVi.code.includes('hằng x = 1;'));
  assert.equal(chuyenVeMaGoc(htmlVi.code, 'html').code, html);
});

test('nhanDienNgonNguTuTenFile nhận diện đúng các ngôn ngữ phổ biến', () => {
  assert.equal(nhanDienNgonNguTuTenFile('lib.rs'), 'rust');
  assert.equal(nhanDienNgonNguTuTenFile('main.c'), 'c');
  assert.equal(nhanDienNgonNguTuTenFile('engine.cpp'), 'cpp');
  assert.equal(nhanDienNgonNguTuTenFile('app.py'), 'python');
  assert.equal(nhanDienNgonNguTuTenFile('index.tsx'), 'typescript');
  assert.equal(nhanDienNgonNguTuTenFile('index.html'), 'html');
  assert.equal(nhanDienNgonNguTuTenFile('server.mjs'), 'javascript');
});
