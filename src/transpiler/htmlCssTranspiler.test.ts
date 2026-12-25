import assert from 'node:assert/strict';
import test from 'node:test';
import { taoDuAnMau } from '../data/mauDuAn.ts';
import { WEB_VI_DICT, chuyenHtmlCss } from './htmlCssTranspiler.ts';
import { transpileVietnamese } from './transpiler.ts';

function kiemTraSongAnh(
  name: string,
  entries: ReadonlyArray<{ orig: string; vi: string }>
) {
  const origSet = new Set<string>();
  const viSet = new Set<string>();
  for (const e of entries) {
    const origKey = e.orig.normalize('NFC').toLowerCase();
    const viKey = e.vi.normalize('NFC').toLowerCase();
    assert.equal(origSet.has(origKey), false, `[${name}] Trùng khóa orig: ${e.orig}`);
    assert.equal(viSet.has(viKey), false, `[${name}] Trùng khóa vi: ${e.vi}`);
    origSet.add(origKey);
    viSet.add(viKey);
  }
}

test('Từ điển HTML/CSS web_vi.json đảm bảo song ánh 1-1 không trùng lặp trong từng nhóm', () => {
  kiemTraSongAnh('htmlTags', WEB_VI_DICT.htmlTags);
  kiemTraSongAnh('htmlAttrs', WEB_VI_DICT.htmlAttrs);
  kiemTraSongAnh('cssProps', WEB_VI_DICT.cssProps);
  kiemTraSongAnh('cssValues', WEB_VI_DICT.cssValues);
  kiemTraSongAnh('cssPseudos', WEB_VI_DICT.cssPseudos);
});

