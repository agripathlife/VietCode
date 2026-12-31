import { tachSoDongLoiPython } from './taoSrcDoc';

const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
const PYODIDE_MODULE_URL = `${PYODIDE_INDEX_URL}pyodide.mjs`;

interface PyodideInstance {
  setStdout: (options: { batched: (msg: string) => void }) => void;
  setStderr: (options: { batched: (msg: string) => void }) => void;
  runPythonAsync: (code: string) => Promise<unknown>;
  globals?: {
    set: (name: string, value: unknown) => void;
  };
}

interface PyodideModule {
  loadPyodide: (config: { indexURL: string }) => Promise<PyodideInstance>;
}

export type PyodideWorkerRequest = {
  type: 'run';
  runId: string;
  code: string;
};

export type PyodideWorkerResponse =
  | { type: 'status'; runId: string; message: string }
  | { type: 'ready'; runId: string }
  | { type: 'stdout'; runId: string; line: string }
  | { type: 'stderr'; runId: string; line: string; vnLine?: number }
  | { type: 'visual'; runId: string; scene: unknown }
  | { type: 'done'; runId: string }
  | { type: 'error'; runId: string; message: string; vnLine?: number };

// Mô-đun Python ve_hinh gọn nhẹ (~0 KB tải thêm), chạy hoàn toàn trong bộ nhớ Pyodide Worker
const VE_HINH_BOOTSTRAP_PY = `
import json as _json
import math as _math
import sys as _sys
import types as _types

_ve_hinh_mod = _types.ModuleType("ve_hinh")

_khung = {
    "width": 480,
    "height": 320,
    "bg": "#0f172a",
    "title": "",
    "items": [],
}
_da_dung = False
_cac_rua = []

def _gioi_han_items():
    return len(_khung["items"]) < 800

def _dat_lai_mac_dinh():
    global _da_dung
    _khung["width"] = 480
    _khung["height"] = 320
    _khung["bg"] = "#0f172a"
    _khung["title"] = ""
    _khung["items"] = []
    _cac_rua.clear()
    _da_dung = False

def _gui_scene():
    fn = globals().get("__vncode_emit_visual")
    if callable(fn):
        fn(_json.dumps(_khung, ensure_ascii=False))

def _dinh_dang_so(v):
    if abs(v - round(v)) < 1e-9:
        return str(int(round(v)))
    return f"{v:.1f}"

def tao_khung(rong=480, cao=320, nen="#0f172a", tieu_de=""):
    global _da_dung
    _khung["width"] = max(60, min(1600, float(rong)))
    _khung["height"] = max(60, min(1200, float(cao)))
    _khung["bg"] = str(nen)
    _khung["title"] = str(tieu_de or "")
    _khung["items"] = []
    _cac_rua.clear()
    _da_dung = True
    _gui_scene()

def xoa_khung(nen=None):
    global _da_dung
    if nen is not None:
        _khung["bg"] = str(nen)
    _khung["items"] = []
    _cac_rua.clear()
    _da_dung = True
    _gui_scene()

def ve_duong(x1, y1, x2, y2, mau="#38bdf8", do_day=2, do_mo=1.0, net_dut=None):
    global _da_dung
    if not _gioi_han_items():
        return
    item = {
        "type": "line",
        "x1": round(float(x1), 2),
        "y1": round(float(y1), 2),
        "x2": round(float(x2), 2),
        "y2": round(float(y2), 2),
        "stroke": str(mau),
        "strokeWidth": float(do_day),
        "opacity": float(do_mo),
    }
    if net_dut:
        item["strokeDasharray"] = str(net_dut)
    _khung["items"].append(item)
    _da_dung = True

def ve_hinh_chu_nhat(x, y, rong, cao, mau_to="#38bdf8", mau_vien="none", do_day_vien=1, bo_goc=0, do_mo=1.0):
    global _da_dung
    if not _gioi_han_items():
        return
    _khung["items"].append({
        "type": "rect",
        "x": round(float(x), 2),
        "y": round(float(y), 2),
        "width": round(max(0.0, float(rong)), 2),
        "height": round(max(0.0, float(cao)), 2),
        "fill": str(mau_to),
        "stroke": str(mau_vien),
        "strokeWidth": float(do_day_vien),
        "rx": float(bo_goc),
        "opacity": float(do_mo),
    })
    _da_dung = True

def ve_hinh_tron(cx, cy, r, mau_to="#38bdf8", mau_vien="none", do_day_vien=1, do_mo=1.0):
    global _da_dung
    if not _gioi_han_items():
        return
    _khung["items"].append({
        "type": "circle",
        "cx": round(float(cx), 2),
        "cy": round(float(cy), 2),
        "r": round(max(0.0, float(r)), 2),
        "fill": str(mau_to),
        "stroke": str(mau_vien),
        "strokeWidth": float(do_day_vien),
        "opacity": float(do_mo),
    })
    _da_dung = True

def ve_da_giac(danh_sach_diem, mau_to="none", mau_vien="#38bdf8", do_day_vien=2, khep_kin=True, do_mo=1.0):
    global _da_dung
    if not _gioi_han_items():
        return
    diem = [[round(float(p[0]), 2), round(float(p[1]), 2)] for p in danh_sach_diem]
    if len(diem) < 2:
        return
    _khung["items"].append({
        "type": "polyline",
        "points": diem,
        "stroke": str(mau_vien),
        "strokeWidth": float(do_day_vien),
        "fill": str(mau_to),
        "closed": bool(khep_kin),
        "opacity": float(do_mo),
    })
    _da_dung = True

def ve_chu(x, y, noi_dung, mau="#f8fafc", co_chu=13, can_le="start", dam=False):
    global _da_dung
    if not _gioi_han_items():
        return
    _khung["items"].append({
        "type": "text",
        "x": round(float(x), 2),
        "y": round(float(y), 2),
        "text": str(noi_dung),
        "fill": str(mau),
        "fontSize": float(co_chu),
        "anchor": str(can_le),
        "weight": "bold" if dam else "normal",
    })
    _da_dung = True

def ve_cot(nhan, gia_tri, tieu_de="", mau="#38bdf8", nen="#0f172a", don_vi=""):
    nhan_ds = list(nhan)
    val_ds = [float(v) for v in gia_tri]
    n = min(len(nhan_ds), len(val_ds))
    w, h = 520, 320
    tao_khung(w, h, nen, tieu_de)
    if n == 0:
        return
    pad_l, pad_r, pad_t, pad_b = 54, 24, (48 if tieu_de else 28), 46
    plot_w = w - pad_l - pad_r
    plot_h = h - pad_t - pad_b
    max_v = max(val_ds[:n])
    if max_v <= 0:
        max_v = 1.0
    max_axis = max_v * 1.15

    if tieu_de:
        ve_chu(w / 2, 26, tieu_de, "#f1f5f9", 15, "middle", True)

    for i in range(5):
        frac = i / 4.0
        y = pad_t + plot_h - frac * plot_h
        ve_duong(pad_l, y, w - pad_r, y, "#334155", 1, 0.55, "4 4" if i > 0 else None)
        lbl = _dinh_dang_so(frac * max_axis)
        ve_chu(pad_l - 8, y + 4, lbl, "#94a3b8", 11, "end")

    step = plot_w / n
    bar_w = max(8.0, min(58.0, step * 0.62))
    palette = mau if isinstance(mau, (list, tuple)) else [mau]

    for i in range(n):
        v = max(0.0, val_ds[i])
        bh = (v / max_axis) * plot_h
        x = pad_l + i * step + (step - bar_w) / 2.0
        y = pad_t + plot_h - bh
        c = str(palette[i % len(palette)])
        ve_hinh_chu_nhat(x, y, bar_w, bh, c, "none", 0, 5, 0.94)
        txt_val = _dinh_dang_so(val_ds[i]) + (f" {don_vi}" if don_vi else "")
        ve_chu(x + bar_w / 2.0, y - 7, txt_val, "#e2e8f0", 10.5, "middle", True)
        ve_chu(x + bar_w / 2.0, pad_t + plot_h + 18, str(nhan_ds[i]), "#cbd5e1", 11, "middle")

    _gui_scene()

def ve_duong_bieu_do(nhan, gia_tri, tieu_de="", mau="#34d399", nen="#0f172a", don_vi="", to_diem=True):
    nhan_ds = list(nhan)
    val_ds = [float(v) for v in gia_tri]
    n = min(len(nhan_ds), len(val_ds))
    w, h = 520, 320
    tao_khung(w, h, nen, tieu_de)
    if n == 0:
        return
    pad_l, pad_r, pad_t, pad_b = 54, 26, (48 if tieu_de else 28), 46
    plot_w = w - pad_l - pad_r
    plot_h = h - pad_t - pad_b
    min_v = min(0.0, min(val_ds[:n]))
    max_v = max(val_ds[:n])
    span = max(1e-6, (max_v - min_v) * 1.15)

    if tieu_de:
        ve_chu(w / 2, 26, tieu_de, "#f1f5f9", 15, "middle", True)

    for i in range(5):
        frac = i / 4.0
        y = pad_t + plot_h - frac * plot_h
        ve_duong(pad_l, y, w - pad_r, y, "#334155", 1, 0.55, "4 4" if i > 0 else None)
        lbl = _dinh_dang_so(min_v + frac * span)
        ve_chu(pad_l - 8, y + 4, lbl, "#94a3b8", 11, "end")

    pts = []
    for i in range(n):
        x = pad_l + (plot_w / 2.0 if n == 1 else (i / (n - 1)) * plot_w)
        y = pad_t + plot_h - ((val_ds[i] - min_v) / span) * plot_h
        pts.append((x, y))

    if len(pts) >= 2:
        area_pts = [(pts[0][0], pad_t + plot_h)] + pts + [(pts[-1][0], pad_t + plot_h)]
        ve_da_giac(area_pts, mau, "none", 0, True, 0.14)
        ve_da_giac(pts, "none", mau, 2.8, False, 1.0)

    for i, (x, y) in enumerate(pts):
        if to_diem:
            ve_hinh_tron(x, y, 4.5, mau, nen, 1.5, 1.0)
        txt_val = _dinh_dang_so(val_ds[i]) + (f" {don_vi}" if don_vi else "")
        ve_chu(x, y - 10, txt_val, "#e2e8f0", 10.5, "middle", True)
        ve_chu(x, pad_t + plot_h + 18, str(nhan_ds[i]), "#cbd5e1", 11, "middle")

    _gui_scene()

class Rua:
    def __init__(self, x=None, y=None, mau="#38bdf8", do_day=2, goc=-90):
        self.x = _khung["width"] / 2.0 if x is None else float(x)
        self.y = _khung["height"] / 2.0 if y is None else float(y)
        self._mau = str(mau)
        self._do_day = float(do_day)
        self._goc = float(goc)
        self._dang_ha = True
        self._doan = [[round(self.x, 2), round(self.y, 2)]]
        _cac_rua.append(self)

    def _chot_doan(self):
        global _da_dung
        if len(self._doan) >= 2 and _gioi_han_items():
            _khung["items"].append({
                "type": "polyline",
                "points": list(self._doan),
                "stroke": self._mau,
                "strokeWidth": self._do_day,
                "fill": "none",
                "closed": False,
                "opacity": 1.0,
            })
            _da_dung = True
        self._doan = [[round(self.x, 2), round(self.y, 2)]]

    def tien(self, khoang_cach):
        rad = _math.radians(self._goc)
        self.x += _math.cos(rad) * float(khoang_cach)
        self.y += _math.sin(rad) * float(khoang_cach)
        if self._dang_ha:
            self._doan.append([round(self.x, 2), round(self.y, 2)])
            if len(self._doan) >= 400:
                self._chot_doan()
        else:
            self._doan = [[round(self.x, 2), round(self.y, 2)]]

    def lui(self, khoang_cach):
        self.tien(-float(khoang_cach))

    def quay_phai(self, goc):
        self._goc += float(goc)

    def quay_trai(self, goc):
        self._goc -= float(goc)

    def dat_goc(self, goc):
        self._goc = float(goc)

    def dat_vi_tri(self, x, y):
        nx, ny = float(x), float(y)
        self.x, self.y = nx, ny
        if self._dang_ha:
            self._doan.append([round(nx, 2), round(ny, 2)])
        else:
            self._chot_doan()

    def nhac_but(self):
        if self._dang_ha:
            self._chot_doan()
        self._dang_ha = False

    def ha_but(self):
        if not self._dang_ha:
            self._doan = [[round(self.x, 2), round(self.y, 2)]]
        self._dang_ha = True

    def mau_but(self, mau):
        mau_moi = str(mau)
        if mau_moi != self._mau:
            self._chot_doan()
            self._mau = mau_moi

    def do_day(self, px):
        d_moi = float(px)
        if d_moi != self._do_day:
            self._chot_doan()
            self._do_day = d_moi

    def to_tron(self, r, mau=None):
        ve_hinh_tron(self.x, self.y, r, self._mau if mau is None else mau)

    def hoan_tat(self):
        self._chot_doan()
        hien_thi()

def hien_thi():
    for r in _cac_rua:
        r._chot_doan()
    _gui_scene()

def _tu_dong_gui():
    for r in _cac_rua:
        r._chot_doan()
    if _da_dung:
        _gui_scene()

_ve_hinh_mod.tao_khung = tao_khung
_ve_hinh_mod.xoa_khung = xoa_khung
_ve_hinh_mod.ve_duong = ve_duong
_ve_hinh_mod.ve_hinh_chu_nhat = ve_hinh_chu_nhat
_ve_hinh_mod.ve_hinh_tron = ve_hinh_tron
_ve_hinh_mod.ve_da_giac = ve_da_giac
_ve_hinh_mod.ve_chu = ve_chu
_ve_hinh_mod.ve_cot = ve_cot
_ve_hinh_mod.ve_duong_bieu_do = ve_duong_bieu_do
_ve_hinh_mod.Rua = Rua
_ve_hinh_mod.hien_thi = hien_thi
_ve_hinh_mod._dat_lai_mac_dinh = _dat_lai_mac_dinh
_ve_hinh_mod._tu_dong_gui = _tu_dong_gui

_sys.modules["ve_hinh"] = _ve_hinh_mod
`;

