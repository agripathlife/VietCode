import test from 'node:test';
import assert from 'node:assert/strict';
import { chuanHoaTenTiengViet, coDauTiengViet } from './chuanHoaTen';
import { tokenize } from './lexer';
import { transpileVietnamese, suyLuanNgonNguTuTenFile, layDanhSachTuDien, layThongTinTuDien } from './transpiler';
import { DANH_SACH_PROFILE } from './universal/universalEngine';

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

test('Từ điển vi.json bản 1.1.0 đồng bộ 100% với web.json và python.json, đầy đủ note và kiểm soát song ánh', () => {
  assert.equal(layThongTinTuDien().version, '1.1.0');

  const jsList = layDanhSachTuDien('javascript');
  const pyList = layDanhSachTuDien('python');
  const webProfile = DANH_SACH_PROFILE.find((p) => p.id === 'javascript');
  const pyProfile = DANH_SACH_PROFILE.find((p) => p.id === 'python');
  assert.ok(webProfile && pyProfile);

  // Mọi mục đều có đầy đủ target, group, note không rỗng
  for (const item of [...jsList, ...pyList]) {
    assert.ok(item.vi.trim().length > 0, `Thiếu khóa vi`);
    assert.ok(item.target.trim().length > 0, `Thiếu target cho ${item.vi}`);
    assert.ok(item.group.trim().length > 0, `Thiếu group cho ${item.vi}`);
    assert.ok(item.note.trim().length > 0, `Thiếu note cho ${item.vi}`);
  }

  // Python: song ánh 1-1 tuyệt đối và khớp 100% với python.json
  const pyTargetSet = new Set<string>();
  const pyMap = new Map<string, string>();
  for (const item of pyList) {
    assert.equal(pyTargetSet.has(item.target), false, `Trùng target Python "${item.target}" trong vi.json`);
    pyTargetSet.add(item.target);
    pyMap.set(item.vi, item.target);
  }
  assert.equal(pyList.length, pyProfile.keywords.length);
  for (const kw of pyProfile.keywords) {
    assert.equal(pyMap.get(kw.vi), kw.orig, `Lệch ánh xạ Python: ${kw.vi} -> ${kw.orig}`);
  }

  // JavaScript: phủ 100% web.json, chỉ cho phép đúng 2 bí danh tương thích ngược đã ghi nhận
  const allowedJsAliases = new Map<string, string>([
    ['khai_báo', 'let'],
    ['trong', 'of'],
  ]);
  const jsTargets = new Map<string, string[]>();
  const jsMap = new Map<string, string>();
  for (const item of jsList) {
    const bucket = jsTargets.get(item.target) ?? [];
    bucket.push(item.vi);
    jsTargets.set(item.target, bucket);
    jsMap.set(item.vi, item.target);
  }
  for (const [target, keys] of jsTargets.entries()) {
    if (keys.length > 1) {
      const nonAlias = keys.filter((k) => allowedJsAliases.get(k) !== target);
      assert.equal(nonAlias.length, 1, `Trùng target JS chưa khai báo bí danh: ${target} <- ${keys.join(', ')}`);
    }
  }
  for (const kw of webProfile.keywords) {
    if (kw.orig === 'in') {
      // JS giữ `trong` cho for...of tương thích ngược, còn `in` dùng `trong_khóa`
      assert.equal(jsMap.get('trong_khóa'), 'in');
      continue;
    }
    assert.equal(jsMap.get(kw.vi), kw.orig, `Thiếu hoặc lệch ánh xạ JS từ web.json: ${kw.vi} -> ${kw.orig}`);
  }

  // Chuyển mã JS mới và đảm bảo for...of cũ không bị hồi quy
  const jsSrc = [
    'xuất hàm* đếm_số(ds) {',
    '  cho (biến x thuộc_giá_trị ds) { sinh_giá_trị x; }',
    '  cho (biến y trong ds) { điểm_dừng; }',
    '  nếu ("a" trong_khóa ds) { trả_về vô_giá_trị 0; }',
    '  chọn_nhánh (1) { trường_hợp 1: dừng; mặc_định: xóa_thuộc_tính ds.a; }',
    '}',
  ].join('\n');
  const jsOut = transpileVietnamese(jsSrc, 'javascript', 'khong_dau').code;
  assert.ok(jsOut.includes('export function* dem_so(ds)'));
  assert.ok(jsOut.includes('for (let x of ds) { yield x; }'));
  assert.ok(jsOut.includes('for (let y of ds) { debugger; }'));
  assert.ok(jsOut.includes('if ("a" in ds) { return void 0; }'));
  assert.ok(jsOut.includes('switch (1) { case 1: break; default: delete ds.a; }'));

  // Chuyển mã Python 3 mới (match/case, yield, lambda, with, assert, async/await, self, is, del)
  const pySrc = [
    'bất_đồng_bộ hàm xử_lý(chính_nó, dữ_liệu):',
    '    khẳng_định dữ_liệu không là trống',
    '    với open("a.txt") như f:',
    '        khớp dữ_liệu:',
    '            trường_hợp 1:',
    '                chờ f.read()',
    '    toàn_cục g',
    '    ngoài_hàm n',
    '    xóa_bỏ g',
    '    trả_về hàm_ẩn x: x + 1',
  ].join('\n');
  const pyOut = transpileVietnamese(pySrc, 'python', 'khong_dau').code;
  assert.ok(pyOut.includes('async def xu_ly(self, du_lieu):'));
  assert.ok(pyOut.includes('assert du_lieu not is None'));
  assert.ok(pyOut.includes('with open("a.txt") as f:'));
  assert.ok(pyOut.includes('match du_lieu:'));
  assert.ok(pyOut.includes('case 1:'));
  assert.ok(pyOut.includes('await f.read()'));
  assert.ok(pyOut.includes('global g'));
  assert.ok(pyOut.includes('nonlocal n'));
  assert.ok(pyOut.includes('del g'));
  assert.ok(pyOut.includes('return lambda x: x + 1'));
});

