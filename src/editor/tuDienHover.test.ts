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

  const yieldInfo = traCuuTooltipTuDien({ word: 'sinh_giá_trị', isInsideTag: false, isAfterColon: false });
  assert.ok(yieldInfo);
  assert.equal(yieldInfo.orig, 'yield');

  const matchInfo = traCuuTooltipTuDien({ word: 'khớp', isInsideTag: false, isAfterColon: false }, true);
  assert.ok(matchInfo);
  assert.equal(matchInfo.orig, 'match');

  const cppPtrInfo = traCuuTooltipTuDien({ word: 'con_trỏ_độc_nhất', isInsideTag: false, isAfterColon: false });
  assert.ok(cppPtrInfo);
  assert.equal(cppPtrInfo.orig, 'unique_ptr');
  assert.ok(cppPtrInfo.note.includes('std::unique_ptr'));
  assert.ok(!cppPtrInfo.note.startsWith('Từ khóa tương ứng với'));

  const rustMapInfo = traCuuTooltipTuDien({ word: 'Bảng_Băm', isInsideTag: false, isAfterColon: false });
  assert.ok(rustMapInfo);
  assert.equal(rustMapInfo.orig, 'HashMap');
  assert.ok(rustMapInfo.category.includes('Kiểu dữ liệu'));

  const goInfo = traCuuTooltipTuDien({ word: 'trì_hoãn', isInsideTag: false, isAfterColon: false });
  assert.ok(goInfo);
  assert.equal(goInfo.orig, 'defer');

  const sqlInfo = traCuuTooltipTuDien({ word: 'sắp_xếp', isInsideTag: false, isAfterColon: false });
  assert.ok(sqlInfo);
  assert.equal(sqlInfo.orig, 'ORDER');

  const shInfo = traCuuTooltipTuDien({ word: 'lọc_mẫu', isInsideTag: false, isAfterColon: false });
  assert.ok(shInfo);
  assert.equal(shInfo.orig, 'grep');

  const kmpInfo = traCuuTooltipTuDien({ word: 'kỳ_vọng', isInsideTag: false, isAfterColon: false });
  assert.ok(kmpInfo);
  assert.equal(kmpInfo.orig, 'expect');
  assert.ok(kmpInfo.note.includes('commonMain'));

  const suspendInfo = traCuuTooltipTuDien({ word: 'tạm_dừng', isInsideTag: false, isAfterColon: false });
  assert.ok(suspendInfo);
  assert.equal(suspendInfo.orig, 'suspend');
});
