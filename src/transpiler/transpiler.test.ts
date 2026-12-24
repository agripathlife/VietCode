import test from 'node:test';
import assert from 'node:assert/strict';
import { chuanHoaTenTiengViet, coDauTiengViet } from './chuanHoaTen';
import { tokenize } from './lexer';
import { transpileVietnamese, suyLuanNgonNguTuTenFile } from './transpiler';

test('chuanHoaTenTiengViet xử lý đúng cả dấu tổ hợp và chữ đ/Đ', () => {
  assert.equal(chuanHoaTenTiengViet('tổng_tiền'), 'tong_tien');
  assert.equal(chuanHoaTenTiengViet('điểm_đầu'), 'diem_dau');
  assert.equal(chuanHoaTenTiengViet('ĐườngDẫn'), 'DuongDan');
  assert.equal(chuanHoaTenTiengViet('bình_thường'.normalize('NFD')), 'binh_thuong');
  assert.equal(coDauTiengViet('tong_tien'), false);
  assert.equal(coDauTiengViet('tổng_tiền'), true);
});

test('Transpiler JS không dịch nhầm từ khóa trong chuỗi và comment', () => {
  const src = [
    '// Comment: hàm nếu ngược_lại in_ra(đúng)',
    '/* Block comment: biến x = sai; trả_về trống; */',
    'hằng lời_nói = "hàm nếu ngược_lại trong chuỗi";',
    "biến câu = 'cho khi đúng sai';",
    'in_ra(`Xin chào ${lời_nói}, câu: ${câu}`);',
  ].join('\n');

  const kq = transpileVietnamese(src, 'javascript', 'khong_dau');

  assert.equal(kq.code.split('\n').length, src.split('\n').length);
  assert.ok(kq.code.includes('// Comment: hàm nếu ngược_lại in_ra(đúng)'));
  assert.ok(kq.code.includes('/* Block comment: biến x = sai; trả_về trống; */'));
  assert.ok(kq.code.includes('const loi_noi = "hàm nếu ngược_lại trong chuỗi";'));
  assert.ok(kq.code.includes("let cau = 'cho khi đúng sai';"));
  assert.ok(kq.code.includes('console.log(`Xin chào ${loi_noi}, câu: ${cau}`);'));
});

test('Transpiler JS hỗ trợ chế độ giữ Unicode và không dịch thuộc tính sau dấu chấm', () => {
  const src = [
    'hằng dữ_liệu = { trong: 10, tổng_tiền: 500 };',
    'in_ra(dữ_liệu.trong, dữ_liệu.tổng_tiền);',
  ].join('\n');

  const kqUnicode = transpileVietnamese(src, 'javascript', 'giu_unicode');
  assert.ok(kqUnicode.code.includes('const dữ_liệu = { trong: 10, tổng_tiền: 500 };'));
  assert.ok(kqUnicode.code.includes('console.log(dữ_liệu.trong, dữ_liệu.tổng_tiền);'));

  const kqKhongDau = transpileVietnamese(src, 'javascript', 'khong_dau');
  assert.ok(kqKhongDau.code.includes('console.log(du_lieu.trong, du_lieu.tong_tien);'));
});

test('Transpiler Python ánh xạ đầy đủ từ khóa và giữ nguyên chuỗi/comment/f-string', () => {
  const src = [
    '# Comment chứa hàm, nếu, ngược_nếu, in_ra',
    'hàm kiểm_tra(điểm):',
    '    nếu điểm >= 8 và không sai:',
    '        trả_về đúng',
    '    ngược_nếu điểm >= 5 hoặc điểm == 4:',
    '        trả_về trống',
    '    ngược_lại:',
    '        trả_về sai',
    'văn_bản = """',
    'nếu đây là docstring thì hàm và ngược_lại giữ nguyên',
    '"""',
    'in_ra(f"Kết quả: {kiểm_tra(9)}")',
  ].join('\n');

  const kq = transpileVietnamese(src, 'python', 'khong_dau');

  assert.equal(kq.code.split('\n').length, src.split('\n').length);
  assert.ok(kq.code.includes('# Comment chứa hàm, nếu, ngược_nếu, in_ra'));
  assert.ok(kq.code.includes('def kiem_tra(diem):'));
  assert.ok(kq.code.includes('    if diem >= 8 and not False:'));
  assert.ok(kq.code.includes('        return True'));
  assert.ok(kq.code.includes('    elif diem >= 5 or diem == 4:'));
  assert.ok(kq.code.includes('        return None'));
  assert.ok(kq.code.includes('    else:'));
  assert.ok(kq.code.includes('        return False'));
  assert.ok(kq.code.includes('nếu đây là docstring thì hàm và ngược_lại giữ nguyên'));
  assert.ok(kq.code.includes('print(f"Kết quả: {kiem_tra(9)}")'));
});

test('Transpiler HTML/JS chỉ chuyển mã trong <script> và thuộc tính sự kiện inline', () => {
  const src = [
    '<div>nếu bạn đọc được dòng này thì HTML không bị dịch</div>',
    '<button onclick="tăng_điểm()">Bấm tăng</button>',
    '<script>',
    'biến điểm_số = 0;',
    'hàm tăng_điểm() { điểm_số += 1; in_ra(điểm_số); }',
    '</script>',
  ].join('\n');

  const kq = transpileVietnamese(src, 'html', 'khong_dau');

  assert.equal(kq.code.split('\n').length, src.split('\n').length);
  assert.ok(kq.code.includes('<div>nếu bạn đọc được dòng này thì HTML không bị dịch</div>'));
  assert.ok(kq.code.includes('<button onclick="tang_diem()">Bấm tăng</button>'));
  assert.ok(kq.code.includes('let diem_so = 0;'));
  assert.ok(kq.code.includes('function tang_diem() { diem_so += 1; console.log(diem_so); }'));
});

test('Lexer xử lý CRLF giữ đúng số dòng', () => {
  const tokens = tokenize('biến a = 1;\r\nbiến b = 2;', 'javascript');
  const lastToken = tokens[tokens.length - 1];
  assert.equal(lastToken.line, 2);
});

test('suyLuanNgonNguTuTenFile nhận diện đúng đuôi file', () => {
  assert.equal(suyLuanNgonNguTuTenFile('chinh.vn'), 'javascript');
  assert.equal(suyLuanNgonNguTuTenFile('tinh_toan.py.vn'), 'python');
  assert.equal(suyLuanNgonNguTuTenFile('giao_dien.html.vn'), 'html');
});