test('Chuyển đổi HTML/CSS 2 chiều (to-vi -> to-orig) khôi phục nguyên vẹn 100% và giữ đúng số dòng', () => {
  const originalHtml = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Trang thử nghiệm</title>
  <!-- Giữ nguyên body, div, margin, border-box trong comment -->
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0 auto;
      padding: 12px 16px;
      background: #0f172a;
      color: #f8fafc;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border: 1px solid #334155;
      border-radius: 12px;
      transition: transform 0.12s ease, opacity 0.15s ease;
    }
    .hop, #ghi-chu { font-size: 14px; text-align: center; }
    button:hover { opacity: 0.9; }
    button:active { transform: scale(0.96); }
  </style>
</head>
<body style="background: #1e293b; padding: 20px;">
  <div class="hop" id="noi-dung">
    <h1>Thẻ body và margin trong văn bản phải giữ nguyên!</h1>
    <button onclick="tang()" disabled>Bấm thử</button>
  </div>
  <script>
    const body = "không dịch trong script";
    console.log(body);
  </script>
</body>
</html>`;

  const viRes = chuyenHtmlCss(originalHtml, 'to-vi');
  assert.ok(viRes.replacedCount > 30, 'Phải chuyển đổi nhiều thẻ và thuộc tính');
  assert.ok(viRes.code.includes('<!tài_liệu trang_web>'));
  assert.ok(viRes.code.includes('<trang_web ngôn_ngữ="vi">'));
  assert.ok(viRes.code.includes('cách_tính_khung: tính_cả_viền;'));
  assert.ok(viRes.code.includes('nội_dung_web {'));
  assert.ok(viRes.code.includes('nút:khi_rê_chuột'));
  assert.ok(viRes.code.includes('chuyển_cảnh: biến_đổi 0.12s mượt, độ_mờ 0.15s mượt;'));
  assert.ok(viRes.code.includes('kiểu_dáng="nền: #1e293b; đệm_trong: 20px;"'));
  assert.ok(viRes.code.includes('khi_bấm="tang()" khóa>'));
  // Văn bản, comment, class/id và script phải giữ nguyên
  assert.ok(viRes.code.includes('<!-- Giữ nguyên body, div, margin, border-box trong comment -->'));
  assert.ok(viRes.code.includes('.hop, #ghi-chu'));
  assert.ok(viRes.code.includes('Thẻ body và margin trong văn bản phải giữ nguyên!'));
  assert.ok(viRes.code.includes('const body = "không dịch trong script";'));

  // Kiểm tra giữ số dòng 1-1
  assert.equal(viRes.code.split('\n').length, originalHtml.split('\n').length);

  // Chuyển ngược về mã gốc phải trùng khớp tuyệt đối
  const backRes = chuyenHtmlCss(viRes.code, 'to-orig');
  assert.equal(backRes.code, originalHtml);
});

test('Mẫu giao_dien.html.vn chuyển mã sang HTML/CSS/JS chuẩn trình duyệt và giữ số dòng 1-1', () => {
  const sample = taoDuAnMau().find((f) => f.id === 'mau-html-vn');
  assert.ok(sample, 'Phải tìm thấy mẫu giao_dien.html.vn');

  const out = transpileVietnamese(sample.content, 'html', 'khong_dau');
  assert.equal(out.code.split('\n').length, sample.content.split('\n').length);
  assert.equal(out.warnings.length, 0);

  // Đầu ra phải chứa HTML/CSS/JS chuẩn trình duyệt
  assert.ok(out.code.includes('<!doctype html>'));
  assert.ok(out.code.includes('<html lang="vi">'));
  assert.ok(out.code.includes('<head>'));
  assert.ok(out.code.includes('<style>'));
  assert.ok(out.code.includes('box-sizing: border-box;'));
  assert.ok(out.code.includes('body {'));
  assert.ok(out.code.includes('border: 1px solid #334155;'));
  assert.ok(out.code.includes('transition: transform 0.12s ease, opacity 0.15s ease;'));
  assert.ok(out.code.includes('button:active { transform: scale(0.96); }'));
  assert.ok(out.code.includes('onclick="giam_di()"'));
  assert.ok(out.code.includes('onclick="dat_lai()"'));
  assert.ok(out.code.includes('onclick="tang_len()"'));
  assert.ok(out.code.includes('document.querySelector("#hien-thi")'));
  assert.ok(out.code.includes('console.log('));

  // Không được còn sót thẻ hay thuộc tính HTML/CSS tiếng Việt
  for (const forbidden of [
    '<trang_web',
    '<đầu_trang',
    '<nội_dung_web',
    '<định_dạng',
    '<mã_lệnh',
    'cách_tính_khung',
    'tính_cả_viền',
    'khi_bấm=',
    'nút:khi_nhấn',
  ]) {
    assert.equal(out.code.includes(forbidden), false, `Vẫn còn sót token tiếng Việt: ${forbidden}`);
  }
});

test('HTML/CSS chuẩn tiếng Anh vẫn hoạt động bình thường khi đi qua bộ chuyển', () => {
  const stdHtml = `<!doctype html>\n<html lang="en">\n<body style="margin:0">\n<button onclick="in_ra('ok')">OK</button>\n<script>\nin_ra("ok");\n</script>\n</body>\n</html>`;
  const out = transpileVietnamese(stdHtml, 'html', 'khong_dau');
  assert.ok(out.code.includes('<!doctype html>'));
  assert.ok(out.code.includes('<body style="margin:0">'));
  assert.ok(out.code.includes('console.log("ok");'));
});

test('Tệp giao_dien.html.vn khi chọn đích Rust phải đưa cảnh báo trung thực', () => {
  const sample = taoDuAnMau().find((f) => f.id === 'mau-html-vn');
  assert.ok(sample);
  const out = transpileVietnamese(sample.content, 'rust', 'khong_dau');
  assert.ok(out.warnings.length > 0, 'Phải cảnh báo rõ khi chuyển HTML/CSS sang Rust');
  assert.match(out.warnings[0], /HTML|CSS|DOM/i);
});

test('Từ điển web_vi.json bản 1.1.0 đạt quy mô Chặng 1, đầy đủ note và round-trip tốt với SVG/CSS hiện đại', () => {
  assert.ok(WEB_VI_DICT.htmlTags.length >= 80);
  assert.ok(WEB_VI_DICT.htmlAttrs.length >= 65);
  assert.ok(WEB_VI_DICT.cssProps.length >= 105);
  assert.ok(WEB_VI_DICT.cssValues.length >= 75);
  assert.ok(WEB_VI_DICT.cssPseudos.length >= 20);

  for (const group of [
    WEB_VI_DICT.htmlTags,
    WEB_VI_DICT.htmlAttrs,
    WEB_VI_DICT.cssProps,
    WEB_VI_DICT.cssValues,
    WEB_VI_DICT.cssPseudos,
  ]) {
    for (const entry of group) {
      assert.ok(entry.orig.trim().length > 0);
      assert.ok(entry.vi.trim().length > 0);
      assert.ok(entry.note.trim().length > 0, `Thiếu ghi chú cho ${entry.orig}`);
    }
  }

  const modernHtml = `<!doctype html>
<html lang="vi">
<head>
  <style>
    :root { background-color: transparent; }
    .khung {
      display: inline-flex;
      place-items: center;
      flex-wrap: nowrap;
      justify-content: space-evenly;
      position: sticky;
      backdrop-filter: blur(8px);
      aspect-ratio: 16/9;
      object-fit: cover;
      color: currentColor;
      user-select: none;
      animation: pulse 2s ease-in-out infinite;
    }
    .khung::before { content: ""; }
    .khung:focus-visible { outline: 2px dotted currentColor; }
    li:nth-child(2) { text-transform: uppercase; }
  </style>
</head>
<body>
  <details open>
    <summary>Chi tiết</summary>
    <figure>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="10" />
      </svg>
      <figcaption>Biểu tượng SVG</figcaption>
    </figure>
    <form method="POST" novalidate onsubmit="return false;">
      <label for="email">Email</label>
      <input id="email" type="email" required autofocus placeholder="you@example.com" />
      <button type="submit" draggable="false">Gửi</button>
    </form>
  </details>
</body>
</html>`;

  const viRes = chuyenHtmlCss(modernHtml, 'to-vi');
  assert.ok(viRes.code.includes(':phần_tử_gốc'));
  assert.ok(viRes.code.includes('hiển_thị: linh_hoạt_nội_dòng;'));
  assert.ok(viRes.code.includes('căn_hai_trục: giữa;'));
  assert.ok(viRes.code.includes('vị_trí: bám_dính;'));
  assert.ok(viRes.code.includes('lọc_nền_sau: blur(8px);'));
  assert.ok(viRes.code.includes('màu_chữ: theo_màu_chữ;'));
  assert.ok(viRes.code.includes('.khung::phía_trước'));
  assert.ok(viRes.code.includes('.khung:khi_chọn_bàn_phím'));
  assert.ok(viRes.code.includes('mục:con_thứ(2)'));
  assert.ok(viRes.code.includes('<đồ_họa_vector hộp_tọa_độ="0 0 24 24"'));
  assert.ok(viRes.code.includes('khi_gửi="return false;"'));
  assert.ok(viRes.code.includes('gắn_với="email"'));
  assert.equal(viRes.code.split('\n').length, modernHtml.split('\n').length);

  // Hoàn nguyên tuyệt đối (giữ nguyên cả camelCase viewBox và currentColor!)
  const backRes = chuyenHtmlCss(viRes.code, 'to-orig');
  assert.equal(backRes.code, modernHtml);
});

