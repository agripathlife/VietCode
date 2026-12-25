import assert from 'node:assert/strict';
import test from 'node:test';
import JSZip from 'jszip';
import {
  coChuKyZip,
  gopTepChongTrung,
  nhapDuAnTuZipBuffer,
  nhapTepTuThietBi,
  taoBanDoChuKyTep,
  taoBangDongBoDuAn,
  timTepTrungDuongDan,
  tinhDungLuongByteDuAn,
} from './khoDuAn.ts';
import { chuyenHtmlCssThongMinh, coTheChuyenHtmlCss } from '../transpiler/htmlCssTranspiler.ts';
import {
  chuyenSangTiengViet,
  chuyenVeMaGoc,
  nhanDienNgonNguTuTenFile,
} from '../transpiler/universal/universalEngine.ts';

test('nhapDuAnTuZipBuffer giải nén đúng tệp mã nguồn và tự bỏ qua tệp nhị phân/rác hệ thống', async () => {
  const zip = new JSZip();
  zip.file('web/index.html', '<!doctype html><html><body><h1>Xin chào</h1></body></html>');
  zip.file('web\\style.css', 'body { box-sizing: border-box; margin: 0; }');
  zip.file('__MACOSX/._index.html', 'junk');
  zip.file('.git/HEAD', 'ref: refs/heads/main');
  zip.file('node_modules/pkg/index.js', 'module.exports = 1;');
  zip.file('web/logo.png', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]));
  zip.file('web/fake.txt', new Uint8Array([0x61, 0x00, 0x62]));

  const buf = await zip.generateAsync({ type: 'uint8array' });
  assert.equal(coChuKyZip(buf), true);

  const res = await nhapDuAnTuZipBuffer(buf);
  assert.equal(res.files.length, 2);
  assert.equal(res.skippedBinary, 2);
  assert.equal(res.skippedSystem, 3);
  assert.equal(res.warnings.length, 0);

  const htmlFile = res.files.find((f) => f.name === 'index.html');
  const cssFile = res.files.find((f) => f.name === 'style.css');
  assert.ok(htmlFile);
  assert.ok(cssFile);
  assert.equal(htmlFile.folder, 'web');
  assert.equal(cssFile.folder, 'web');
  assert.equal(htmlFile.content.includes('Xin chào'), true);
});

test('nhapDuAnTuZipBuffer báo lỗi tiếng Việt rõ ràng với file rỗng hoặc không phải ZIP', async () => {
  await assert.rejects(() => nhapDuAnTuZipBuffer(new Uint8Array([])), /rỗng/);
  await assert.rejects(
    () => nhapDuAnTuZipBuffer(new TextEncoder().encode('day khong phai file zip')),
    /không phải định dạng ZIP/
  );
});

test('nhapTepTuThietBi nhận cùng lúc cả tệp lẻ (.html, .css) lẫn file .zip', async () => {
  const zip = new JSZip();
  zip.file('app.py', 'print("hi")');
  const zipBytes = await zip.generateAsync({ type: 'arraybuffer' });

  const files = [
    new File(['<div class="box">Chào</div>'], 'trang.html', { type: 'text/html' }),
    new File(['body { color: #fff; }'], 'giao_dien.css', { type: 'text/css' }),
    new File([zipBytes], 'du_an.zip', { type: 'application/zip' }),
    new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00])], 'anh.png', { type: 'image/png' }),
  ];

  const res = await nhapTepTuThietBi(files);
  assert.equal(res.files.length, 3);
  assert.equal(res.skippedBinary, 1);
  assert.deepEqual(
    res.files.map((f) => f.name).sort(),
    ['app.py', 'giao_dien.css', 'trang.html']
  );
});

test('Tệp .css hỗ trợ nhận diện, song ánh 1-1 và chuyển đổi thông minh HTML/CSS', () => {
  assert.equal(nhanDienNgonNguTuTenFile('style.css'), 'css');
  assert.equal(coTheChuyenHtmlCss('style.css', 'body { margin: 0; }'), true);
  assert.equal(coTheChuyenHtmlCss('ghi_chu.vn', 'hằng a = 1;'), false);

  const css = 'body {\n  box-sizing: border-box;\n  margin: 0;\n  background: #0f172a;\n}';
  const vi = chuyenSangTiengViet(css, 'css');
  assert.ok(vi.code.includes('nội_dung_web {'));
  assert.ok(vi.code.includes('cách_tính_khung: tính_cả_viền;'));
  assert.ok(vi.code.includes('lề_ngoài: 0;'));
  assert.equal(chuyenVeMaGoc(vi.code, 'css').code, css);

  const smartVi = chuyenHtmlCssThongMinh(css, 'kieu.css.vn', 'to-vi');
  assert.ok(smartVi.replacedCount >= 4);
  assert.equal(chuyenHtmlCssThongMinh(smartVi.code, 'kieu.css.vn', 'to-orig').code, css);
});

