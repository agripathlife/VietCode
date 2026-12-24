import test from 'node:test';
import assert from 'node:assert/strict';
import { ganThuocTinhDongHtml } from './ganDongSoiHover';

test('ganThuocTinhDongHtml gắn đúng số dòng cho thẻ HTML/SVG và bỏ qua thẻ ẩn/meta', () => {
  const html = [
    '<!doctype html>',
    '<html lang="vi">',
    '<head><title>Test</title><style>.a { color: red; }</style></head>',
    '<body>',
    '  <div class="box">',
    '    <h1>Xin chào</h1>',
    '    <button onclick="if (1 > 0) alert(1)">Bấm</button>',
    '    <svg width="20" height="20">',
    '      <circle cx="10" cy="10" r="8" />',
    '    </svg>',
    '  </div>',
    '  <script>const x = 1 < 2; const s = "<p>fake</p>";</script>',
    '</body>',
    '</html>',
  ].join('\n');

  const res = ganThuocTinhDongHtml(html);

  assert.equal(res.html.split('\n').length, html.split('\n').length);
  assert.match(res.html, /<body data-vc-line="4">/);
  assert.match(res.html, /<div data-vc-line="5" class="box">/);
  assert.match(res.html, /<h1 data-vc-line="6">Xin chào<\/h1>/);
  assert.match(res.html, /<button data-vc-line="7" onclick="if \(1 > 0\) alert\(1\)">Bấm<\/button>/);
  assert.match(res.html, /<svg data-vc-line="8" width="20" height="20">/);
  assert.match(res.html, /<circle data-vc-line="9" cx="10" cy="10" r="8" \/>/);

  // Không gắn vào <head>, <title>, <style>, <script> hay chuỗi giả trong JS
  assert.doesNotMatch(res.html, /<html data-vc-line=/);
  assert.doesNotMatch(res.html, /<head data-vc-line=/);
  assert.doesNotMatch(res.html, /<title data-vc-line=/);
  assert.doesNotMatch(res.html, /<p data-vc-line=/);
  assert.ok(res.taggedCount >= 6);
});

test('ganThuocTinhDongHtml hỗ trợ ánh xạ lineMap ngược sang dòng mã gốc và không gắn trùng', () => {
  const html = [
    '<div data-vc-line="99">Giữ nguyên</div>',
    '<p>Đoạn văn</p>',
  ].join('\n');

  const res = ganThuocTinhDongHtml(html, [10, 42]);
  assert.match(res.html, /<div data-vc-line="99">Giữ nguyên<\/div>/);
  assert.match(res.html, /<p data-vc-line="42">Đoạn văn<\/p>/);
  assert.equal(res.taggedCount, 1);
});

test('ganThuocTinhDongHtml bỏ qua comment HTML nhiều dòng vẫn giữ chính xác số dòng phía dưới', () => {
  const html = [
    '<!--',
    '  <div class="fake">comment</div>',
    '-->',
    '<section>Thật</section>',
  ].join('\n');

  const res = ganThuocTinhDongHtml(html);
  assert.doesNotMatch(res.html, /fake.*data-vc-line/);
  assert.match(res.html, /<section data-vc-line="4">Thật<\/section>/);
});
