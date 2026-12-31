import type { ProjectFile } from '../types';

/**
 * Bộ mẫu Chặng 1:
 * 1. Dự án web tách 3 tệp HTML + CSS + JS (kiểu VS Code Live Server) trong `web_nhieu_tep/`
 * 2. Hai mẫu tương tác dùng gói `canvas_audio` (0 KB, Canvas 2D + Web Audio API thuần) trong `goi_hoc_tap/`
 */
export function taoMauGoiHocTap(): ProjectFile[] {
  const now = Date.now();
  return [
    {
      id: `web-multi-html-${now}`,
      name: 'index.html',
      folder: 'web_nhieu_tep',
      targetLang: 'html',
      universalLang: 'html',
      origin: 'universal',
      updatedAt: now,
      content: `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Trang web tách file giống VS Code</title>
  <link rel="stylesheet" href="./style.css" />
</head>
<body>
  <main class="card">
    <h1>Dự án Web 3 tệp riêng</h1>
    <p>HTML, CSS và JS nằm ở 3 tệp khác nhau trong <code>web_nhieu_tep/</code> — bấm <strong>Chạy gốc</strong> ở tệp nào cũng chạy đủ cả bộ!</p>
    <div id="count" class="count">0</div>
    <div class="actions">
      <button id="btn-dec" class="btn secondary">Giảm</button>
      <button id="btn-reset" class="btn secondary">Đặt lại</button>
      <button id="btn-inc" class="btn primary">Tăng +1</button>
    </div>
    <p id="status" class="status">Sẵn sàng tương tác.</p>
  </main>
  <script src="./app.js"></script>
</body>
</html>
`,
    },
    {
      id: `web-multi-css-${now}`,
      name: 'style.css',
      folder: 'web_nhieu_tep',
      targetLang: 'html',
      universalLang: 'css',
      origin: 'universal',
      updatedAt: now - 50,
      content: `* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  font-family: system-ui, -apple-system, sans-serif;
  background: #0f172a;
  color: #f8fafc;
}
.card {
  width: 100%;
  max-width: 400px;
  padding: 28px;
  border-radius: 16px;
  border: 1px solid #334155;
  background: #1e293b;
  text-align: center;
}
h1 { margin: 0 0 8px; font-size: 20px; }
p { margin: 0 0 18px; font-size: 13px; color: #94a3b8; line-height: 1.5; }
code { color: #7dd3fc; }
.count {
  margin: 12px 0 20px;
  font-size: 56px;
  font-weight: 700;
  color: #38bdf8;
  font-variant-numeric: tabular-nums;
}
.actions { display: flex; justify-content: center; gap: 10px; }
.btn {
  border: none;
  border-radius: 8px;
  padding: 10px 18px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.btn.primary { background: #10b981; color: #022c22; }
.btn.secondary { background: #334155; color: #f8fafc; }
.status { margin: 16px 0 0; font-size: 12px; color: #cbd5e1; }
`,
    },
    {
      id: `web-multi-js-${now}`,
      name: 'app.js',
      folder: 'web_nhieu_tep',
      targetLang: 'javascript',
      universalLang: 'javascript',
      origin: 'universal',
      updatedAt: now - 100,
      content: `// @pack: canvas_audio
// Chỉnh file app.js này và lưu/chạy: VNCODE tự ghép cùng index.html + style.css!
let count = 0;
const countEl = document.querySelector("#count");
const statusEl = document.querySelector("#status");

function updateUI(msg, note) {
  if (countEl) countEl.textContent = String(count);
  if (statusEl) statusEl.textContent = msg;
  playPianoNote(note, 0.95, 0.78);
  console.log("Bộ đếm:", count, "-", msg);
}

document.querySelector("#btn-inc")?.addEventListener("click", () => {
  count += 1;
  updateUI("Đã tăng thêm 1!", "E5");
});

document.querySelector("#btn-dec")?.addEventListener("click", () => {
  count -= 1;
  updateUI("Đã giảm đi 1.", "C5");
});

document.querySelector("#btn-reset")?.addEventListener("click", () => {
  count = 0;
  updateUI("Đã đưa về 0.", "G4");
});
`,
    },
    {
      id: `pack-ball-ts-${now}`,
      name: 'bong_nay.ts',
      folder: 'goi_hoc_tap',
      targetLang: 'typescript',
      universalLang: 'typescript',
      origin: 'universal',
      updatedAt: now - 150,
      content: `// @pack: canvas_audio
// Mẫu Bóng nảy đổi màu (TypeScript + Canvas 2D + Web Audio API thuần)
// Bấm chuột vào khung vẽ để tạo thêm bóng và nghe nốt nhạc!
interface QuaBong {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  mau: string;
}

const W = 520;
const H = 340;
createCanvas(W, H);

const danhSachNot = ["C4", "D4", "E4", "G4", "A4", "C5", "D5", "E5"];
const cacBong: QuaBong[] = [
  { x: 160, y: 120, vx: 190, vy: 145, r: 22, mau: "#38bdf8" },
  { x: 340, y: 190, vx: -150, vy: 180, r: 18, mau: "#f472b6" },
];

onCanvasClick((x, y) => {
  if (cacBong.length >= 16) cacBong.shift();
  cacBong.push({
    x,
    y,
    vx: randomRange(-220, 220),
    vy: randomRange(-220, 220),
    r: randomRange(14, 26),
    mau: randomColor(),
  });
  playPianoNote(danhSachNot[cacBong.length % danhSachNot.length], 0.9, 0.72);
});

startLoop((dt) => {
  clearScreen("#0f172a");
  drawText(\`Bóng nảy (\${cacBong.length}) — Bấm chuột để thêm bóng!\`, W / 2, 24, "#cbd5e1", 14, "center");

  for (const b of cacBong) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.x - b.r < 0 || b.x + b.r > W) {
      b.vx *= -1;
      b.x = Math.max(b.r, Math.min(W - b.r, b.x));
      b.mau = randomColor();
      playEffect("nay");
    }
    if (b.y - b.r < 0 || b.y + b.r > H) {
      b.vy *= -1;
      b.y = Math.max(b.r, Math.min(H - b.r, b.y));
      b.mau = randomColor();
      playEffect("nay");
    }

    drawCircle(b.x, b.y, b.r, b.mau, "#f8fafc");
  }
});
`,
    },
    {
      id: `pack-piano-vn-${now}`,
      name: 'dan_piano.js.vn',
      folder: 'goi_hoc_tap',
      targetLang: 'javascript',
      origin: 'vn',
      updatedAt: now - 200,
      content: `// @pack: canvas_audio, tone
// Đàn Piano Acoustic chạy bằng Tone.js (nạp cục bộ offline, 0 CDN!)
// Dùng nhóm giọng xoay vòng tự cướp giọng (voice-stealing) thay cho PolySynth
// để bấm phím siêu nhanh trên Chrome Android KHÔNG BAO GIỜ bị "Max polyphony exceeded. Note dropped."!
hằng RONG = 620;
hằng CAO = 290;
tạo_khung_vẽ(RONG, CAO);

hằng phim_trang = [
  { ky_tu: "a", not_nhac: "C4", ten: "Đô", mau: "#38bdf8" },
  { ky_tu: "s", not_nhac: "D4", ten: "Rê", mau: "#22d3ee" },
  { ky_tu: "d", not_nhac: "E4", ten: "Mi", mau: "#34d399" },
  { ky_tu: "f", not_nhac: "F4", ten: "Fa", mau: "#a3e635" },
  { ky_tu: "g", not_nhac: "G4", ten: "Sol", mau: "#fbbf24" },
  { ky_tu: "h", not_nhac: "A4", ten: "La", mau: "#fb923c" },
  { ky_tu: "j", not_nhac: "B4", ten: "Si", mau: "#f472b6" },
  { ky_tu: "k", not_nhac: "C5", ten: "Đố", mau: "#a78bfa" },
];

hằng phim_den = [
  { vi_tri: 0, ky_tu: "w", not_nhac: "C#4", ten: "C#" },
  { vi_tri: 1, ky_tu: "e", not_nhac: "D#4", ten: "D#" },
  { vi_tri: 3, ky_tu: "t", not_nhac: "F#4", ten: "F#" },
  { vi_tri: 4, ky_tu: "y", not_nhac: "G#4", ten: "G#" },
  { vi_tri: 5, ky_tu: "u", not_nhac: "A#4", ten: "A#" },
];

// Chuỗi hiệu ứng nhẹ mượt cho di động (Compressor êm + Reverb gọn + Chorus dịu)
hằng nen_am = mới Âm_Nhạc.Compressor({ threshold: -12, ratio: 4, attack: 0.005, release: 0.15 }).toDestination();
hằng vang_phong = mới Âm_Nhạc.Reverb({ decay: 1.85, wet: 0.24 }).connect(nen_am);
hằng hop_xuong = mới Âm_Nhạc.Chorus(1.4, 2.0, 0.14).start().connect(vang_phong);
hằng loc_am = mới Âm_Nhạc.Filter(4400, "lowpass").connect(hop_xuong);

// Bộ quản lý đa âm xoay vòng (voice-stealing): hết giọng trống sẽ mượn lại giọng cũ nhất, KHÔNG BAO GIỜ rơi nốt!
hàm tao_nhom_giong(so_luong, tao_mot_giong) {
  hằng danh_sach = [];
  cho (biến i = 0; i < so_luong; i++) {
    danh_sach.push({
      giong: tao_mot_giong(),
      not_hien_tai: "",
      lan_cuoi: 0,
    });
  }
  biến con_tro = 0;

  trả_về {
    phat(not_nhac, thoi_luong, thoi_diem, luc_bam) {
      // Ưu tiên đánh lại đúng dây của nốt đang phát (giống dây piano thật)
      biến muc = danh_sach.find((v) => v.not_hien_tai === not_nhac && thoi_diem >= v.lan_cuoi + 0.025);
      nếu (!muc) {
        // Chọn giọng kế tiếp theo vòng tròn, ưu tiên giọng không có lịch phát trong tương lai
        biến vi_tri_chon = con_tro;
        cho (biến k = 0; k < danh_sach.length; k++) {
          hằng idx = (con_tro + k) % danh_sach.length;
          nếu (danh_sach[idx].lan_cuoi <= thoi_diem) {
            vi_tri_chon = idx;
            dừng;
          }
        }
        muc = danh_sach[vi_tri_chon];
        con_tro = (vi_tri_chon + 1) % danh_sach.length;
      }

      thử {
        hằng t = muc.lan_cuoi <= thoi_diem + 0.08 ? Math.max(thoi_diem, muc.lan_cuoi + 0.008) : thoi_diem;
        muc.not_hien_tai = not_nhac;
        muc.lan_cuoi = t;
        muc.giong.triggerAttackRelease(not_nhac, thoi_luong, t, luc_bam);
      } bắt_lỗi (err) {
        muc.lan_cuoi = Âm_Nhạc.now() + 0.015;
      }
    },
    tat_het() {
      cho (biến i = 0; i < danh_sach.length; i++) {
        thử {
          danh_sach[i].giong.triggerRelease();
        } bắt_lỗi (err) {
          // Bỏ qua nếu giọng chưa từng kích hoạt
        }
        danh_sach[i].not_hien_tai = "";
        danh_sach[i].lan_cuoi = 0;
      }
    },
  };
}

// 1. Grand Piano: 8 giọng thân dây hài âm + 6 giọng FM gõ dây sắc nét + búa nỉ rất nhẹ
hằng dan_than = tao_nhom_giong(8, () => {
  hằng s = mới Âm_Nhạc.Synth({
    oscillator: { type: "custom", partials: [1, 0.5, 0.24, 0.13, 0.07, 0.03] },
    envelope: { attack: 0.004, decay: 0.58, sustain: 0.16, release: 0.95 },
  }).connect(loc_am);
  s.volume.value = -10;
  trả_về s;
});

hằng dan_day = tao_nhom_giong(6, () => {
  hằng s = mới Âm_Nhạc.FMSynth({
    harmonicity: 2,
    modulationIndex: 2.8,
    oscillator: { type: "sine" },
    envelope: { attack: 0.002, decay: 0.22, sustain: 0.02, release: 0.45 },
    modulation: { type: "sine" },
    modulationEnvelope: { attack: 0.001, decay: 0.1, sustain: 0.0, release: 0.16 },
  }).connect(loc_am);
  s.volume.value = -18;
  trả_về s;
});

hằng bua_ni = mới Âm_Nhạc.NoiseSynth({
  noise: { type: "pink" },
  envelope: { attack: 0.001, decay: 0.02, sustain: 0 },
}).connect(loc_am);
bua_ni.volume.value = -30;

// 2. Đàn điện Rhodes (FM chuông ấm, 8 giọng xoay vòng)
hằng dan_rhodes = tao_nhom_giong(8, () => {
  hằng s = mới Âm_Nhạc.FMSynth({
    harmonicity: 3.01,
    modulationIndex: 1.8,
    oscillator: { type: "sine" },
    envelope: { attack: 0.006, decay: 0.48, sustain: 0.24, release: 0.9 },
    modulation: { type: "triangle" },
    modulationEnvelope: { attack: 0.002, decay: 0.16, sustain: 0.05, release: 0.32 },
  }).connect(hop_xuong);
  s.volume.value = -10;
  trả_về s;
});

// 3. Hộp nhạc Celesta (AM trong trẻo, 8 giọng xoay vòng)
hằng dan_celesta = tao_nhom_giong(8, () => {
  hằng s = mới Âm_Nhạc.AMSynth({
    harmonicity: 4,
    oscillator: { type: "sine" },
    envelope: { attack: 0.003, decay: 0.38, sustain: 0.05, release: 0.95 },
    modulation: { type: "sine" },
    modulationEnvelope: { attack: 0.002, decay: 0.22, sustain: 0.0, release: 0.32 },
  }).connect(vang_phong);
  s.volume.value = -9;
  trả_về s;
});

biến am_sac = "piano";
biến giu_ngan = đúng;
biến thoi_diem_bua = 0;
hằng not_dang_nhan = mới Set();
hằng hen_gio_phim = mới Map();
biến ten_hien_tai = "Tone.js sẵn sàng — Chạm nhanh thoải mái hoặc gõ A-K / W E T Y U";

hằng bat_dau_x = 24;
hằng bat_dau_y = 66;
hằng rong_trang = (RONG - bat_dau_x * 2) / phim_trang.length;
hằng cao_trang = 196;
hằng rong_den = rong_trang * 0.62;
hằng cao_den = 118;

hàm bao_dam_am_thanh() {
  thử {
    hằng trang_thai = Âm_Nhạc.context && Âm_Nhạc.context.state;
    nếu (trang_thai !== "running") {
      Âm_Nhạc.start().catch(() => {});
    }
  } bắt_lỗi (err) {
    // Bỏ qua khi trình duyệt chưa cho mở khóa âm thanh
  }
}

hàm dat_lai_am_thanh() {
  dan_than.tat_het();
  dan_day.tat_het();
  dan_rhodes.tat_het();
  dan_celesta.tat_het();
  thoi_diem_bua = 0;
  thử {
    Âm_Nhạc.start().catch(() => {});
  } bắt_lỗi (err) {}
  ten_hien_tai = "Đã đặt lại bộ tiếng Tone.js — Sẵn sàng chơi tiếp!";
  ve_dan();
}

document.addEventListener("visibilitychange", () => {
  nếu (!document.hidden) {
    thoi_diem_bua = 0;
  }
});

hàm phat_tieng_tone(not_nhac, thoi_diem) {
  hằng bay_gio = Âm_Nhạc.now();
  hằng t = thoi_diem !== undefined ? Math.max(bay_gio + 0.004, thoi_diem) : bay_gio + 0.004;
  hằng thoi_luong = giu_ngan ? "1.05s" : "0.38s";
  hằng tan_so = đổi_tần_số(not_nhac);
  hằng luc_bam = Math.max(0.52, Math.min(0.92, 0.7 + (tan_so - 260) / 1450));

  nếu (am_sac === "piano") {
    dan_than.phat(not_nhac, thoi_luong, t, luc_bam);
    dan_day.phat(not_nhac, "0.42s", t, luc_bam * 0.72);
    // NoiseSynth đơn âm: giữ khoảng nghỉ tối thiểu 55ms để không trùng mốc thời gian
    nếu (t >= thoi_diem_bua + 0.055) {
      thoi_diem_bua = t;
      thử {
        bua_ni.triggerAttackRelease("32n", t, luc_bam * 0.55);
      } bắt_lỗi (err) {
        thoi_diem_bua = Âm_Nhạc.now() + 0.06;
      }
    }
  } ngược_lại nếu (am_sac === "rhodes") {
    dan_rhodes.phat(not_nhac, thoi_luong, t, luc_bam);
  } ngược_lại {
    dan_celesta.phat(not_nhac, thoi_luong, t, luc_bam);
  }
}

hàm ve_dan() {
  xóa_màn_hình("#0f172a");
  hằng nhan_am = am_sac === "piano" ? "Grand Piano" : am_sac === "rhodes" ? "Electric Rhodes" : "Celesta";
  vẽ_chữ(\`Tone.js \${nhan_am} (C4 → C5)\`, RONG / 2, 24, "#f8fafc", 16, "center");
  vẽ_chữ(ten_hien_tai, RONG / 2, 46, "#94a3b8", 12, "center");

  // Khung thùng đàn
  vẽ_hình_chữ_nhật(bat_dau_x - 6, bat_dau_y - 8, RONG - (bat_dau_x - 6) * 2, cao_trang + 16, "#1e293b", 12, "#334155");

  // Vẽ 8 phím trắng
  cho (biến i = 0; i < phim_trang.length; i++) {
    hằng p = phim_trang[i];
    hằng x = bat_dau_x + i * rong_trang + 1.5;
    hằng dang_nhan = not_dang_nhan.has(p.not_nhac);
    hằng y = dang_nhan ? bat_dau_y + 4 : bat_dau_y;
    hằng cao = dang_nhan ? cao_trang - 4 : cao_trang;

    vẽ_hình_chữ_nhật(x, y, rong_trang - 3, cao, dang_nhan ? p.mau : "#cbd5e1", 8, "#475569");
    vẽ_hình_chữ_nhật(x + 1, y + 1, rong_trang - 5, cao - 9, dang_nhan ? p.mau : "#f8fafc", 7);

    vẽ_chữ(p.ten, x + (rong_trang - 3) / 2, y + cao - 44, dang_nhan ? "#0f172a" : "#1e293b", 15, "center");
    vẽ_chữ(p.ky_tu.toUpperCase(), x + (rong_trang - 3) / 2, y + cao - 21, dang_nhan ? "#0f172a" : "#64748b", 12, "center");
  }

  // Vẽ 5 phím đen nổi phía trên
  cho (biến j = 0; j < phim_den.length; j++) {
    hằng d = phim_den[j];
    hằng x = bat_dau_x + (d.vi_tri + 1) * rong_trang - rong_den / 2;
    hằng dang_nhan = not_dang_nhan.has(d.not_nhac);
    hằng y = dang_nhan ? bat_dau_y + 3 : bat_dau_y;
    hằng cao = dang_nhan ? cao_den - 3 : cao_den;

    vẽ_hình_chữ_nhật(x, y, rong_den, cao, dang_nhan ? "#38bdf8" : "#0b1120", 6, "#334155");
    vẽ_hình_chữ_nhật(x + 3, y + 2, rong_den - 6, cao - 14, dang_nhan ? "#7dd3fc" : "#1e293b", 4);
    vẽ_chữ(d.ky_tu.toUpperCase(), x + rong_den / 2, y + cao - 22, dang_nhan ? "#082f49" : "#cbd5e1", 11, "center");
  }
}

hàm bat_sang_phim(not_nhac, thoi_gian_ms) {
  not_dang_nhan.add(not_nhac);
  hằng cu = hen_gio_phim.get(not_nhac);
  nếu (cu) clearTimeout(cu);
  hằng moi = setTimeout(() => {
    not_dang_nhan.delete(not_nhac);
    hen_gio_phim.delete(not_nhac);
    ve_dan();
  }, thoi_gian_ms);
  hen_gio_phim.set(not_nhac, moi);
}

hàm danh_not(not_nhac, ten_hien) {
  bao_dam_am_thanh();
  phat_tieng_tone(not_nhac);
  ten_hien_tai = \`\${ten_hien} (\${not_nhac} · \${đổi_tần_số(not_nhac).toFixed(1)} Hz)\`;
  bat_sang_phim(not_nhac, 190);
  ve_dan();
}

// Bảng nút chọn âm sắc, giữ ngân, chơi thử và đặt lại âm ngay dưới cây đàn
hằng san_khau = document.getElementById("vc-stage") || document.body;
hằng hang_nut = document.createElement("div");
hang_nut.style.cssText = "display:flex;flex-wrap:wrap;justify-content:center;gap:8px;max-width:620px;";
san_khau.appendChild(hang_nut);

hàm tao_nut(nhan, mau_vien, khi_click) {
  hằng btn = document.createElement("button");
  btn.textContent = nhan;
  btn.style.cssText = \`padding:6px 12px;border-radius:8px;border:1px solid \${mau_vien};background:#1e293b;color:#f8fafc;font-size:12px;font-weight:600;cursor:pointer;touch-action:manipulation;\`;
  btn.addEventListener("click", khi_click);
  hang_nut.appendChild(btn);
  trả_về btn;
}

hằng nut_piano = tao_nut("Grand Piano", "#38bdf8", () => { am_sac = "piano"; cap_nhat_nut(); ve_dan(); });
hằng nut_rhodes = tao_nut("Rhodes", "#475569", () => { am_sac = "rhodes"; cap_nhat_nut(); ve_dan(); });
hằng nut_celesta = tao_nut("Celesta", "#475569", () => { am_sac = "celesta"; cap_nhat_nut(); ve_dan(); });
hằng nut_sustain = tao_nut("Giữ ngân: BẬT", "#10b981", () => {
  giu_ngan = !giu_ngan;
  nut_sustain.textContent = giu_ngan ? "Giữ ngân: BẬT" : "Giữ ngân: TẮT";
  nut_sustain.style.borderColor = giu_ngan ? "#10b981" : "#475569";
});

tao_nut("▶ Thang âm Đô–Đố", "#fbbf24", () => {
  bao_dam_am_thanh();
  hằng goc = Âm_Nhạc.now() + 0.03;
  phim_trang.forEach((p, idx) => {
    phat_tieng_tone(p.not_nhac, goc + idx * 0.24);
    setTimeout(() => {
      ten_hien_tai = \`Thang âm: \${p.ten} (\${p.not_nhac} · \${đổi_tần_số(p.not_nhac).toFixed(1)} Hz)\`;
      bat_sang_phim(p.not_nhac, 180);
      ve_dan();
    }, idx * 240);
  });
});

tao_nut("▶ Hợp âm C–Am–F–G", "#a78bfa", () => {
  bao_dam_am_thanh();
  hằng chuoi = [
    { ten: "C major", not: ["C4", "E4", "G4"] },
    { ten: "A minor", not: ["C4", "E4", "A4"] },
    { ten: "F major", not: ["C4", "F4", "A4"] },
    { ten: "G major", not: ["D4", "G4", "B4"] },
  ];
  hằng goc = Âm_Nhạc.now() + 0.03;
  chuoi.forEach((ha, idx) => {
    hằng t = goc + idx * 0.85;
    ha.not.forEach((n, ni) => phat_tieng_tone(n, t + ni * 0.03));
    setTimeout(() => {
      ten_hien_tai = \`Hợp âm: \${ha.ten} (\${ha.not.join(" · ")})\`;
      ha.not.forEach((n) => bat_sang_phim(n, 620));
      ve_dan();
    }, idx * 850);
  });
});

tao_nut("↻ Đặt lại âm", "#64748b", dat_lai_am_thanh);

hàm cap_nhat_nut() {
  nut_piano.style.borderColor = am_sac === "piano" ? "#38bdf8" : "#475569";
  nut_rhodes.style.borderColor = am_sac === "rhodes" ? "#38bdf8" : "#475569";
  nut_celesta.style.borderColor = am_sac === "celesta" ? "#38bdf8" : "#475569";
}

khi_bấm_chuột((x, y) => {
  nếu (y >= bat_dau_y && y <= bat_dau_y + cao_den) {
    cho (biến j = 0; j < phim_den.length; j++) {
      hằng d = phim_den[j];
      hằng dx = bat_dau_x + (d.vi_tri + 1) * rong_trang - rong_den / 2;
      nếu (x >= dx && x <= dx + rong_den) {
        danh_not(d.not_nhac, d.ten);
        trả_về;
      }
    }
  }
  nếu (y >= bat_dau_y && y <= bat_dau_y + cao_trang) {
    hằng chi_so = Math.floor((x - bat_dau_x) / rong_trang);
    nếu (chi_so >= 0 && chi_so < phim_trang.length) {
      hằng p = phim_trang[chi_so];
      danh_not(p.not_nhac, p.ten);
    }
  }
});

khi_nhấn_phím((phim) => {
  hằng key = phim.toLowerCase();
  hằng pDen = phim_den.find((item) => item.ky_tu === key);
  nếu (pDen) {
    danh_not(pDen.not_nhac, pDen.ten);
    trả_về;
  }
  hằng pTrang = phim_trang.find((item) => item.ky_tu === key);
  nếu (pTrang) {
    danh_not(pTrang.not_nhac, pTrang.ten);
  }
});

ve_dan();
`,
    },
    {
      id: `pack-p5-wave-${now}`,
      name: 'song_am_p5.js',
      folder: 'goi_hoc_tap',
      targetLang: 'javascript',
      universalLang: 'javascript',
      origin: 'universal',
      updatedAt: now - 250,
      content: `// @pack: p5
// Mẫu Nghệ thuật sóng hài hòa (p5.js — nạp cục bộ & lưu đệm offline!)
// Di chuyển chuột trên khung vẽ để đổi tần số sóng và màu sắc.
function setup() {
  createCanvas(560, 340);
  colorMode(HSB, 360, 100, 100, 100);
  noFill();
}

function draw() {
  background(222, 65, 11, 22);
  const cx = width / 2;
  const cy = height / 2;
  const speed = map(mouseX || cx, 0, width, 0.015, 0.075);
  const amp = map(mouseY || cy, 0, height, 18, 86);

  translate(cx, cy);
  for (let ring = 0; ring < 4; ring += 1) {
    const hue = (frameCount * 1.4 + ring * 68) % 360;
    stroke(hue, 82, 96, 78);
    strokeWeight(2.2 - ring * 0.35);

    push();
    rotate(frameCount * speed * (ring % 2 === 0 ? 1 : -0.7));
    const r = 46 + ring * 30 + sin(frameCount * 0.05 + ring) * (amp * 0.25);
    circle(0, 0, r * 2);

    const orbX = cos(frameCount * speed * 1.8 + ring * 1.4) * r;
    const orbY = sin(frameCount * speed * 1.8 + ring * 1.4) * r;
    strokeWeight(8);
    circle(orbX, orbY, 4);
    pop();
  }
}

function mousePressed() {
  background(222, 65, 11, 100);
}
`,
    },
    {
      id: `pack-tone-synth-${now}`,
      name: 'synth_tone.ts',
      folder: 'goi_hoc_tap',
      targetLang: 'typescript',
      universalLang: 'typescript',
      origin: 'universal',
      updatedAt: now - 300,
      content: `// @pack: tone
// Bàn phím hợp âm & arpeggio dùng Tone.js (Reverb + Delay, nạp cục bộ offline!)
interface HopAm {
  ten: string;
  not: string[];
  mau: string;
}

const danhSachHopAm: HopAm[] = [
  { ten: "C maj7 (Đô)", not: ["C4", "E4", "G4", "B4"], mau: "#38bdf8" },
  { ten: "A min7 (La thứ)", not: ["A3", "C4", "E4", "G4"], mau: "#a78bfa" },
  { ten: "F maj7 (Fa)", not: ["F3", "A3", "C4", "E4"], mau: "#34d399" },
  { ten: "G 6 (Sol)", not: ["G3", "B3", "D4", "E4"], mau: "#fbbf24" },
];

const reverb = new Tone.Reverb({ decay: 3.2, wet: 0.35 }).toDestination();
const delay = new Tone.FeedbackDelay("8n", 0.24).connect(reverb);
const filter = new Tone.Filter(2200, "lowpass").connect(delay);

const synth = new Tone.PolySynth(Tone.Synth, {
  oscillator: { type: "triangle" },
  envelope: { attack: 0.02, decay: 0.25, sustain: 0.28, release: 0.95 },
}).connect(filter);
synth.volume.value = -8;

const stage = document.getElementById("vc-stage") || document.body;
const title = document.createElement("div");
title.textContent = "Tone.js Chord Pad — Bấm nút để nghe hợp âm có Reverb & Delay";
title.style.cssText = "color:#e2e8f0;font-weight:600;font-size:14px;text-align:center;";
stage.appendChild(title);

const row = document.createElement("div");
row.style.cssText = "display:flex;flex-wrap:wrap;justify-content:center;gap:10px;max-width:460px;";
stage.appendChild(row);

const status = document.createElement("div");
status.textContent = "Chạm một hợp âm bên trên để bật âm thanh trên trình duyệt.";
status.style.cssText = "color:#94a3b8;font-size:12px;text-align:center;";
stage.appendChild(status);

async function ensureToneReady(): Promise<boolean> {
  try {
    if (Tone.context.state !== "running") {
      await Tone.start();
    }
    if (Tone.context.state !== "running" && typeof Tone.context.resume === "function") {
      await Tone.context.resume();
    }
  } catch {
    // Trình duyệt đang chặn tạm thời, chờ người dùng chạm lại
  }
  const ok = Tone.context.state === "running";
  if (!ok) {
    status.textContent = "Trình duyệt di động đang tạm khóa âm thanh — hãy chạm lại nút thêm 1 lần để bật.";
  }
  return ok;
}

for (const chord of danhSachHopAm) {
  const btn = document.createElement("button");
  btn.textContent = chord.ten;
  btn.style.cssText =
    \`padding:14px 18px;border-radius:10px;border:1px solid \${chord.mau};background:#1e293b;color:#f8fafc;font-weight:600;font-size:13px;cursor:pointer;touch-action:manipulation;\`;
  btn.addEventListener("click", async () => {
    if (!(await ensureToneReady())) return;
    synth.triggerAttackRelease(chord.not, "1.35s");
    status.textContent = \`Đang phát: \${chord.ten} → [\${chord.not.join(", ")}]\`;
    console.log("Phát hợp âm Tone.js:", chord.ten, chord.not);
  });
  row.appendChild(btn);
}

const arpBtn = document.createElement("button");
arpBtn.textContent = "▶ Rải hợp âm (Arpeggio)";
arpBtn.style.cssText =
  "padding:10px 18px;border-radius:8px;border:none;background:#10b981;color:#022c22;font-weight:700;font-size:13px;cursor:pointer;margin-top:6px;touch-action:manipulation;";
arpBtn.addEventListener("click", async () => {
  if (!(await ensureToneReady())) return;
  const notes = ["C4", "E4", "G4", "B4", "E5", "B4", "G4", "E4"];
  const now = Tone.now() + 0.02;
  notes.forEach((n, idx) => {
    synth.triggerAttackRelease(n, "8n", now + idx * 0.16);
  });
  status.textContent = "Đang rải chuỗi nốt C maj7 qua Delay + Reverb...";
});
stage.appendChild(arpBtn);
`,
    },
    {
      id: `pack-chart-js-${now}`,
      name: 'bieu_do_chart.js',
      folder: 'goi_hoc_tap',
      targetLang: 'javascript',
      universalLang: 'javascript',
      origin: 'universal',
      updatedAt: now - 350,
      content: `// @pack: chart
// Biểu đồ tương tác số giờ tự học trong tuần (Chart.js cục bộ offline!)
const stage = document.getElementById("vc-stage") || document.body;
const labels = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "CN"];
const hours = [2.5, 3.0, 2.0, 4.2, 3.8, 5.1, 3.4];

const bar = document.createElement("div");
bar.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;justify-content:center;";
stage.appendChild(bar);

const box = document.createElement("div");
box.style.cssText = "width:100%;max-width:560px;height:300px;background:#1e293b;border:1px solid #334155;border-radius:12px;padding:14px;box-sizing:border-box;";
const canvas = document.createElement("canvas");
box.appendChild(canvas);
stage.appendChild(box);

let currentChart = null;
function renderChart(type) {
  if (currentChart) currentChart.destroy();
  const palette = ["#38bdf8", "#34d399", "#fbbf24", "#a78bfa", "#f472b6", "#22d3ee", "#fb923c"];
  currentChart = new Chart(canvas, {
    type,
    data: {
      labels,
      datasets: [
        {
          label: "Số giờ học lập trình",
          data: hours,
          backgroundColor: type === "line" ? "rgba(56, 189, 248, 0.2)" : palette,
          borderColor: type === "line" ? "#38bdf8" : "#0f172a",
          borderWidth: 2,
          tension: 0.35,
          fill: type === "line",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: "#e2e8f0" } },
        tooltip: { enabled: true },
      },
      scales:
        type === "doughnut"
          ? {}
          : {
              x: { ticks: { color: "#94a3b8" }, grid: { color: "#334155" } },
              y: { beginAtZero: true, ticks: { color: "#94a3b8" }, grid: { color: "#334155" } },
            },
    },
  });
}

[
  { id: "bar", label: "Cột" },
  { id: "line", label: "Đường" },
  { id: "doughnut", label: "Vòng tròn" },
].forEach((mode) => {
  const btn = document.createElement("button");
  btn.textContent = "Biểu đồ " + mode.label;
  btn.style.cssText = "padding:7px 14px;border-radius:8px;border:1px solid #475569;background:#1e293b;color:#f8fafc;font-size:12px;font-weight:600;cursor:pointer;";
  btn.addEventListener("click", () => {
    renderChart(mode.id);
    console.log("Đã chuyển sang biểu đồ:", mode.label);
  });
  bar.appendChild(btn);
});

renderChart("bar");
`,
    },
    {
      id: `pack-kaplay-game-${now}`,
      name: 'game_kaplay.js',
      folder: 'goi_hoc_tap',
      targetLang: 'javascript',
      universalLang: 'javascript',
      origin: 'universal',
      updatedAt: now - 400,
      content: `// @pack: kaplay
// Mini-game 2D Hứng Sao (Kaplay — chạy cục bộ offline!)
// Bấm vào khung game để nhận phím, dùng phím mũi tên ← → để di chuyển và Space để nhảy!
const stage = document.getElementById("vc-stage") || document.body;
kaplay({
  width: 560,
  height: 320,
  background: [15, 23, 42],
  root: stage,
});

setGravity(920);

// Nền đất
add([
  rect(width(), 28),
  pos(0, height() - 28),
  color(30, 41, 59),
  area(),
  body({ isStatic: true }),
]);

// Bệ nhảy nhỏ
add([
  rect(140, 14),
  pos(210, 200),
  color(51, 65, 85),
  area(),
  body({ isStatic: true }),
]);

// Nhân vật chính
const player = add([
  rect(34, 34, { radius: 8 }),
  pos(width() / 2, height() - 80),
  anchor("center"),
  color(56, 189, 248),
  area(),
  body(),
  "player",
]);

let score = 0;
const scoreLabel = add([
  text("Điểm: 0  |  ← → Di chuyển · Space Nhảy", { size: 15 }),
  pos(14, 14),
  color(226, 232, 240),
]);

function spawnStar() {
  add([
    circle(10),
    pos(rand(30, width() - 30), -10),
    anchor("center"),
    color(251, 191, 36),
    area(),
    move(DOWN, rand(110, 175)),
    "star",
  ]);
}

loop(1.05, () => {
  spawnStar();
});

onKeyDown("left", () => {
  player.move(-260, 0);
});
onKeyDown("right", () => {
  player.move(260, 0);
});
onKeyDown("a", () => {
  player.move(-260, 0);
});
onKeyDown("d", () => {
  player.move(260, 0);
});
onKeyPress("space", () => {
  if (player.isGrounded()) player.jump(460);
});
onKeyPress("up", () => {
  if (player.isGrounded()) player.jump(460);
});

player.onCollide("star", (star) => {
  destroy(star);
  score += 1;
  scoreLabel.text = "Điểm: " + score + "  |  ← → Di chuyển · Space Nhảy";
  console.log("Ăn sao! Điểm hiện tại:", score);
});

onUpdate(() => {
  if (player.pos.x < 18) player.pos.x = 18;
  if (player.pos.x > width() - 18) player.pos.x = width() - 18;
});

spawnStar();
`,
    },
    {
      id: `pack-three-3d-${now}`,
      name: 'canh_3d_three.ts',
      folder: 'goi_hoc_tap',
      targetLang: 'typescript',
      universalLang: 'typescript',
      origin: 'universal',
      updatedAt: now - 450,
      content: `// @pack: three
// Hệ Mặt Trời 3D (Three.js + OrbitControls + RoomEnvironment offline!)
// Trái Đất và 7 hành tinh khác quay quanh Mặt Trời, kèm lớp khí quyển & đèn thành phố phát sáng trên Trái Đất.
const stage = document.getElementById("vc-stage") || document.body;
const W = Math.min(640, Math.max(320, window.innerWidth - 36));
const H = 390;

// Kiểm tra WebGL phần mềm (SwiftShader/llvmpipe) để tự điều chỉnh chi phí render nhưng vẫn giữ nguyên cảnh
const isSoftwareGl = (() => {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return true;
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: "high-performance" });
renderer.setSize(W, H);
renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = !isSoftwareGl;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040714);
scene.fog = new THREE.FogExp2(0x040714, 0.0085);

// Bản đồ phản chiếu môi trường vũ trụ dịu để bề mặt đại dương và hành tinh có chiều sâu
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(44, W / H, 0.1, 140);
camera.position.set(0, 12.5, 22.5);

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = !isSoftwareGl;
controls.dampingFactor = 0.06;
controls.minDistance = 2.6;
controls.maxDistance = 44;
controls.update();

// Ánh sáng trung tâm từ Mặt Trời + ánh sáng nền xanh vũ trụ nhẹ
const hemi = new THREE.HemisphereLight(0x60a5fa, 0x090d1a, 0.42);
scene.add(hemi);

const sunLight = new THREE.PointLight(0xfff1d6, 36, 60, 1.1);
sunLight.position.set(0, 0, 0);
scene.add(sunLight);

// Bộ sinh texture thủ tục trên Canvas 2D (0 CDN, 0 ảnh ngoài)
function makeCanvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, isColor = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) draw(ctx);
  const tex = new THREE.CanvasTexture(c);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

// Dải sao nền vũ trụ
const starCount = 1100;
const starPos = new Float32Array(starCount * 3);
const starCol = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const r = 34 + Math.random() * 26;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
  starPos[i * 3 + 1] = r * Math.cos(phi);
  starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  const tint = Math.random();
  starCol[i * 3] = tint > 0.7 ? 0.8 : 1.0;
  starCol[i * 3 + 1] = tint > 0.85 ? 0.88 : tint < 0.2 ? 0.86 : 0.96;
  starCol[i * 3 + 2] = tint < 0.2 ? 0.72 : 1.0;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
starGeo.setAttribute("color", new THREE.BufferAttribute(starCol, 3));
const starMat = new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, opacity: 0.9 });
scene.add(new THREE.Points(starGeo, starMat));

// Hàm tạo hào quang Fresnel (dùng cho Mặt Trời và khí quyển phát sáng của Trái Đất)
function makeGlowMaterial(hexColor: number, power: number, intensity: number, side: number) {
  return new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: new THREE.Color(hexColor) },
      power: { value: power },
      intensity: { value: intensity },
    },
    vertexShader: [
      "varying vec3 vNormal;",
      "varying vec3 vViewPos;",
      "void main() {",
      "  vNormal = normalize(normalMatrix * normal);",
      "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
      "  vViewPos = -mv.xyz;",
      "  gl_Position = projectionMatrix * mv;",
      "}",
    ].join("\\n"),
    fragmentShader: [
      "uniform vec3 glowColor;",
      "uniform float power;",
      "uniform float intensity;",
      "varying vec3 vNormal;",
      "varying vec3 vViewPos;",
      "void main() {",
      "  float ndv = clamp(abs(dot(normalize(vNormal), normalize(vViewPos))), 0.0, 1.0);",
      "  float rim = pow(1.0 - ndv, power);",
      "  gl_FragColor = vec4(glowColor * intensity, rim);",
      "}",
    ].join("\\n"),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side,
  });
}

// 1. Mặt Trời ở trung tâm (nhiều lớp: bề mặt lửa + hào quang + quầng ngoài)
const sunGroup = new THREE.Group();
scene.add(sunGroup);

const sunTex = makeCanvasTex(512, 256, (ctx) => {
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#fb923c");
  g.addColorStop(0.5, "#fde047");
  g.addColorStop(1, "#ea580c");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 256;
    const r = 6 + Math.random() * 22;
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, Math.random() > 0.35 ? "rgba(255,251,235,0.55)" : "rgba(234,88,12,0.5)");
    rg.addColorStop(1, "rgba(251,146,60,0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
});

const sunMesh = new THREE.Mesh(
  new THREE.SphereGeometry(1.9, 40, 28),
  new THREE.MeshBasicMaterial({ map: sunTex })
);
sunGroup.add(sunMesh);

const sunHaloInner = new THREE.Mesh(
  new THREE.SphereGeometry(2.16, 32, 24),
  makeGlowMaterial(0xfbbf24, 2.2, 1.35, THREE.BackSide)
);
sunGroup.add(sunHaloInner);

const sunHaloOuter = new THREE.Mesh(
  new THREE.SphereGeometry(2.85, 32, 24),
  makeGlowMaterial(0xf97316, 3.6, 0.9, THREE.BackSide)
);
sunGroup.add(sunHaloOuter);

// Hàm vẽ đường quỹ đạo quanh Mặt Trời
function createOrbitRing(radius: number, hexColor: number, opacity: number) {
  const segs = 128;
  const pts: number[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push(Math.cos(a) * radius, 0, Math.sin(a) * radius);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  const mat = new THREE.LineBasicMaterial({ color: hexColor, transparent: true, opacity });
  return new THREE.LineLoop(geo, mat);
}

// Hàm sinh texture dải mây / sọc hành tinh
function makeBandedTex(baseHex: string, stripes: string[], spots = 0, spotColor = "#fff") {
  return makeCanvasTex(256, 128, (ctx) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 128);
    stripes.forEach((col, i) => {
      const y = (i / stripes.length) * 128;
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.48;
      ctx.fillRect(0, y, 256, 128 / stripes.length + 3);
    });
    ctx.globalAlpha = 0.55;
    for (let s = 0; s < spots; s++) {
      ctx.fillStyle = spotColor;
      ctx.beginPath();
      ctx.ellipse(Math.random() * 256, 14 + Math.random() * 100, 6 + Math.random() * 14, 3 + Math.random() * 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
}

// Texture đặc biệt cho Trái Đất: bề mặt lục địa/đại dương + bản đồ phát sáng đèn thành phố + lớp mây
const earthSurfaceTex = makeCanvasTex(512, 256, (ctx) => {
  const ocean = ctx.createLinearGradient(0, 0, 0, 256);
  ocean.addColorStop(0, "#0b4f8c");
  ocean.addColorStop(0.5, "#0369a1");
  ocean.addColorStop(1, "#0b4f8c");
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, 512, 256);

  const continents = [
    [95, 76, 46, 30, "#16a34a"],
    [138, 152, 26, 42, "#22c55e"],
    [255, 72, 42, 26, "#15803d"],
    [275, 134, 34, 46, "#65a30d"],
    [358, 78, 76, 36, "#16a34a"],
    [408, 174, 30, 18, "#ca8a04"],
  ] as const;
  continents.forEach(([cx, cy, rx, ry, col]) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.18, cy - ry * 0.12, rx * 0.45, ry * 0.4, -0.25, 0, Math.PI * 2);
    ctx.fill();
  });

  // Hai chỏm băng địa cực
  ctx.fillStyle = "#e0f2fe";
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillRect(0, 240, 512, 16);
});

const earthEmissiveTex = makeCanvasTex(512, 256, (ctx) => {
  ctx.fillStyle = "#082f49";
  ctx.fillRect(0, 0, 512, 256);
  // Quầng phát sáng nhẹ theo lục địa và các chấm đèn đô thị ấm áp
  const hubs = [
    [95, 76], [116, 86], [142, 148], [248, 68], [268, 76],
    [276, 128], [336, 84], [374, 80], [404, 72], [408, 176],
  ];
  hubs.forEach(([hx, hy]) => {
    const rg = ctx.createRadialGradient(hx, hy, 2, hx, hy, 34);
    rg.addColorStop(0, "rgba(125, 211, 252, 0.95)");
    rg.addColorStop(0.45, "rgba(56, 189, 248, 0.45)");
    rg.addColorStop(1, "rgba(8, 47, 73, 0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(hx, hy, 34, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = Math.random() > 0.3 ? "#fef08a" : "#7dd3fc";
      ctx.fillRect(hx + (Math.random() - 0.5) * 38, hy + (Math.random() - 0.5) * 26, 2.2, 2.2);
    }
  });
});

const earthCloudTex = makeCanvasTex(512, 256, (ctx) => {
  ctx.clearRect(0, 0, 512, 256);
  ctx.fillStyle = "rgba(255,255,255,0.68)";
  for (let i = 0; i < 85; i++) {
    ctx.beginPath();
    ctx.ellipse(Math.random() * 512, 20 + Math.random() * 216, 16 + Math.random() * 34, 4 + Math.random() * 9, Math.random() * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
});

interface PlanetState {
  name: string;
  orbitRadius: number;
  orbitSpeed: number;
  spinSpeed: number;
  angle: number;
  pivot: THREE.Group;
  body: THREE.Mesh;
}

const planets: PlanetState[] = [];
const earthGroup = new THREE.Group();
const earthGlowOuterMat = makeGlowMaterial(0x38bdf8, 2.3, 1.55, THREE.BackSide);
const earthGlowRimMat = makeGlowMaterial(0x7dd3fc, 3.2, 0.95, THREE.FrontSide);
let earthMatRef: THREE.MeshStandardMaterial | null = null;
let earthCloudMesh: THREE.Mesh | null = null;
let moonPivot: THREE.Group | null = null;
let earthLight: THREE.PointLight | null = null;

function addPlanet(
  name: string,
  orbitRadius: number,
  radius: number,
  orbitSpeed: number,
  spinSpeed: number,
  startAngle: number,
  material: THREE.Material,
  tilt = 0
) {
  const isEarth = name === "Trái Đất";
  scene.add(createOrbitRing(orbitRadius, isEarth ? 0x38bdf8 : 0x334155, isEarth ? 0.55 : 0.34));

  const pivot = new THREE.Group();
  scene.add(pivot);

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, isEarth ? 40 : 28, isEarth ? 28 : 20), material);
  mesh.rotation.z = tilt;

  if (isEarth) {
    earthGroup.add(mesh);

    // Lớp mây trắng xoay riêng
    earthCloudMesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.032, 36, 24),
      new THREE.MeshStandardMaterial({
        map: earthCloudTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        roughness: 0.9,
        metalness: 0,
      })
    );
    earthCloudMesh.rotation.z = tilt;
    earthGroup.add(earthCloudMesh);

    // Vầng khí quyển xanh dương phát sáng nổi bật quanh Trái Đất
    earthGroup.add(new THREE.Mesh(new THREE.SphereGeometry(radius * 1.28, 36, 24), earthGlowOuterMat));
    earthGroup.add(new THREE.Mesh(new THREE.SphereGeometry(radius * 1.045, 36, 24), earthGlowRimMat));

    // Nguồn sáng xanh nhẹ tỏa ra từ Trái Đất sang Mặt Trăng
    earthLight = new THREE.PointLight(0x38bdf8, 2.2, 4.2, 1.5);
    earthGroup.add(earthLight);

    // Mặt Trăng quay quanh Trái Đất
    moonPivot = new THREE.Group();
    earthGroup.add(moonPivot);
    const moonTex = makeBandedTex("#cbd5e1", ["#94a3b8", "#e2e8f0", "#64748b"], 18, "#475569");
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 20, 16),
      new THREE.MeshStandardMaterial({ map: moonTex, roughness: 0.92, metalness: 0.02 })
    );
    moon.position.set(1.25, 0.08, 0);
    moonPivot.add(moon);

    pivot.add(earthGroup);
  } else {
    pivot.add(mesh);
  }

  // Vành đai Sao Thổ
  if (name === "Sao Thổ") {
    const ringTex = makeCanvasTex(256, 32, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 256, 0);
      g.addColorStop(0, "rgba(217,199,163,0)");
      g.addColorStop(0.2, "rgba(217,199,163,0.75)");
      g.addColorStop(0.45, "rgba(245,233,200,0.88)");
      g.addColorStop(0.55, "rgba(180,155,115,0.28)");
      g.addColorStop(0.8, "rgba(214,193,148,0.72)");
      g.addColorStop(1, "rgba(214,193,148,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 32);
    });
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 1.38, radius * 2.35, 64),
      new THREE.MeshStandardMaterial({
        map: ringTex,
        transparent: true,
        side: THREE.DoubleSide,
        roughness: 0.72,
        metalness: 0.08,
        depthWrite: false,
      })
    );
    ring.rotation.x = Math.PI / 2 - 0.36;
    pivot.add(ring);
  }

  // Vành đai mảnh của Sao Thiên Vương
  if (name === "Sao Thiên Vương") {
    const uRing = new THREE.Mesh(
      new THREE.RingGeometry(radius * 1.45, radius * 1.72, 48),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    uRing.rotation.x = Math.PI / 2 + 0.9;
    pivot.add(uRing);
  }

  const state: PlanetState = { name, orbitRadius, orbitSpeed, spinSpeed, angle: startAngle, pivot, body: mesh };
  pivot.position.set(Math.cos(startAngle) * orbitRadius, 0, Math.sin(startAngle) * orbitRadius);
  planets.push(state);
  return state;
}

earthMatRef = new THREE.MeshStandardMaterial({
  map: earthSurfaceTex,
  emissiveMap: earthEmissiveTex,
  emissive: new THREE.Color(0x38bdf8),
  emissiveIntensity: 0.85,
  roughness: 0.58,
  metalness: 0.08,
});

addPlanet("Sao Thủy", 3.4, 0.28, 0.78, 0.4, 0.5, new THREE.MeshStandardMaterial({ map: makeBandedTex("#94a3b8", ["#64748b", "#cbd5e1", "#78716c"], 16, "#475569"), roughness: 0.92, metalness: 0.04 }));
addPlanet("Sao Kim", 4.9, 0.45, 0.58, -0.25, 2.0, new THREE.MeshStandardMaterial({ map: makeBandedTex("#f59e0b", ["#fde68a", "#d97706", "#fcd34d"], 10, "#fffbeb"), roughness: 0.78, metalness: 0.05 }));
const earthState = addPlanet("Trái Đất", 6.8, 0.68, 0.42, 0.95, 0.9, earthMatRef, 0.41);
addPlanet("Sao Hỏa", 8.8, 0.42, 0.33, 0.85, 3.4, new THREE.MeshStandardMaterial({ map: makeBandedTex("#c2410c", ["#ea580c", "#9a3412", "#fdba74"], 14, "#7c2d12"), roughness: 0.88, metalness: 0.04 }));
addPlanet("Sao Mộc", 11.8, 1.15, 0.2, 1.35, 5.1, new THREE.MeshStandardMaterial({ map: makeBandedTex("#d97706", ["#fef3c7", "#b45309", "#fed7aa", "#92400e"], 4, "#dc2626"), roughness: 0.68, metalness: 0.05 }), 0.05);
addPlanet("Sao Thổ", 14.9, 0.92, 0.145, 1.15, 1.6, new THREE.MeshStandardMaterial({ map: makeBandedTex("#eab308", ["#fef08a", "#ca8a04", "#fde68a", "#a16207"]), roughness: 0.72, metalness: 0.06 }), 0.46);
addPlanet("Sao Thiên Vương", 17.6, 0.58, 0.1, -0.9, 4.0, new THREE.MeshStandardMaterial({ map: makeBandedTex("#67e8f9", ["#22d3ee", "#a5f3fc", "#06b6d4"]), roughness: 0.55, metalness: 0.08 }), 1.2);
addPlanet("Sao Hải Vương", 19.9, 0.56, 0.075, 0.95, 2.7, new THREE.MeshStandardMaterial({ map: makeBandedTex("#2563eb", ["#1d4ed8", "#60a5fa", "#1e40af"], 8, "#dbeafe"), roughness: 0.52, metalness: 0.08 }), 0.49);

// Vành đai tiểu hành tinh giữa Sao Hỏa và Sao Mộc (1 InstancedMesh siêu nhẹ)
const beltCount = 130;
const beltGroup = new THREE.Group();
scene.add(beltGroup);
const rockGeo = new THREE.IcosahedronGeometry(0.08, 0);
const rockMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.92, metalness: 0.08 });
const beltMesh = new THREE.InstancedMesh(rockGeo, rockMat, beltCount);
const dummy = new THREE.Object3D();
const rockColor = new THREE.Color();
for (let i = 0; i < beltCount; i++) {
  const ang = (i / beltCount) * Math.PI * 2 + Math.random() * 0.15;
  const dist = 9.8 + Math.random() * 0.95;
  dummy.position.set(Math.cos(ang) * dist, (Math.random() - 0.5) * 0.45, Math.sin(ang) * dist);
  dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
  const sc = 0.55 + Math.random() * 1.15;
  dummy.scale.set(sc, sc * 0.8, sc);
  dummy.updateMatrix();
  beltMesh.setMatrixAt(i, dummy.matrix);
  const shade = 0.45 + Math.random() * 0.35;
  rockColor.setRGB(shade, shade * 0.96, shade * 0.9);
  beltMesh.setColorAt(i, rockColor);
}
beltMesh.computeBoundingSphere();
beltGroup.add(beltMesh);

// Thanh điều khiển gọn phía dưới khung 3D
const bar = document.createElement("div");
bar.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;justify-content:center;max-width:640px;";
stage.appendChild(bar);

function makeBtn(label: string, borderHex: string, onClick: () => void) {
  const btn = document.createElement("button");
  btn.textContent = label;
  btn.style.cssText = \`padding:6px 11px;border-radius:8px;border:1px solid \${borderHex};background:#1e293b;color:#f8fafc;font-size:12px;font-weight:600;cursor:pointer;touch-action:manipulation;\`;
  btn.addEventListener("click", onClick);
  bar.appendChild(btn);
  return btn;
}

let isPaused = false;
let speedMul = 1;
let glowMode = 2; // 2: Rực, 1: Dịu, 0: Tắt
let focusMode: "all" | "earth" | "sun" = "all";
const goalTarget = new THREE.Vector3(0, 0, 0);
const desiredOffset = new THREE.Vector3(0, 12.5, 22.5);
let camGliding = false;

controls.addEventListener("start", () => {
  camGliding = false;
});

const pauseBtn = makeBtn("⏸ Tạm dừng", "#475569", () => {
  isPaused = !isPaused;
  pauseBtn.textContent = isPaused ? "▶ Tiếp tục" : "⏸ Tạm dừng";
});

const speedBtn = makeBtn("Tốc độ: 1×", "#475569", () => {
  const list = [0.5, 1, 2.5, 4.5];
  const next = list[(list.indexOf(speedMul) + 1) % list.length];
  speedMul = next;
  speedBtn.textContent = "Tốc độ: " + next + "×";
});

const glowBtn = makeBtn("Trái Đất phát sáng: RỰC", "#38bdf8", () => {
  glowMode = (glowMode + 2) % 3;
  if (glowMode === 2) {
    glowBtn.textContent = "Trái Đất phát sáng: RỰC";
    glowBtn.style.borderColor = "#38bdf8";
    earthGlowOuterMat.uniforms.intensity.value = 1.55;
    earthGlowRimMat.uniforms.intensity.value = 0.95;
    if (earthMatRef) earthMatRef.emissiveIntensity = 0.85;
    if (earthLight) earthLight.intensity = 2.2;
  } else if (glowMode === 1) {
    glowBtn.textContent = "Trái Đất phát sáng: Dịu";
    glowBtn.style.borderColor = "#0ea5e9";
    earthGlowOuterMat.uniforms.intensity.value = 0.85;
    earthGlowRimMat.uniforms.intensity.value = 0.45;
    if (earthMatRef) earthMatRef.emissiveIntensity = 0.4;
    if (earthLight) earthLight.intensity = 1.1;
  } else {
    glowBtn.textContent = "Trái Đất phát sáng: Tắt";
    glowBtn.style.borderColor = "#475569";
    earthGlowOuterMat.uniforms.intensity.value = 0;
    earthGlowRimMat.uniforms.intensity.value = 0;
    if (earthMatRef) earthMatRef.emissiveIntensity = 0;
    if (earthLight) earthLight.intensity = 0;
  }
});

makeBtn("Toàn hệ", "#64748b", () => {
  focusMode = "all";
  desiredOffset.set(0, 12.5, 22.5);
  camGliding = true;
});

makeBtn("Cận cảnh Trái Đất", "#38bdf8", () => {
  focusMode = "earth";
  desiredOffset.set(2.2, 1.35, 3.0);
  camGliding = true;
});

makeBtn("Mặt Trời", "#fbbf24", () => {
  focusMode = "sun";
  desiredOffset.set(0, 2.2, 7.2);
  camGliding = true;
});

const clock = new THREE.Clock();
let frameId = 0;
const tmpPos = new THREE.Vector3();

function afterDraw(cb: () => void) {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      frameId = window.setTimeout(poll, 5);
    } else {
      if (sync) gl.deleteSync(sync);
      frameId = window.setTimeout(cb, 80);
    }
  };
  frameId = window.setTimeout(poll, 5);
}

function tick() {
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;
  const moveDt = isPaused ? 0 : dt * speedMul;

  sunMesh.rotation.y += moveDt * 0.18;
  sunHaloInner.scale.setScalar(1 + Math.sin(t * 2.2) * 0.02);
  beltGroup.rotation.y += moveDt * 0.08;

  for (const p of planets) {
    p.angle += p.orbitSpeed * moveDt;
    p.pivot.position.set(Math.cos(p.angle) * p.orbitRadius, 0, Math.sin(p.angle) * p.orbitRadius);
    p.body.rotation.y += p.spinSpeed * moveDt;
  }

  if (earthCloudMesh) earthCloudMesh.rotation.y += moveDt * 1.18;
  if (moonPivot) moonPivot.rotation.y += moveDt * 1.85;

  // Bám mục tiêu mượt khi người dùng chọn Cận cảnh Trái Đất / Mặt Trời / Toàn hệ
  if (focusMode === "earth") {
    goalTarget.copy(earthState.pivot.position);
  } else {
    goalTarget.set(0, 0, 0);
  }
  const dampAlpha = 1 - Math.exp(-5 * dt);
  if (focusMode === "earth" || camGliding) {
    controls.target.lerp(goalTarget, dampAlpha);
  }
  if (camGliding) {
    tmpPos.copy(goalTarget).add(desiredOffset);
    camera.position.lerp(tmpPos, dampAlpha);
    if (camera.position.distanceTo(tmpPos) < 0.12) camGliding = false;
  }

  controls.update();
  renderer.render(scene, camera);
  if (isSoftwareGl) afterDraw(tick);
  else frameId = requestAnimationFrame(tick);
}

window.addEventListener("beforeunload", () => {
  if (frameId) {
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
  }
  controls.dispose();
  renderer.dispose();
});

tick();
`,
    },
  ];
}