test('taoBangDongBoDuAn chỉ ghi tệp mới/đã sửa và xóa tệp không còn tồn tại', () => {
  const f1 = { id: '1', name: 'a.vn', folder: '', content: 'xin chào', targetLang: 'javascript' as const, updatedAt: 100 };
  const f2 = { id: '2', name: 'b.vn', folder: '', content: 'giữ nguyên', targetLang: 'javascript' as const, updatedAt: 100 };
  const prev = taoBanDoChuKyTep([f1, f2]);

  const f1Edited = { ...f1, content: 'đã sửa', updatedAt: 200 };
  const f3Added = { id: '3', name: 'c.vn', folder: 'src', content: 'mới', targetLang: 'python' as const, updatedAt: 200 };
  const diff = taoBangDongBoDuAn(prev, [f1Edited, f3Added]);

  assert.deepEqual(diff.toPut.map((f) => f.id), ['1', '3']);
  assert.deepEqual(diff.toDelete, ['2']);
  assert.deepEqual(diff.nextIds, ['1', '3']);
});

test('tinhDungLuongByteDuAn tính đúng byte UTF-8 tiếng Việt có dấu', () => {
  const bytes = tinhDungLuongByteDuAn([{ content: 'Việt' }]);
  assert.equal(bytes, new TextEncoder().encode('Việt').byteLength);
  assert.ok(bytes > 4);
});

test('taoBangDongBoDuAn phát hiện nội dung đổi cùng độ dài và metadata githubMeta', () => {
  const f1 = {
    id: '1',
    name: 'app.ts',
    folder: 'repo',
    content: 'const a = 1;',
    targetLang: 'javascript' as const,
    origin: 'universal' as const,
    universalLang: 'typescript' as const,
    updatedAt: 100,
  };
  const prev = taoBanDoChuKyTep([f1]);
  const f1SameLen = { ...f1, content: 'const a = 2;' };
  assert.deepEqual(
    taoBangDongBoDuAn(prev, [f1SameLen]).toPut.map((f) => f.id),
    ['1']
  );

  const f1Meta = {
    ...f1,
    githubMeta: { owner: 'u', repo: 'r', branch: 'main', path: 'app.ts' },
  };
  assert.deepEqual(
    taoBangDongBoDuAn(prev, [f1Meta]).toPut.map((f) => f.id),
    ['1']
  );
});

test('timTepTrungDuongDan và gopTepChongTrung xử lý đúng cả 3 chiến lược overwrite/skip/copy', () => {
  const existing = [
    { id: 'e1', name: 'main.js', folder: 'demo', content: 'old', targetLang: 'javascript' as const, updatedAt: 1 },
  ];
  const incoming = [
    { id: 'i1', name: 'main.js', folder: 'demo', content: 'new', targetLang: 'javascript' as const, updatedAt: 2 },
    { id: 'i2', name: 'util.js', folder: 'demo', content: 'util', targetLang: 'javascript' as const, updatedAt: 2 },
  ];

  assert.deepEqual(timTepTrungDuongDan(existing, incoming), ['demo/main.js']);

  const over = gopTepChongTrung(existing, incoming, 'overwrite');
  assert.equal(over.nextFiles.length, 2);
  assert.equal(over.nextFiles[0].id, 'e1');
  assert.equal(over.nextFiles[0].content, 'new');
  assert.equal(over.overwrittenCount, 1);
  assert.equal(over.addedCount, 1);

  const skipped = gopTepChongTrung(existing, incoming, 'skip');
  assert.equal(skipped.nextFiles.length, 2);
  assert.equal(skipped.nextFiles[0].content, 'old');
  assert.equal(skipped.skippedCount, 1);
  assert.equal(skipped.addedCount, 1);

  const copied = gopTepChongTrung(existing, incoming, 'copy');
  assert.equal(copied.nextFiles.length, 3);
  assert.equal(copied.nextFiles[1].name, 'main (1).js');
  assert.equal(copied.copiedCount, 1);
  assert.equal(copied.addedCount, 1);
});

test('taoBangDongBoDuAn với danh sách rỗng sẽ xóa toàn bộ tệp cũ để tải dự án mới', () => {
  const f1 = { id: 'a1', name: 'index.html', folder: 'web', content: '<p>1</p>', targetLang: 'html' as const, updatedAt: 100 };
  const f2 = { id: 'a2', name: 'style.css', folder: 'web', content: 'body{}', targetLang: 'html' as const, updatedAt: 100 };
  const prev = taoBanDoChuKyTep([f1, f2]);

  const diff = taoBangDongBoDuAn(prev, []);
  assert.deepEqual(diff.toPut, []);
  assert.deepEqual(diff.toDelete.sort(), ['a1', 'a2']);
  assert.deepEqual(diff.nextIds, []);
});


