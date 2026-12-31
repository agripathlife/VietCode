import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  coPackTrucQuan,
  DANH_SACH_GOI_HOC_TAP,
  layBanDoAnhXaPack,
  layPackTheoId,
  layRuntimePackJs,
  tachDanhSachPackTuMa,
} from './packRegistry';
import { chuyenSangTiengViet, chuyenVeMaGoc, layProfileNgonNgu } from '../transpiler/universal/universalEngine';
import { transpileVietnamese } from '../transpiler/transpiler';
import { traCuuTooltipPack } from '../editor/tuDienHover';
import { bienDichTypeScriptSangJs } from '../runtime/bienDichTypeScript';
import { taoMauGoiHocTap } from '../data/mauGoiHocTap';
import { chuanHoaKhoaTepMau, taoDanhMucMau, taoToanBoTepMau } from '../data/danhMucMau';
import { taoSrcDocHtml, taoSrcDocJavaScript } from '../runtime/taoSrcDoc';

test('tất cả gói học tập (canvas_audio, p5, tone, chart, kaplay, three): song ánh 1-1 và không va chạm lõi JS/TS', () => {
  assert.ok(DANH_SACH_GOI_HOC_TAP.length >= 6);
  const coreTsOrig = new Set(layProfileNgonNgu('typescript').keywords.map((k) => k.orig));
  const coreTsVi = new Set(layProfileNgonNgu('typescript').keywords.map((k) => k.vi));

  for (const pack of DANH_SACH_GOI_HOC_TAP) {
    assert.ok(pack.keywords.length >= 15, `Gói ${pack.id} quá ít từ khóa`);
    const origSet = new Set<string>();
    const viSet = new Set<string>();

    for (const kw of pack.keywords) {
      assert.ok(kw.orig.trim().length > 0);
      assert.ok(kw.vi.trim().length > 0);
      assert.ok(kw.group.trim().length > 0);
      assert.ok(kw.note.trim().length > 0);
      assert.equal(origSet.has(kw.orig), false, `Trùng orig trong ${pack.id}: ${kw.orig}`);
      assert.equal(viSet.has(kw.vi), false, `Trùng vi trong ${pack.id}: ${kw.vi}`);
      assert.equal(coreTsOrig.has(kw.orig), false, `Va chạm orig với lõi JS/TS (${pack.id}): ${kw.orig}`);
      assert.equal(coreTsVi.has(kw.vi), false, `Va chạm vi với lõi JS/TS (${pack.id}): ${kw.vi}`);
      origSet.add(kw.orig);
      viSet.add(kw.vi);
    }

    if (pack.isLazyLib) {
      assert.ok(pack.libPath, `Gói lazy ${pack.id} thiếu libPath`);
      const diskPath = path.resolve(process.cwd(), 'public', pack.libPath!.replace(/^\.\//, ''));
      assert.equal(fs.existsSync(diskPath), true, `Thiếu tệp cục bộ cho gói ${pack.id}: ${diskPath}`);
    }
  }
});

test('tachDanhSachPackTuMa nhận diện canvas_audio, p5, tone, chart, kaplay, three và bỏ qua gói lạ', () => {
  assert.deepEqual(tachDanhSachPackTuMa('// @pack: canvas_audio\ncreateCanvas(400, 300);'), ['canvas_audio']);
  assert.deepEqual(tachDanhSachPackTuMa('// @pack: p5, tone, unknown_pack, p5'), ['p5', 'tone']);
  assert.deepEqual(tachDanhSachPackTuMa('// @pack: chart, kaplay, three'), ['chart', 'kaplay', 'three']);
  assert.deepEqual(tachDanhSachPackTuMa('/* @pack: canvas_audio, unknown_pack, canvas_audio */'), ['canvas_audio']);
  assert.deepEqual(tachDanhSachPackTuMa('<!-- @pack: canvas_audio -->'), ['canvas_audio']);
  assert.deepEqual(tachDanhSachPackTuMa('console.log("hello");'), []);
  assert.equal(coPackTrucQuan(['canvas_audio']), true);
  assert.equal(coPackTrucQuan(['p5']), true);
  assert.equal(coPackTrucQuan(['tone']), true);
  assert.equal(coPackTrucQuan(['chart']), true);
  assert.equal(coPackTrucQuan(['kaplay']), true);
  assert.equal(coPackTrucQuan(['three']), true);
  assert.equal(coPackTrucQuan([]), false);
});

test('runtime canvas_audio (kèm playPianoNote) hợp lệ cú pháp JS và srcDoc p5/tone tiêm đúng', () => {
  const runtimeJs = layRuntimePackJs(['canvas_audio']);
  assert.ok(runtimeJs.includes('playPianoNote'));
  assert.ok(runtimeJs.includes('createConvolver'));
  assert.doesNotThrow(() => new Function(runtimeJs));

  const jsDoc = taoSrcDocJavaScript('createCanvas(320, 200);', 'r1', { packIds: ['canvas_audio'] });
  assert.ok(jsDoc.includes('id="vc-stage"'));
  assert.ok(jsDoc.includes('data-vc-pack="1"'));

  const p5Doc = taoSrcDocJavaScript('function setup() { createCanvas(200, 200); }', 'r-p5', {
    packIds: ['p5'],
    externalPackScripts: { p5: 'window.p5 = function() {};' },
  });
  assert.ok(p5Doc.includes('data-vc-pack="p5"'));
  assert.ok(p5Doc.includes('window.setup = setup'));
  assert.ok(p5Doc.includes('id="vc-stage"'));

  const toneDoc = taoSrcDocJavaScript('console.log(1);', 'r-tone', {
    packIds: ['tone'],
    externalPackScripts: { tone: 'window.Tone = {};' },
  });
  assert.ok(toneDoc.includes('data-vc-pack="tone"'));
  assert.ok(toneDoc.includes('data-vc-tone-unlock="1"'));
  assert.ok(toneDoc.includes('touchend'));

  const htmlDoc = taoSrcDocHtml('<!doctype html><html><head></head><body><h1>Hi</h1></body></html>', 'r2', {
    packIds: ['canvas_audio'],
  });
  assert.ok(htmlDoc.includes('data-vc-pack="1"'));
  assert.equal(htmlDoc.split('\n').length, 1);
});

test('toàn bộ 10 mẫu Chặng 1–4 (bóng nảy TS, piano Tone.js, p5, Tone, Chart.js, Kaplay, Three.js) dịch & biên dịch sạch', () => {
  const samples = taoMauGoiHocTap();
  assert.equal(samples.length, 10);

  const bongNay = samples.find((f) => f.name === 'bong_nay.ts');
  assert.ok(bongNay);
  const toVi = chuyenSangTiengViet(bongNay.content, 'typescript');
  assert.ok(toVi.code.includes('tạo_khung_vẽ(W, H)'));
  assert.ok(toVi.code.includes('phát_phím_đàn('));
  assert.equal(chuyenVeMaGoc(toVi.code, 'typescript').code, bongNay.content);
  assert.equal(bienDichTypeScriptSangJs(bongNay.content).ok, true);

  const piano = samples.find((f) => f.name === 'dan_piano.js.vn');
  assert.ok(piano);
  assert.deepEqual(tachDanhSachPackTuMa(piano.content), ['canvas_audio', 'tone']);
  const pianoJs = transpileVietnamese(piano.content, 'javascript', 'khong_dau');
  assert.ok(pianoJs.code.includes('createCanvas(RONG, CAO)'));
  assert.equal(pianoJs.code.includes('new Tone.PolySynth('), false);
  assert.ok(pianoJs.code.includes('tao_nhom_giong('));
  assert.ok(pianoJs.code.includes('new Tone.Synth('));
  assert.ok(pianoJs.code.includes('new Tone.FMSynth('));
  assert.ok(pianoJs.code.includes('new Tone.AMSynth('));
  assert.ok(pianoJs.code.includes('new Tone.Reverb('));
  assert.ok(pianoJs.code.includes('new Tone.Compressor('));
  assert.ok(pianoJs.code.includes('triggerAttackRelease('));
  assert.ok(pianoJs.code.includes('break;'));
  assert.equal(pianoJs.code.includes('thoat'), false);
  assert.ok(pianoJs.code.includes('noteToFreq(not_nhac)'));
  assert.ok(pianoJs.code.includes('phim_den'));
  assert.doesNotThrow(() => new Function(pianoJs.code));

  const p5Sample = samples.find((f) => f.name === 'song_am_p5.js');
  assert.ok(p5Sample);
  const p5Vi = chuyenSangTiengViet(p5Sample.content, 'javascript');
  assert.ok(p5Vi.code.includes('khởi_động_vẽ()'));
  assert.ok(p5Vi.code.includes('vẽ_khung_hình()'));
  assert.ok(p5Vi.code.includes('tạo_khung_vẽ(560, 340)'));
  assert.equal(chuyenVeMaGoc(p5Vi.code, 'javascript').code, p5Sample.content);

  const toneSample = samples.find((f) => f.name === 'synth_tone.ts');
  assert.ok(toneSample);
  const toneVi = chuyenSangTiengViet(toneSample.content, 'typescript');
  assert.ok(toneVi.code.includes('Âm_Nhạc.Reverb'));
  assert.equal(chuyenVeMaGoc(toneVi.code, 'typescript').code, toneSample.content);
  assert.equal(bienDichTypeScriptSangJs(toneSample.content).ok, true);

  const chartSample = samples.find((f) => f.name === 'bieu_do_chart.js');
  assert.ok(chartSample);
  assert.doesNotThrow(() => new Function(chartSample.content));
  const chartVi = chuyenSangTiengViet(chartSample.content, 'javascript');
  assert.ok(chartVi.code.includes('mới Biểu_Đồ(canvas'));
  assert.ok(chartVi.code.includes('currentChart.destroy()'));
  assert.equal(chuyenVeMaGoc(chartVi.code, 'javascript').code, chartSample.content);

  const kaplaySample = samples.find((f) => f.name === 'game_kaplay.js');
  assert.ok(kaplaySample);
  assert.doesNotThrow(() => new Function(kaplaySample.content));
  const kaplayVi = chuyenSangTiengViet(kaplaySample.content, 'javascript');
  assert.ok(kaplayVi.code.includes('khởi_tạo_game('));
  assert.ok(kaplayVi.code.includes('vùng_va_chạm()'));
  assert.ok(kaplayVi.code.includes('xóa_đối_tượng(star)'));
  assert.equal(chuyenVeMaGoc(kaplayVi.code, 'javascript').code, kaplaySample.content);

  const threeSample = samples.find((f) => f.name === 'canh_3d_three.ts');
  assert.ok(threeSample);
  assert.deepEqual(tachDanhSachPackTuMa(threeSample.content), ['three']);
  assert.ok(threeSample.content.includes('Trái Đất'));
  assert.ok(threeSample.content.includes('emissiveMap: earthEmissiveTex'));
  assert.ok(threeSample.content.includes('Sao Thổ'));
  const threeVi = chuyenSangTiengViet(threeSample.content, 'typescript');
  assert.ok(threeVi.code.includes('Đồ_Họa_3D.WebGLRenderer'));
  assert.ok(threeVi.code.includes('Đồ_Họa_3D.OrbitControls'));
  assert.equal(chuyenVeMaGoc(threeVi.code, 'typescript').code, threeSample.content);
  assert.equal(bienDichTypeScriptSangJs(threeSample.content).ok, true);
});

test('traCuuTooltipPack hỗ trợ đầy đủ canvas_audio, p5, tone, chart, kaplay và three ở cả 2 chế độ', () => {
  assert.equal(traCuuTooltipPack('phát_phím_đàn', ['canvas_audio'], 'vi')?.orig, 'playPianoNote');
  assert.equal(traCuuTooltipPack('playPianoNote', ['canvas_audio'], 'goc')?.vi, 'phát_phím_đàn');

  assert.equal(traCuuTooltipPack('tô_nền', ['p5'], 'vi')?.orig, 'background');
  assert.equal(traCuuTooltipPack('background', ['p5'], 'goc')?.vi, 'tô_nền');

  assert.equal(traCuuTooltipPack('Vang_Phòng', ['tone'], 'vi')?.orig, 'Reverb');
  assert.equal(traCuuTooltipPack('triggerAttackRelease', ['tone'], 'goc')?.vi, 'đánh_và_nhả_nốt');

  assert.equal(traCuuTooltipPack('Biểu_Đồ', ['chart'], 'vi')?.orig, 'Chart');
  assert.equal(traCuuTooltipPack('destroy', ['chart'], 'goc')?.vi, 'hủy_biểu_đồ');

  assert.equal(traCuuTooltipPack('khởi_tạo_game', ['kaplay'], 'vi')?.orig, 'kaplay');
  assert.equal(traCuuTooltipPack('onCollide', ['kaplay'], 'goc')?.vi, 'khi_va_chạm');

  assert.equal(traCuuTooltipPack('Đồ_Họa_3D', ['three'], 'vi')?.orig, 'THREE');
  assert.equal(traCuuTooltipPack('OrbitControls', ['three'], 'goc')?.vi, 'Điều_Khiển_Quay');

  // Hướng A: các từ khóa dottedOnly giữ nguyên khi dịch mã nhưng luôn hiện tooltip tiếng Việt
  const toneMap = layBanDoAnhXaPack(['tone'], 'to-vi');
  assert.equal(toneMap.has('Limiter'), false);
  assert.equal(toneMap.has('NoiseSynth'), false);
  assert.equal(toneMap.has('connect'), false);
  assert.equal(toneMap.has('Compressor'), false);
  assert.equal(traCuuTooltipPack('Limiter', ['tone'], 'goc')?.vi, 'Bộ_Giới_Hạn');
  assert.equal(traCuuTooltipPack('Compressor', ['tone'], 'goc')?.vi, 'Bộ_Nén_Động');
  assert.equal(traCuuTooltipPack('maxPolyphony', ['tone'], 'goc')?.vi, 'giới_hạn_đa_âm');
  assert.equal(traCuuTooltipPack('releaseAll', ['tone'], 'goc')?.vi, 'nhả_tất_cả_nốt');
  assert.equal(traCuuTooltipPack('NoiseSynth', ['tone'], 'goc')?.vi, 'Tổng_Hợp_Nhiễu');
  assert.equal(traCuuTooltipPack('toDestination', ['tone'], 'goc')?.vi, 'nối_ra_loa');
  assert.equal(traCuuTooltipPack('connect', ['tone'], 'goc')?.vi, 'kết_nối_âm');

  const kaplayMap = layBanDoAnhXaPack(['kaplay'], 'to-vi');
  assert.equal(kaplayMap.has('move'), false);
  assert.equal(traCuuTooltipPack('move', ['kaplay'], 'goc')?.vi, 'di_chuyển_game');
  assert.equal(traCuuTooltipPack('isGrounded', ['kaplay'], 'goc')?.vi, 'đang_chạm_đất');

  const chartMap = layBanDoAnhXaPack(['chart'], 'to-vi');
  assert.equal(chartMap.has('beginAtZero'), false);
  assert.equal(traCuuTooltipPack('beginAtZero', ['chart'], 'goc')?.vi, 'bắt_đầu_từ_không');

  const threeMap = layBanDoAnhXaPack(['three'], 'to-vi');
  assert.equal(threeMap.has('CircleGeometry'), false);
  assert.equal(threeMap.has('dispose'), false);
  assert.equal(traCuuTooltipPack('CircleGeometry', ['three'], 'goc')?.vi, 'Hình_Tròn_3D');
  assert.equal(traCuuTooltipPack('setSize', ['three'], 'goc')?.vi, 'đặt_kích_thước_3D');
  assert.equal(traCuuTooltipPack('castShadow', ['three'], 'goc')?.vi, 'tạo_bóng_đổ');
  assert.equal(traCuuTooltipPack('dispose', ['three'], 'goc')?.vi, 'giải_phóng_3D');
  assert.equal(traCuuTooltipPack('enabled', ['three'], 'goc')?.vi, 'bật_bóng_đổ');
  assert.equal(traCuuTooltipPack('texture', ['three'], 'goc')?.vi, 'ảnh_bề_mặt_3D');
  assert.equal(traCuuTooltipPack('shadow', ['three'], 'goc')?.vi, 'cấu_hình_bóng');
  assert.equal(traCuuTooltipPack('mapSize', ['three'], 'goc')?.vi, 'độ_phân_giải_bóng');
  assert.equal(traCuuTooltipPack('emissive', ['three'], 'goc')?.vi, 'màu_tự_phát_sáng');
  assert.equal(traCuuTooltipPack('elapsedTime', ['three'], 'goc')?.vi, 'tổng_thời_gian_3D');
  assert.equal(traCuuTooltipPack('roughness', ['three'], 'goc')?.vi, 'độ_nhám_bề_mặt');
  assert.equal(traCuuTooltipPack('metalness', ['three'], 'goc')?.vi, 'độ_kim_loại');
  assert.equal(traCuuTooltipPack('wireframe', ['three'], 'goc')?.vi, 'khung_dây_3D');
  assert.equal(traCuuTooltipPack('CanvasTexture', ['three'], 'goc')?.vi, 'Ảnh_Vẽ_Canvas_3D');
  assert.equal(traCuuTooltipPack('ShaderMaterial', ['three'], 'goc')?.vi, 'Vật_Liệu_Shader');
  assert.equal(traCuuTooltipPack('InstancedMesh', ['three'], 'goc')?.vi, 'Lưới_Nhân_Bản_3D');
  assert.equal(traCuuTooltipPack('emissiveMap', ['three'], 'goc')?.vi, 'bản_đồ_phát_sáng');
  assert.equal(threeMap.has('emissive'), false);
  assert.equal(threeMap.has('elapsedTime'), false);
  assert.equal(threeMap.has('ShaderMaterial'), false);

  assert.equal(traCuuTooltipPack('playNote', [], 'goc'), null);
});

test('danhMucMau gom đủ 5 nhóm, không trùng đường dẫn tệp mẫu', () => {
  const groups = taoDanhMucMau();
  assert.equal(groups.length, 5);
  assert.deepEqual(
    groups.map((g) => g.id),
    ['co_ban', 'da_ngon_ngu', 'web_nhieu_tep', 'goi_hoc_tap', 'python_thuc_hanh']
  );

  assert.equal(groups[0].files.length, 3);
  assert.equal(groups[1].files.length, 8);
  assert.equal(groups[2].files.length, 3);
  assert.equal(groups[3].files.length, 7);
  assert.equal(groups[4].files.length, 3);

  const all = taoToanBoTepMau();
  assert.equal(all.length, 24);
  const seen = new Set<string>();
  for (const file of all) {
    const key = chuanHoaKhoaTepMau(file);
    assert.equal(seen.has(key), false, `Trùng đường dẫn trong danhMucMau: ${key}`);
    seen.add(key);
  }
});
