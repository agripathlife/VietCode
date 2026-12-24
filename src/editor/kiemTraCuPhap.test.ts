import assert from 'node:assert/strict';
import test from 'node:test';
import { kiemTraCuPhapTrucTiep } from './kiemTraCuPhap';

test('kiemTraCuPhapTrucTiep không báo sai với mã JS/tiếng Việt hợp lệ', () => {
  const code = [
    '// Chú thích có ngoặc ( chưa đóng không được tính',
    'hằng lời_chào = "chuỗi có } và ] ở trong";',
    'hàm chao(tên) {',
    '  trả_về `Xin chào ${tên}`;',
    '}',
  ].join('\n');

  assert.deepEqual(kiemTraCuPhapTrucTiep(code, 'javascript'), []);
});

test('kiemTraCuPhapTrucTiep phát hiện thiếu ngoặc đóng và chuỗi chưa đóng', () => {
  const bad = 'hàm test( {\n  biến s = "chưa đóng;\n';
  const issues = kiemTraCuPhapTrucTiep(bad, 'javascript');

  assert.ok(issues.some((i) => i.message.includes('không khớp') || i.message.includes('Thiếu dấu đóng')));
  assert.ok(issues.some((i) => i.message.includes('Chuỗi ký tự')));
});

test('kiemTraCuPhapTrucTiep bỏ qua chuỗi nhiều dòng và comment # của Python', () => {
  const py = [
    '# ghi chú có " dấu nháy đơn lẻ',
    'doc = """',
    'chuỗi nhiều dòng',
    '"""',
    'in_ra(doc)',
  ].join('\n');

  assert.deepEqual(kiemTraCuPhapTrucTiep(py, 'python'), []);
});

test('kiemTraCuPhapTrucTiep phát hiện thẻ HTML/HTML-VN chưa đóng và bỏ qua thẻ rỗng', () => {
  const okHtml =
    '<!tài_liệu trang_web><trang_web><đầu_trang><siêu_dữ_liệu bảng_mã="UTF-8" /></đầu_trang><nội_dung_web><đoạn_văn>Chào</đoạn_văn></nội_dung_web></trang_web>';
  assert.deepEqual(kiemTraCuPhapTrucTiep(okHtml, 'html'), []);

  const badHtml = '<div><p>Chào bạn</div>';
  const issues = kiemTraCuPhapTrucTiep(badHtml, 'html');
  assert.ok(issues.some((i) => i.message.includes('<p>') && i.message.includes('chưa được đóng')));
});

test('kiemTraCuPhapTrucTiep bỏ qua kiểm tra chuỗi đơn giản với tệp Rust có lifetime', () => {
  const rust = "fn chon<'a>(x: &'a str) -> &'a str { x }";
  assert.deepEqual(kiemTraCuPhapTrucTiep(rust, 'rust', 'rust'), []);
});
