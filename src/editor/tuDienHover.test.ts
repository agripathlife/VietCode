import assert from 'node:assert/strict';
import test from 'node:test';
import {
  dinhDangTooltipMarkdown,
  tachTuKhoaTaiViTri,
  traCuuTooltipTuDien,
} from './tuDienHover';

test('tachTuKhoaTaiViTri tách đúng thẻ HTML, pseudo CSS và từ khóa tiếng Việt có dấu', () => {
  const htmlLine = '  <đầu_trang><nút khi_bấm="chạy()">OK</nút>';
  const tagToken = tachTuKhoaTaiViTri(htmlLine, 6);
  assert.ok(tagToken);
  assert.equal(tagToken.word, 'đầu_trang');
  assert.equal(tagToken.isInsideTag, true);

  const attrToken = tachTuKhoaTaiViTri(htmlLine, 21);
  assert.ok(attrToken);
  assert.equal(attrToken.word, 'khi_bấm');
  assert.equal(attrToken.isInsideTag, false);

  const cssLine = '.nut:di_chuột { nền: #fff; }';
  const pseudoToken = tachTuKhoaTaiViTri(cssLine, 8);
  assert.ok(pseudoToken);
  assert.equal(pseudoToken.word, 'di_chuột');
  assert.equal(pseudoToken.isAfterColon, true);
});

test('traCuuTooltipTuDien tự lấy đúng nghĩa, từ khóa gốc và ví dụ từ từ điển có sẵn', () => {
  const divInfo = traCuuTooltipTuDien({ word: 'khối', isInsideTag: true, isAfterColon: false });
  assert.ok(divInfo);
  assert.equal(divInfo.vi, '<khối>');
  assert.equal(divInfo.orig, '<div>');
  assert.ok(divInfo.note.length > 0);
  assert.ok(divInfo.example.includes('<khối>'));

  const varInfo = traCuuTooltipTuDien({ word: 'biến', isInsideTag: false, isAfterColon: false });
  assert.ok(varInfo);
  assert.equal(varInfo.orig, 'let');

  const queryInfo = traCuuTooltipTuDien({
    word: 'chọn_phần_tử',
    isInsideTag: false,
    isAfterColon: false,
  });
  assert.ok(queryInfo);
  assert.equal(queryInfo.orig, 'document.querySelector');

  const pyFn = traCuuTooltipTuDien({ word: 'hàm', isInsideTag: false, isAfterColon: false }, true);
  assert.ok(pyFn);
  assert.equal(pyFn.orig, 'def');

  const md = dinhDangTooltipMarkdown(divInfo);
  assert.ok(md.includes('`<khối>`'));
  assert.ok(md.includes('`<div>`'));
  assert.ok(md.includes('Ví dụ:'));
});
