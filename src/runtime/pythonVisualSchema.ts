/**
 * Lược đồ dữ liệu và bộ lọc an toàn cho cầu nối đồ họa Python (ve_hinh) -> SVG khai báo React.
 * Không dùng dangerouslySetInnerHTML hay phân tích HTML/SVG thô từ Python để đảm bảo an toàn XSS.
 */

export const MAX_PYTHON_VISUAL_ITEMS = 800;
export const MAX_POLYLINE_POINTS = 2000;
export const MIN_CANVAS_SIZE = 60;
export const MAX_CANVAS_WIDTH = 1600;
export const MAX_CANVAS_HEIGHT = 1200;

export type PythonTextAnchor = 'start' | 'middle' | 'end';

export type PythonDrawItem =
  | {
      type: 'line';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stroke: string;
      strokeWidth: number;
      opacity?: number;
      strokeDasharray?: string;
    }
  | {
      type: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      fill: string;
      stroke?: string;
      strokeWidth?: number;
      rx?: number;
      opacity?: number;
    }
  | {
      type: 'circle';
      cx: number;
      cy: number;
      r: number;
      fill: string;
      stroke?: string;
      strokeWidth?: number;
      opacity?: number;
    }
  | {
      type: 'polyline';
      points: Array<[number, number]>;
      stroke: string;
      strokeWidth: number;
      fill?: string;
      closed?: boolean;
      opacity?: number;
    }
  | {
      type: 'text';
      x: number;
      y: number;
      text: string;
      fill: string;
      fontSize: number;
      anchor?: PythonTextAnchor;
      weight?: 'normal' | 'bold';
    };

export interface PythonVisualScene {
  width: number;
  height: number;
  bg: string;
  title?: string;
  items: PythonDrawItem[];
}

const SAFE_HEX_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const SAFE_FUNC_COLOR_RE = /^(?:rgba?|hsla?)\(\s*[0-9.%\s,/+-]+\)$/i;
const SAFE_NAMED_COLOR_RE = /^[a-zA-Z]{3,24}$/;
const SAFE_DASH_RE = /^[0-9.,\s]{1,24}$/;