test('Transpiler TypeScript hỗ trợ .ts.vn ở cả 2 chế độ Không dấu và Giữ Unicode', () => {
  assert.equal(suyLuanNgonNguTuTenFile('ung_dung.ts.vn'), 'typescript');
  assert.equal(suyLuanNgonNguTuTenFile('giao_dien.tsx.vn'), 'typescript');

  const src = [
    'giao_diện HọcViên {',
    '  chỉ_đọc id: kiểu_số;',
    '  tên: kiểu_chuỗi;',
    '}',
    'hằng mẫu: HọcViên = { id: 1, tên: "Minh" } thỏa_mãn HọcViên;',
    'hàm kiểm_tra(v: chưa_rõ): v là_kiểu kiểu_chuỗi {',
    '  trả_về kiểu_của v === "string";',
    '}',
    'in_ra(mẫu.tên, kiểm_tra(mẫu.tên));',
  ].join('\n');

  const khongDau = transpileVietnamese(src, 'typescript', 'khong_dau');
  assert.equal(khongDau.code.split('\n').length, src.split('\n').length);
  assert.ok(khongDau.code.includes('interface HocVien {'));
  assert.ok(khongDau.code.includes('readonly id: number;'));
  assert.ok(khongDau.code.includes('const mau: HocVien = { id: 1, ten: "Minh" } satisfies HocVien;'));
  assert.ok(khongDau.code.includes('function kiem_tra(v: unknown): v is string {'));
  assert.ok(khongDau.code.includes('return typeof v === "string";'));
  assert.ok(khongDau.code.includes('console.log(mau.ten, kiem_tra(mau.ten));'));

  const unicode = transpileVietnamese(src, 'typescript', 'giu_unicode');
  assert.ok(unicode.code.includes('interface HọcViên {'));
  assert.ok(unicode.code.includes('const mẫu: HọcViên = { id: 1, tên: "Minh" } satisfies HọcViên;'));
  assert.ok(unicode.code.includes('console.log(mẫu.tên, kiểm_tra(mẫu.tên));'));
});

