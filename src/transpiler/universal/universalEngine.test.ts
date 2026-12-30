import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DANH_SACH_PROFILE,
  chuyenSangTiengViet,
  chuyenVeMaGoc,
  nenBoQuaDichTuDong,
  nhanDienNgonNguTuTenFile,
} from './universalEngine';
import { taoMauDaNgonNgu } from '../../data/mauDaNgonNgu';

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
      assert.ok(kw.group.trim().length > 0, `Thiếu group cho "${kw.orig}" trong ${profile.id}`);
      assert.ok(kw.note.trim().length > 0, `Thiếu note cho "${kw.orig}" trong ${profile.id}`);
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
  assert.ok(tsVi.code.includes('type: kiểu_chuỗi;')); // giữ nguyên khóa thuộc tính `type`, dịch kiểu `string`
  assert.equal(chuyenVeMaGoc(tsVi.code, 'typescript').code, ts);

  const html = '<div>function if else</div>\n<script>\nconst x = 1;\nreturn x;\n</script>';
  const htmlVi = chuyenSangTiengViet(html, 'html');
  assert.ok(htmlVi.code.includes('<khối>function if else</khối>'));
  assert.ok(htmlVi.code.includes('<mã_lệnh>'));
  assert.ok(htmlVi.code.includes('hằng x = 1;'));
  assert.equal(chuyenVeMaGoc(htmlVi.code, 'html').code, html);

  const genJs = 'function* dem() {\n  debugger;\n  yield 1;\n}';
  const genJsVi = chuyenSangTiengViet(genJs, 'javascript');
  assert.ok(genJsVi.code.includes('điểm_dừng;'));
  assert.ok(genJsVi.code.includes('sinh_giá_trị 1;'));
  assert.equal(chuyenVeMaGoc(genJsVi.code, 'javascript').code, genJs);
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

test('Từ điển Chặng 3 (Rust/C/C++) đạt quy mô mở rộng và round-trip chuẩn với từ khóa mới', () => {
  const byId = new Map(DANH_SACH_PROFILE.map((p) => [p.id, p]));
  assert.ok((byId.get('rust')?.keywords.length ?? 0) >= 65);
  assert.ok((byId.get('c')?.keywords.length ?? 0) >= 60);
  assert.ok((byId.get('cpp')?.keywords.length ?? 0) >= 75);

  const rustMore = 'let m: HashMap<String, i32> = HashMap::new();\nassert_eq!(vec![1, 2].len(), 2 as usize);';
  const rustVi = chuyenSangTiengViet(rustMore, 'rust');
  assert.ok(rustVi.code.includes('Bảng_Băm<Chuỗi, nguyên_32>'));
  assert.ok(rustVi.code.includes('khẳng_định_bằng!(tạo_mảng![1, 2].len(), 2 như cỡ_máy);'));
  assert.equal(chuyenVeMaGoc(rustVi.code, 'rust').code, rustMore);

  const cMore = 'bool ok = true;\nsize_t n = strlen("abc");\nint *p = calloc(n, sizeof(int));';
  const cVi = chuyenSangTiengViet(cMore, 'c');
  assert.ok(cVi.code.includes('logic ok = đúng;'));
  assert.ok(cVi.code.includes('cỡ_bộ_nhớ n = độ_dài_chuỗi("abc");'));
  assert.ok(cVi.code.includes('cấp_phát_sạch(n, kích_thước(số_nguyên))'));
  assert.equal(chuyenVeMaGoc(cVi.code, 'c').code, cMore);

  const cppMore = 'unique_ptr<int> p = make_unique<int>(static_cast<int>(3.5));\ncerr << "ok" << endl;';
  const cppVi = chuyenSangTiengViet(cppMore, 'cpp');
  assert.ok(cppVi.code.includes('con_trỏ_độc_nhất<số_nguyên> p = tạo_con_trỏ_độc_nhất<số_nguyên>(ép_kiểu_tĩnh<số_nguyên>(3.5));'));
  assert.ok(cppVi.code.includes('in_lỗi_luồng << "ok" << xuống_dòng;'));
  assert.equal(chuyenVeMaGoc(cppVi.code, 'cpp').code, cppMore);
});