function lamSachSo(value: unknown, fallback: number, min: number, max: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function lamSachDoMo(value: unknown): number | undefined {
  if (value === undefined || value === null) return undefined;
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return undefined;
  const clamped = Math.min(1, Math.max(0, num));
  return clamped < 1 ? clamped : undefined;
}

export function lamSachMauSvg(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  if (trimmed === 'none' || trimmed === 'transparent') return trimmed;
  if (SAFE_HEX_RE.test(trimmed)) return trimmed;
  if (SAFE_FUNC_COLOR_RE.test(trimmed)) return trimmed;
  if (SAFE_NAMED_COLOR_RE.test(trimmed)) return trimmed.toLowerCase();
  return fallback;
}

function lamSachChuoi(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return String(value ?? '').slice(0, maxLen);
  // Loại bỏ ký tự điều khiển vô hình (trừ khoảng trắng thông thường)
  return Array.from(value)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('')
    .slice(0, maxLen);
}

function lamSachItem(raw: unknown): PythonDrawItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const type = obj.type;

  if (type === 'line') {
    const x1 = lamSachSo(obj.x1, NaN, -10000, 10000);
    const y1 = lamSachSo(obj.y1, NaN, -10000, 10000);
    const x2 = lamSachSo(obj.x2, NaN, -10000, 10000);
    const y2 = lamSachSo(obj.y2, NaN, -10000, 10000);
    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) {
      return null;
    }
    const dashRaw = typeof obj.strokeDasharray === 'string' ? obj.strokeDasharray.trim() : '';
    return {
      type: 'line',
      x1,
      y1,
      x2,
      y2,
      stroke: lamSachMauSvg(obj.stroke, '#38bdf8'),
      strokeWidth: lamSachSo(obj.strokeWidth, 2, 0.2, 40),
      opacity: lamSachDoMo(obj.opacity),
      ...(dashRaw && SAFE_DASH_RE.test(dashRaw) ? { strokeDasharray: dashRaw } : {}),
    };
  }

  if (type === 'rect') {
    const x = lamSachSo(obj.x, NaN, -10000, 10000);
    const y = lamSachSo(obj.y, NaN, -10000, 10000);
    const width = lamSachSo(obj.width, NaN, 0, 10000);
    const height = lamSachSo(obj.height, NaN, 0, 10000);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height)) {
      return null;
    }
    const stroke = obj.stroke !== undefined ? lamSachMauSvg(obj.stroke, 'none') : undefined;
    return {
      type: 'rect',
      x,
      y,
      width,
      height,
      fill: lamSachMauSvg(obj.fill, '#38bdf8'),
      stroke,
      strokeWidth: stroke && stroke !== 'none' ? lamSachSo(obj.strokeWidth, 1, 0, 40) : undefined,
      rx: obj.rx !== undefined ? lamSachSo(obj.rx, 0, 0, 200) : undefined,
      opacity: lamSachDoMo(obj.opacity),
    };
  }

  if (type === 'circle') {
    const cx = lamSachSo(obj.cx, NaN, -10000, 10000);
    const cy = lamSachSo(obj.cy, NaN, -10000, 10000);
    const r = lamSachSo(obj.r, NaN, 0, 5000);
    if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(r)) {
      return null;
    }
    const stroke = obj.stroke !== undefined ? lamSachMauSvg(obj.stroke, 'none') : undefined;
    return {
      type: 'circle',
      cx,
      cy,
      r,
      fill: lamSachMauSvg(obj.fill, '#38bdf8'),
      stroke,
      strokeWidth: stroke && stroke !== 'none' ? lamSachSo(obj.strokeWidth, 1, 0, 40) : undefined,
      opacity: lamSachDoMo(obj.opacity),
    };
  }

  if (type === 'polyline') {
    if (!Array.isArray(obj.points) || obj.points.length < 2) return null;
    const points: Array<[number, number]> = [];
    const limit = Math.min(obj.points.length, MAX_POLYLINE_POINTS);
    for (let i = 0; i < limit; i++) {
      const pt = obj.points[i];
      if (!Array.isArray(pt) || pt.length < 2) continue;
      const px = lamSachSo(pt[0], NaN, -10000, 10000);
      const py = lamSachSo(pt[1], NaN, -10000, 10000);
      if (Number.isFinite(px) && Number.isFinite(py)) {
        points.push([px, py]);
      }
    }
    if (points.length < 2) return null;
    return {
      type: 'polyline',
      points,
      stroke: lamSachMauSvg(obj.stroke, '#38bdf8'),
      strokeWidth: lamSachSo(obj.strokeWidth, 2, 0.2, 40),
      fill: lamSachMauSvg(obj.fill, 'none'),
      closed: Boolean(obj.closed),
      opacity: lamSachDoMo(obj.opacity),
    };
  }

  if (type === 'text') {
    const x = lamSachSo(obj.x, NaN, -10000, 10000);
    const y = lamSachSo(obj.y, NaN, -10000, 10000);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const rawAnchor = obj.anchor;
    const anchor: PythonTextAnchor =
      rawAnchor === 'middle' || rawAnchor === 'end' ? rawAnchor : 'start';
    const text = lamSachChuoi(obj.text, 160);
    if (!text) return null;
    return {
      type: 'text',
      x,
      y,
      text,
      fill: lamSachMauSvg(obj.fill, '#f8fafc'),
      fontSize: lamSachSo(obj.fontSize, 13, 6, 72),
      anchor,
      weight: obj.weight === 'bold' ? 'bold' : 'normal',
    };
  }

  return null;
}

/**
 * Chuẩn hóa và kiểm duyệt dữ liệu khung vẽ SVG từ Python trước khi render bằng React JSX.
 */
export function chuanHoaPythonVisual(raw: unknown): PythonVisualScene | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const width = lamSachSo(obj.width, 480, MIN_CANVAS_SIZE, MAX_CANVAS_WIDTH);
  const height = lamSachSo(obj.height, 320, MIN_CANVAS_SIZE, MAX_CANVAS_HEIGHT);
  const bg = lamSachMauSvg(obj.bg, '#0f172a');
  const title = typeof obj.title === 'string' ? lamSachChuoi(obj.title, 100) : '';

  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items: PythonDrawItem[] = [];
  for (let i = 0; i < rawItems.length && items.length < MAX_PYTHON_VISUAL_ITEMS; i++) {
    const valid = lamSachItem(rawItems[i]);
    if (valid) items.push(valid);
  }

  return {
    width,
    height,
    bg,
    ...(title ? { title } : {}),
    items,
  };
}
