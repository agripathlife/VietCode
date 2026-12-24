import test from 'node:test';
import assert from 'node:assert/strict';
import type { ProjectFile } from '../types';
import { boDauTiengViet, locTepMoNhanh, timKiemTrongDuAn } from './timKiemDuAn';

const MAU_TEP: ProjectFile[] = [
  {
    id: '1',
    name: 'chinh.vn',
    folder: '',
    content: 'hằng lời_chào = "Xin chào VietCode";\nin_ra(lời_chào);',
    targetLang: 'javascript',
    updatedAt: 10,
  },
  {
    id: '2',
    name: 'giao_dien.html.vn',
    folder: 'web',
    content: '<tiêu_đề>Trang chủ</tiêu_đề>\n<p>Xin chào bạn</p>',
    targetLang: 'html',
    updatedAt: 30,
  },
  {
    id: '3',
    name: 'tinh_toan.py.vn',
    folder: 'scripts',
    content: 'định_nghĩa tinh_tong(a, b):\n    trả_về a + b\nin_ra(tinh_tong(2, 3))',
    targetLang: 'python',
    updatedAt: 20,
  },
];

test('boDauTiengViet chuyển chuẩn ký tự có dấu và đ/Đ', () => {
  assert.equal(boDauTiengViet('Đường dẫn Tiếng Việt'), 'duong dan tieng viet');
});

test('locTepMoNhanh xếp hạng theo mới nhất khi rỗng và lọc thông minh theo tên/đường dẫn', () => {
  const all = locTepMoNhanh(MAU_TEP, '');
  assert.deepEqual(
    all.map((r) => r.file.id),
    ['2', '3', '1']
  );

  const byPrefix = locTepMoNhanh(MAU_TEP, 'chinh');
  assert.equal(byPrefix[0]?.file.name, 'chinh.vn');

  const byFuzzy = locTepMoNhanh(MAU_TEP, 'tt.py');
  assert.equal(byFuzzy[0]?.file.name, 'tinh_toan.py.vn');

  const byFolder = locTepMoNhanh(MAU_TEP, 'web/giao');
  assert.equal(byFolder[0]?.file.name, 'giao_dien.html.vn');

  const bySpace = locTepMoNhanh(MAU_TEP, 'giao dien');
  assert.equal(bySpace[0]?.file.name, 'giao_dien.html.vn');
});

test('timKiemTrongDuAn trả về đúng nhóm tệp, số dòng và tôn trọng caseSensitive', () => {
  const ci = timKiemTrongDuAn(MAU_TEP, 'xin chào');
  assert.equal(ci.totalMatches, 2);
  assert.equal(ci.groups.length, 2);
  assert.equal(ci.groups[0].matches[0].line, 1);
  assert.equal(ci.groups[1].matches[0].line, 2);

  const cs = timKiemTrongDuAn(MAU_TEP, 'xin chào', { caseSensitive: true });
  assert.equal(cs.totalMatches, 0);

  const custom = timKiemTrongDuAn(MAU_TEP, 'MÃ_HIỂN_THỊ', {
    getContent: (f) => (f.id === '1' ? 'dòng 1\ndòng 2 MÃ_HIỂN_THỊ' : f.content),
  });
  assert.equal(custom.totalMatches, 1);
  assert.equal(custom.groups[0].matches[0].line, 2);
});
