import assert from 'node:assert/strict';
import test from 'node:test';
import {
  dinhDangTooltipMaGocMarkdown,
  dinhDangTooltipMarkdown,
  tachBieuThucCham,
  tachTuKhoaTaiViTri,
  traCuuTooltipTuDien,
  traCuuTooltipTuDienMaGoc,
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

test('traCuuTooltipTuDienMaGoc tra cứu ngược sang giải thích tiếng Việt cho 12 ngôn ngữ', () => {
  const divInfo = traCuuTooltipTuDienMaGoc(
    { word: 'div', isInsideTag: true, isAfterColon: false },
    'html'
  );
  assert.ok(divInfo);
  assert.equal(divInfo.orig, '<div>');
  assert.equal(divInfo.vi, '<khối>');
  assert.ok(divInfo.note.length > 0);

  const classAttr = traCuuTooltipTuDienMaGoc(
    { word: 'class', isInsideTag: false, isAfterColon: false },
    'html'
  );
  assert.ok(classAttr);
  assert.equal(classAttr.orig, 'class');

  const cssProp = traCuuTooltipTuDienMaGoc(
    { word: 'display', isInsideTag: false, isAfterColon: false },
    'css'
  );
  assert.ok(cssProp);
  assert.equal(cssProp.orig, 'display');
  assert.ok(cssProp.category.includes('CSS'));

  const cssPseudo = traCuuTooltipTuDienMaGoc(
    { word: 'hover', isInsideTag: false, isAfterColon: true },
    'css'
  );
  assert.ok(cssPseudo);
  assert.equal(cssPseudo.orig, ':hover');

  const cssVal = traCuuTooltipTuDienMaGoc(
    { word: 'flex', isInsideTag: false, isAfterColon: false },
    'css'
  );
  assert.ok(cssVal);
  assert.equal(cssVal.orig, 'flex');

  const jsFn = traCuuTooltipTuDienMaGoc(
    { word: 'function', isInsideTag: false, isAfterColon: false },
    'javascript'
  );
  assert.ok(jsFn);
  assert.equal(jsFn.vi, 'hàm');

  const tsConst = traCuuTooltipTuDienMaGoc(
    { word: 'const', isInsideTag: false, isAfterColon: false },
    'typescript'
  );
  assert.ok(tsConst);
  assert.equal(tsConst.vi, 'hằng');

  const tsKeyof = traCuuTooltipTuDienMaGoc(
    { word: 'keyof', isInsideTag: false, isAfterColon: false },
    'typescript'
  );
  assert.ok(tsKeyof);
  assert.equal(tsKeyof.vi, 'khóa_của');

  const tsSatisfies = traCuuTooltipTuDienMaGoc(
    { word: 'satisfies', isInsideTag: false, isAfterColon: false },
    'typescript'
  );
  assert.ok(tsSatisfies);
  assert.equal(tsSatisfies.vi, 'thỏa_mãn');

  const tsUnknown = traCuuTooltipTuDienMaGoc(
    { word: 'unknown', isInsideTag: false, isAfterColon: false },
    'typescript'
  );
  assert.ok(tsUnknown);
  assert.equal(tsUnknown.vi, 'chưa_rõ');

  const tsRecord = traCuuTooltipTuDienMaGoc(
    { word: 'Record', isInsideTag: false, isAfterColon: false },
    'typescript'
  );
  assert.ok(tsRecord);
  assert.equal(tsRecord.vi, 'Bản_Ghi');

  const tsLog = traCuuTooltipTuDienMaGoc(
    { word: 'log', isInsideTag: false, isAfterColon: false, dottedWord: 'console.log' },
    'typescript'
  );
  assert.ok(tsLog);
  assert.equal(tsLog.vi, 'in_ra');

  const dotted = tachBieuThucCham('  console.log("hi");', 11);
  assert.equal(dotted, 'console.log');
  const jsLog = traCuuTooltipTuDienMaGoc(
    { word: 'log', isInsideTag: false, isAfterColon: false, dottedWord: dotted },
    'javascript'
  );
  assert.ok(jsLog);
  assert.equal(jsLog.orig, 'console.log');
  assert.equal(jsLog.vi, 'in_ra');

  const pyDef = traCuuTooltipTuDienMaGoc(
    { word: 'def', isInsideTag: false, isAfterColon: false },
    'python'
  );
  assert.ok(pyDef);
  assert.equal(pyDef.vi, 'hàm');

  const rustFn = traCuuTooltipTuDienMaGoc(
    { word: 'fn', isInsideTag: false, isAfterColon: false },
    'rust'
  );
  assert.ok(rustFn);
  assert.equal(rustFn.vi, 'hàm');

  const cppPtr = traCuuTooltipTuDienMaGoc(
    { word: 'unique_ptr', isInsideTag: false, isAfterColon: false },
    'cpp'
  );
  assert.ok(cppPtr);
  assert.equal(cppPtr.vi, 'con_trỏ_độc_nhất');

  const cppFallbackC = traCuuTooltipTuDienMaGoc(
    { word: 'int', isInsideTag: false, isAfterColon: false },
    'cpp'
  );
  assert.ok(cppFallbackC);
  assert.equal(cppFallbackC.orig, 'int');

  const sqlUpper = traCuuTooltipTuDienMaGoc(
    { word: 'SELECT', isInsideTag: false, isAfterColon: false },
    'sql'
  );
  const sqlLower = traCuuTooltipTuDienMaGoc(
    { word: 'select', isInsideTag: false, isAfterColon: false },
    'sql'
  );
  assert.ok(sqlUpper);
  assert.ok(sqlLower);
  assert.equal(sqlUpper.vi, sqlLower.vi);

  const goDefer = traCuuTooltipTuDienMaGoc(
    { word: 'defer', isInsideTag: false, isAfterColon: false },
    'go'
  );
  assert.ok(goDefer);
  assert.equal(goDefer.vi, 'trì_hoãn');

  const shGrep = traCuuTooltipTuDienMaGoc(
    { word: 'grep', isInsideTag: false, isAfterColon: false },
    'shell'
  );
  assert.ok(shGrep);
  assert.equal(shGrep.vi, 'lọc_mẫu');

  const ktExpect = traCuuTooltipTuDienMaGoc(
    { word: 'expect', isInsideTag: false, isAfterColon: false },
    'kotlin'
  );
  assert.ok(ktExpect);
  assert.equal(ktExpect.vi, 'kỳ_vọng');

  const ktSuspend = traCuuTooltipTuDienMaGoc(
    { word: 'suspend', isInsideTag: false, isAfterColon: false },
    'kotlin'
  );
  assert.ok(ktSuspend);
  assert.equal(ktSuspend.vi, 'tạm_dừng');

  // Biến tùy ý không có trong từ điển phải trả về null
  assert.equal(
    traCuuTooltipTuDienMaGoc(
      { word: 'tenBienRiengCuaNguoiDung', isInsideTag: false, isAfterColon: false },
      'javascript'
    ),
    null
  );

  // Định dạng Markdown hiển thị mã gốc trước → nghĩa tiếng Việt
  const md = dinhDangTooltipMaGocMarkdown(divInfo);
  assert.ok(md.startsWith('**`<div>`** → `<khối>`'));
  assert.ok(md.includes('Ví dụ:'));
});