let pyodideInstance: PyodideInstance | null = null;
let loadingPromise: Promise<PyodideInstance> | null = null;
let currentRunId = '';

function post(msg: PyodideWorkerResponse): void {
  self.postMessage(msg);
}

async function ensurePyodide(runId: string): Promise<PyodideInstance> {
  if (pyodideInstance) return pyodideInstance;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    post({
      type: 'status',
      runId,
      message:
        'Đang nạp Pyodide (WebAssembly Python) trong luồng nền lần đầu (bản build PWA sẽ tự cache cho lần sau)...',
    });

    const mod = (await import(/* @vite-ignore */ PYODIDE_MODULE_URL)) as PyodideModule;
    if (typeof mod.loadPyodide !== 'function') {
      throw new Error('Pyodide đã tải nhưng không tìm thấy hàm loadPyodide.');
    }
    const instance = await mod.loadPyodide({ indexURL: PYODIDE_INDEX_URL });

    // Gắn cầu nối đẩy dữ liệu SVG JSON trực tiếp từ Python Worker về giao diện chính
    instance.globals?.set('__vncode_emit_visual', (jsonStr: unknown) => {
      if (typeof jsonStr !== 'string' || !currentRunId) return;
      try {
        const scene = JSON.parse(jsonStr) as unknown;
        post({ type: 'visual', runId: currentRunId, scene });
      } catch {
        // Bỏ qua payload JSON không hợp lệ
      }
    });
    await instance.runPythonAsync(VE_HINH_BOOTSTRAP_PY);

    pyodideInstance = instance;
    post({ type: 'ready', runId });
    post({
      type: 'status',
      runId,
      message: 'Pyodide đã sẵn sàng trên Web Worker (tích hợp sẵn mô-đun vẽ SVG ve_hinh).',
    });
    return instance;
  })();

  try {
    return await loadingPromise;
  } catch (err) {
    loadingPromise = null;
    throw err;
  }
}

self.addEventListener('message', async (ev: MessageEvent<PyodideWorkerRequest>) => {
  const data = ev.data;
  if (!data || data.type !== 'run') return;

  const { runId, code } = data;
  currentRunId = runId;
  try {
    const py = await ensurePyodide(runId);

    // Đặt lại khung ve_hinh riêng biệt trước khi chạy để không làm lệch số dòng lỗi mã người dùng
    await py.runPythonAsync('import ve_hinh; ve_hinh._dat_lai_mac_dinh()');

    py.setStdout({
      batched: (msg: string) => {
        post({ type: 'stdout', runId, line: msg });
      },
    });

    py.setStderr({
      batched: (msg: string) => {
        post({ type: 'stderr', runId, line: msg, vnLine: tachSoDongLoiPython(msg) });
      },
    });

    await py.runPythonAsync(code);
    await py.runPythonAsync('import ve_hinh; ve_hinh._tu_dong_gui()');
    post({ type: 'done', runId });
  } catch (err) {
    const text = err instanceof Error ? err.message : String(err);
    post({ type: 'error', runId, message: text, vnLine: tachSoDongLoiPython(text) });
  }
});