test('Chặng 4: SQL, Go và Shell/Bash nhận diện đúng, giữ nguyên comment/$VAR và round-trip chuẩn', () => {
  assert.equal(nhanDienNgonNguTuTenFile('schema.sql'), 'sql');
  assert.equal(nhanDienNgonNguTuTenFile('server.go'), 'go');
  assert.equal(nhanDienNgonNguTuTenFile('deploy.sh'), 'shell');
  assert.equal(nhanDienNgonNguTuTenFile('env.bash'), 'shell');
  assert.equal(nhanDienNgonNguTuTenFile('aliases.zsh'), 'shell');

  // SQL: hỗ trợ comment -- và /* */, giữ nguyên chuỗi nháy đơn, round-trip chuẩn với chữ HOA
  const sqlCode = [
    '-- SELECT FROM WHERE trong comment không bị dịch',
    '/* Bảng người dùng */',
    "SELECT id, name FROM users WHERE role = 'SELECT' AND active IS NOT NULL ORDER BY id DESC LIMIT 10;",
  ].join('\n');
  const sqlVi = chuyenSangTiengViet(sqlCode, 'sql');
  assert.ok(sqlVi.code.includes('-- SELECT FROM WHERE trong comment không bị dịch'));
  assert.ok(sqlVi.code.includes("chọn id, name từ users nơi role = 'SELECT' và active là không trống sắp_xếp theo id giảm_dần giới_hạn 10;"));
  assert.equal(chuyenVeMaGoc(sqlVi.code, 'sql').code, sqlCode);

  // SQL viết thường vẫn đọc mượt sang tiếng Việt
  const lowerSqlVi = chuyenSangTiengViet('select id from users where id = 1;', 'sql');
  assert.equal(lowerSqlVi.code, 'chọn id từ users nơi id = 1;');

  // Go: giữ nguyên raw string backtick, goroutine, channel, defer
  const goCode = [
    'package main',
    'import "fmt"',
    'func main() {',
    '    ch := make(chan string)',
    '    defer close(ch)',
    '    raw := `func var return`',
    '    go func() { ch <- raw }()',
    '    fmt.Println(<-ch)',
    '}',
  ].join('\n');
  const goVi = chuyenSangTiengViet(goCode, 'go');
  assert.ok(goVi.code.includes('gói main'));
  assert.ok(goVi.code.includes('trì_hoãn đóng_kênh(ch)'));
  assert.ok(goVi.code.includes('raw := `func var return`'));
  assert.ok(goVi.code.includes('chạy_song_song hàm()'));
  assert.ok(goVi.code.includes('fmt.Println(<-ch)')); // sau dấu chấm giữ nguyên tên hàm gốc!
  assert.equal(chuyenVeMaGoc(goVi.code, 'go').code, goCode);

  // Shell/Bash: giữ nguyên shebang (#!), comment (#) và biến $echo/$PATH
  const shCode = [
    '#!/usr/bin/env bash',
    '# echo if fi trong comment không bị dịch',
    'if [ -n "$echo" ]; then',
    '  echo "Xin chào $USER"',
    'fi',
  ].join('\n');
  const shVi = chuyenSangTiengViet(shCode, 'shell');
  assert.ok(shVi.code.includes('#!/usr/bin/env bash'));
  assert.ok(shVi.code.includes('# echo if fi trong comment không bị dịch'));
  assert.ok(shVi.code.includes('nếu [ -n "$echo" ]; thì'));
  assert.ok(shVi.code.includes('in_dòng "Xin chào $USER"'));
  assert.ok(shVi.code.includes('kết_thúc_nếu'));
  assert.equal(chuyenVeMaGoc(shVi.code, 'shell').code, shCode);
});

test('Kotlin / KMP nhận diện đúng .kt/.kts, giữ nguyên chuỗi raw """...""" và round-trip 100%', () => {
  assert.equal(nhanDienNgonNguTuTenFile('Platform.kt'), 'kotlin');
  assert.equal(nhanDienNgonNguTuTenFile('build.gradle.kts'), 'kotlin');

  const ktCode = [
    '// expect actual fun trong comment giữ nguyên',
    'expect fun tenMay(): String',
    'suspend fun layDuLieu(): Unit {',
    '    val raw = """fun val var expect actual"""',
    '    println(raw)',
    '}',
  ].join('\n');
  const ktVi = chuyenSangTiengViet(ktCode, 'kotlin');
  assert.ok(ktVi.code.includes('kỳ_vọng hàm tenMay(): Chuỗi'));
  assert.ok(ktVi.code.includes('tạm_dừng hàm layDuLieu(): Vô_Giá_Trị'));
  assert.ok(ktVi.code.includes('hằng_tham_chiếu raw = """fun val var expect actual"""'));
  assert.ok(ktVi.code.includes('in_dòng(raw)'));
  assert.equal(chuyenVeMaGoc(ktVi.code, 'kotlin').code, ktCode);
});

