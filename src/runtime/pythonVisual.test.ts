import assert from 'node:assert/strict';
import test from 'node:test';
import pythonTooltips from '../editor/pythonTooltips.json';
import {
  traCuuTooltipTuDien,
  traCuuTooltipTuDienMaGoc,
} from '../editor/tuDienHover';
import { taoMauPythonMoRong } from '../data/mauPythonMoRong';
import {
  chuyenSangTiengViet,
  chuyenVeMaGoc,
} from '../transpiler/universal/universalEngine';
import {
  chuanHoaPythonVisual,
  lamSachMauSvg,
  MAX_PYTHON_VISUAL_ITEMS,
} from './pythonVisualSchema';

test('pythonTooltips.json đầy đủ trường, không trùng orig và tra được ở cả 2 chế độ', () => {
  const seen = new Set<string>();
  assert.ok(pythonTooltips.length >= 60);

  for (const item of pythonTooltips) {
    assert.equal(seen.has(item.orig), false, `Trùng orig trong pythonTooltips.json: ${item.orig}`);
    seen.add(item.orig);
    assert.ok(item.vi.trim().length > 0);
    assert.ok(item.group.trim().length > 0);
    assert.ok(item.note.trim().length > 0);
    assert.ok(item.exampleOrig.trim().length > 0);
    assert.ok(item.exampleVi.trim().length > 0);
  }

  // Mã gốc Python (ưu tiên dottedWord cho các hàm có dấu chấm như math.sqrt, re.match)
  assert.equal(
    traCuuTooltipTuDienMaGoc({ word: 'math', isInsideTag: false, isAfterColon: false }, 'python')?.vi,
    'toán_học'
  );
  assert.equal(
    traCuuTooltipTuDienMaGoc(
      { word: 'sqrt', dottedWord: 'math.sqrt', isInsideTag: false, isAfterColon: false },
      'python'
    )?.vi,
    'căn_bậc_hai'
  );
  assert.equal(
    traCuuTooltipTuDienMaGoc(
      { word: 'match', dottedWord: 're.match', isInsideTag: false, isAfterColon: false },
      'python'
    )?.vi,
    'khớp_từ_đầu_chuỗi'
  );
  assert.equal(
    traCuuTooltipTuDienMaGoc({ word: 'append', isInsideTag: false, isAfterColon: false }, 'python')?.vi,
    'thêm_vào_cuối'
  );
  assert.equal(
    traCuuTooltipTuDienMaGoc({ word: 'Counter', isInsideTag: false, isAfterColon: false }, 'python')?.vi,
    'bộ_đếm_tần_suất'
  );
  assert.equal(
    traCuuTooltipTuDienMaGoc({ word: 'Rua', isInsideTag: false, isAfterColon: false }, 'python')?.vi,
    'bút_rùa'
  );

  // Chế độ tiếng Việt Python cũng tra được stdlib và API ve_hinh
  assert.equal(
    traCuuTooltipTuDien(
      { word: 've_cot', dottedWord: 've_hinh.ve_cot', isInsideTag: false, isAfterColon: false },
      true
    )?.vi,
    'vẽ_biểu_đồ_cột'
  );
  assert.equal(
    traCuuTooltipTuDien({ word: 'items', isInsideTag: false, isAfterColon: false }, true)?.vi,
    'cặp_khóa_giá_trị'
  );
});

test('chuanHoaPythonVisual lọc màu nguy hiểm, bỏ phần tử lỗi NaN và giới hạn số lượng', () => {
  assert.equal(chuanHoaPythonVisual(null), null);
  assert.equal(chuanHoaPythonVisual('bad'), null);

  assert.equal(lamSachMauSvg('#38bdf8', '#fff'), '#38bdf8');
  assert.equal(lamSachMauSvg('rgba(56, 189, 248, 0.5)', '#fff'), 'rgba(56, 189, 248, 0.5)');
  assert.equal(lamSachMauSvg('url(javascript:alert(1))', '#000'), '#000');
  assert.equal(lamSachMauSvg('#fff; background:red', '#000'), '#000');

  const scene = chuanHoaPythonVisual({
    width: 99999,
    height: 10,
    bg: 'url(evil)',
    title: 'Biểu đồ\nkiểm thử',
    items: [
      { type: 'circle', cx: 100, cy: 100, r: 20, fill: '#22d3ee' },
      { type: 'line', x1: NaN, y1: 0, x2: 10, y2: 10, stroke: '#fff' },
      { type: 'polyline', points: [[10, 10]], stroke: '#fff' }, // dưới 2 điểm -> loại
      {
        type: 'polyline',
        points: [
          [0, 0],
          [100, 100],
        ],
        stroke: '#34d399',
        strokeWidth: 2,
      },
      { type: 'text', x: 50, y: 20, text: '<script>ok</script>', fill: '#f8fafc', fontSize: 12 },
    ],
  });

  assert.ok(scene);
  assert.equal(scene.width, 1600);
  assert.equal(scene.height, 60);
  assert.equal(scene.bg, '#0f172a');
  assert.equal(scene.title, 'Biểu đồkiểm thử');
  assert.equal(scene.items.length, 3);
  assert.equal(scene.items[0].type, 'circle');
  assert.equal(scene.items[1].type, 'polyline');
  assert.equal(scene.items[2].type, 'text');

  const manyItems = Array.from({ length: MAX_PYTHON_VISUAL_ITEMS + 150 }, (_, i) => ({
    type: 'circle',
    cx: i,
    cy: i,
    r: 2,
    fill: '#38bdf8',
  }));
  const capped = chuanHoaPythonVisual({ width: 480, height: 320, bg: '#0f172a', items: manyItems });
  assert.ok(capped);
  assert.equal(capped.items.length, MAX_PYTHON_VISUAL_ITEMS);
});

test('3 tệp mẫu python_thuc_hanh chuyển đổi 2 chiều Tiếng Việt ↔ Mã gốc hoàn hảo 1-1', () => {
  const samples = taoMauPythonMoRong();
  assert.equal(samples.length, 3);
  assert.deepEqual(
    samples.map((s) => s.name),
    ['thong_ke_stdlib.py', 'hoa_van_rua.py', 'bieu_do_python.py']
  );

  for (const sample of samples) {
    assert.equal(sample.folder, 'python_thuc_hanh');
    assert.equal(sample.targetLang, 'python');
    assert.equal(sample.universalLang, 'python');
    assert.equal(sample.origin, 'universal');

    const toVi = chuyenSangTiengViet(sample.content, 'python');
    const roundTrip = chuyenVeMaGoc(toVi.code, 'python');
    assert.equal(
      roundTrip.code,
      sample.content,
      `Chuyển đổi 2 chiều bị lệch ở tệp mẫu ${sample.name}`
    );
  }
});