test('Arduino (.ino/.pde) nhận diện là C++, giữ nguyên hàm phần cứng và round-trip 100%', () => {
  assert.equal(nhanDienNgonNguTuTenFile('den_nhap_nhay.ino'), 'cpp');
  assert.equal(nhanDienNgonNguTuTenFile('cam_bien.pde'), 'cpp');

  const inoCode = [
    'const int LED_PIN = 13;',
    'void setup() {',
    '  Serial.begin(9600);',
    '  pinMode(LED_PIN, OUTPUT);',
    '}',
    'void loop() {',
    '  if (LED_PIN > 0) {',
    '    digitalWrite(LED_PIN, HIGH);',
    '    delay(500);',
    '    digitalWrite(LED_PIN, LOW);',
    '  }',
    '}',
  ].join('\n');

  const inoVi = chuyenSangTiengViet(inoCode, 'cpp');
  assert.ok(inoVi.code.includes('hằng số_nguyên LED_PIN = 13;'));
  assert.ok(inoVi.code.includes('vô_giá_trị setup()'));
  assert.ok(inoVi.code.includes('pinMode(LED_PIN, OUTPUT);'));
  assert.ok(inoVi.code.includes('digitalWrite(LED_PIN, HIGH);'));
  assert.ok(inoVi.code.includes('nếu (LED_PIN > 0)'));
  assert.equal(chuyenVeMaGoc(inoVi.code, 'cpp').code, inoCode);
});

test('Toàn bộ 8 tệp mẫu ngoại tuyến (Rust/C/C++/TS/SQL/Go/Shell/Kotlin) đều round-trip 100% chính xác', () => {
  const samples = taoMauDaNgonNgu();
  assert.equal(samples.length, 8);
  for (const sample of samples) {
    assert.ok(sample.universalLang, `Thiếu universalLang cho ${sample.name}`);
    const vi = chuyenSangTiengViet(sample.content, sample.universalLang);
    assert.ok(vi.replacedCount > 0, `Không có từ khóa nào được dịch ở ${sample.name}`);
    const back = chuyenVeMaGoc(vi.code, sample.universalLang);
    assert.equal(back.code, sample.content, `Lệch round-trip ở tệp mẫu ${sample.name}`);
  }
});

test('nenBoQuaDichTuDong nhận diện đúng tệp quá lớn, quá nhiều dòng và mã nén 1 dòng dài', () => {
  assert.deepEqual(nenBoQuaDichTuDong('const a = 1;\nconsole.log(a);'), { skip: false });
  assert.deepEqual(nenBoQuaDichTuDong('a'.repeat(120_005)), {
    skip: true,
    reason: 'too_large',
  });
  assert.deepEqual(nenBoQuaDichTuDong('x\n'.repeat(3_005)), {
    skip: true,
    reason: 'too_many_lines',
  });
  assert.deepEqual(nenBoQuaDichTuDong(`const m="${'x'.repeat(5_100)}";`), {
    skip: true,
    reason: 'minified_line',
  });
});

test('TypeScript nâng tổng số profile lên 10, kế thừa JS và round-trip 100% từ khóa TS', () => {
  assert.equal(DANH_SACH_PROFILE.length, 10);
  const tsProfile = DANH_SACH_PROFILE.find((p) => p.id === 'typescript');
  assert.ok(tsProfile);
  assert.equal(tsProfile.runtime, 'iframe-js');
  assert.equal(nhanDienNgonNguTuTenFile('ung_dung.ts'), 'typescript');
  assert.equal(nhanDienNgonNguTuTenFile('giao_dien.tsx'), 'typescript');

  const tsCode = [
    '// interface type keyof satisfies trong comment giữ nguyên',
    'export abstract class DichVu {',
    '  protected readonly ten: string = "VNCODE";',
    '  public abstract xuLy(x: unknown): never;',
    '}',
    'export namespace KieuDuLieu {',
    '  export type Khoa<T> = keyof T;',
    '  export type KetQua<T> = T extends Promise<infer U> ? U : T;',
    '  export type BanGhiHocVien = Record<string, Partial<{ id: number; ten: string }>>;',
    '  export declare function kiemTra(v: any): v is string;',
    '}',
    'const cauHinh = { id: 1, ten: "Minh" } satisfies Record<string, unknown>;',
    'const x = cauHinh as unknown;',
    'console.log(typeof x);',
  ].join('\n');

  const vi = chuyenSangTiengViet(tsCode, 'typescript');
  assert.equal(vi.code.split('\n').length, tsCode.split('\n').length);
  assert.ok(vi.code.includes('// interface type keyof satisfies trong comment giữ nguyên'));
  assert.ok(vi.code.includes('trừu_tượng lớp DichVu'));
  assert.ok(vi.code.includes('không_gian_tên KieuDuLieu'));
  assert.ok(vi.code.includes('khóa_của T'));
  assert.ok(vi.code.includes('suy_luận U'));
  assert.ok(vi.code.includes('Bản_Ghi<kiểu_chuỗi, Tùy_Chọn_Phần<'));
  assert.ok(vi.code.includes('khai_báo_ngoài hàm kiemTra'));
  assert.ok(vi.code.includes('v là_kiểu kiểu_chuỗi'));
  assert.ok(vi.code.includes('thỏa_mãn Bản_Ghi<kiểu_chuỗi, chưa_rõ>'));
  assert.ok(vi.code.includes('như chưa_rõ'));

  const back = chuyenVeMaGoc(vi.code, 'typescript');
  assert.equal(back.code, tsCode);
});
