import type { ProjectFile, TargetLang, UniversalLang } from '../types';

export const KHOA_CORS_PROXY_STORAGE = 'vietcode_cors_proxy_url_v1';
export const URL_CAU_NOI_LOCAL_MAC_DINH = 'http://127.0.0.1:4321/?url={url}';
export const MAX_HTML_BYTES = 1024 * 1024; // 1 MB
export const MAX_ASSET_BYTES = 512 * 1024; // 512 KB
export const MAX_ASSET_COUNT = 24;
export const FETCH_TIMEOUT_MS = 12000;

export interface TaiNguyenPhatHien {
  loai: 'css' | 'js' | 'svg' | 'img';
  rawRef: string;
  absoluteUrl: string;
  sameOrigin: boolean;
  localRelativePath: string; // Ví dụ: assets/style.css
}

export interface KetQuaPhanTichHtml {
  htmlDaChuanHoa: string;
  taiNguyenCanTai: TaiNguyenPhatHien[];
  taiNguyenNgoaiNguon: string[];
  taiNguyenAnhGoc: string[];
  removedOverlays: string[];
  title: string;
}

export interface TienDoNhapUrl {
  giaiDoan: 'html' | 'assets' | 'done';
  daTai: number;
  tong: number;
  urlHienTai: string;
}

export interface KetQuaNhapWebsite {
  ok: true;
  files: ProjectFile[];
  folderName: string;
  entryFileName: string;
  baseUrl: string;
  usedProxy: boolean;
  downloadedAssets: string[];
  skippedAssets: Array<{ url: string; reason: string }>;
  removedOverlays: string[];
  summary: string;
}

export interface LoiNhapWebsite {
  ok: false;
  reason: 'invalid' | 'cors' | 'http' | 'timeout' | 'size' | 'empty' | 'aborted';
  message: string;
  statusCode?: number;
  canTryProxy: boolean;
}

export type PhanHoiNhapWebsite = KetQuaNhapWebsite | LoiNhapWebsite;

const PRIVATE_HOST_RE =
  /^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|::1|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|169\.254\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|.*\.local)$/i;

/**
 * Chuẩn hóa và kiểm tra URL website đầu vào (chỉ cho phép http/https).
 */
export function chuanHoaUrlWebsite(rawInput: string): URL | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // Chặn sớm các scheme nguy hiểm hoặc không phải trang web
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return null;
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.') && !PRIVATE_HOST_RE.test(parsed.hostname)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Kiểm tra hostname có phải địa chỉ nội bộ/loopback hay không
 * (không bao giờ chuyển tiếp URL nội bộ sang CORS proxy bên ngoài).
 */
export function laDiaChiNoiBo(url: URL): boolean {
  return PRIVATE_HOST_RE.test(url.hostname.replace(/^\[|\]$/g, ''));
}

/**
 * Chuẩn hóa URL CORS proxy do người dùng cấu hình (hỗ trợ `{url}` hoặc nối chuỗi ở cuối).
 */
export function chuanHoaProxyTemplate(rawProxy: string): string | null {
  const trimmed = rawProxy.trim();
  if (!trimmed) return null;
  const sample = trimmed.includes('{url}')
    ? trimmed.replace('{url}', encodeURIComponent('https://example.com'))
    : `${trimmed}${encodeURIComponent('https://example.com')}`;
  try {
    const parsed = new URL(sample);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return trimmed;
  } catch {
    return null;
  }
}

/**
 * Kiểm tra xem URL proxy/cầu nối có chạy ngay trên loopback của máy người dùng hay không.
 * Chỉ khi là cầu nối localhost mới được phép chuyển tiếp URL dev server nội bộ (--allow-local).
 */
export function laProxyNoiBo(rawProxy: string): boolean {
  const valid = chuanHoaProxyTemplate(rawProxy);
  if (!valid) return false;
  const sample = valid.includes('{url}')
    ? valid.replace('{url}', encodeURIComponent('https://example.com'))
    : `${valid}${encodeURIComponent('https://example.com')}`;
  try {
    const parsed = new URL(sample);
    const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1';
  } catch {
    return false;
  }
}

/**
 * Kiểm tra trạng thái hoạt động của Cầu nối localhost thông qua endpoint `/health`.
 */
export async function kiemTraCauNoiLocal(
  rawProxy = URL_CAU_NOI_LOCAL_MAC_DINH
): Promise<{ ok: boolean; allowLocal?: boolean; message: string }> {
  const valid = chuanHoaProxyTemplate(rawProxy);
  if (!valid || !laProxyNoiBo(valid)) {
    return { ok: false, message: 'Địa chỉ này không phải Cầu nối localhost (127.0.0.1 / localhost).' };
  }
  const sample = valid.includes('{url}')
    ? valid.replace('{url}', encodeURIComponent('https://example.com'))
    : `${valid}${encodeURIComponent('https://example.com')}`;
  let healthUrl = 'http://127.0.0.1:4321/health';
  try {
    const parsed = new URL(sample);
    healthUrl = `${parsed.origin}/health`;
  } catch {
    return { ok: false, message: 'URL Cầu nối local không hợp lệ.' };
  }

  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), 1600);
  try {
    const res = await fetch(healthUrl, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, message: `Cầu nối phản hồi lỗi HTTP ${res.status}.` };
    }
    const data = (await res.json().catch(() => null)) as
      | { ok?: boolean; service?: string; allowLocal?: boolean }
      | null;
    if (data && data.ok) {
      return {
        ok: true,
        allowLocal: Boolean(data.allowLocal),
        message: data.allowLocal
          ? 'Cầu nối local đang chạy (hỗ trợ cả web ngoài & dev server localhost).'
          : 'Cầu nối local đang chạy (sẵn sàng tải web chặn CORS).',
      };
    }
    return { ok: false, message: 'Phản hồi từ cổng này không đúng định dạng VietCode Local Bridge.' };
  } catch {
    return {
      ok: false,
      message: 'Chưa thấy Cầu nối local hoạt động. Hãy mở terminal và chạy: npm run bridge',
    };
  } finally {
    globalThis.clearTimeout(timer);
  }
}

/**
 * Ghép URL đích vào mẫu CORS proxy hoặc Cầu nối localhost đã kiểm tra hợp lệ.
 * Tuyệt đối không chuyển tiếp URL nội bộ sang proxy từ xa bên ngoài.
 */
export function taoUrlQuaProxy(targetUrl: string, proxyTemplate: string): string | null {
  const validProxy = chuanHoaProxyTemplate(proxyTemplate);
  const validTarget = chuanHoaUrlWebsite(targetUrl);
  if (!validProxy || !validTarget) return null;
  if (laDiaChiNoiBo(validTarget) && !laProxyNoiBo(validProxy)) return null;

  const encoded = encodeURIComponent(validTarget.toString());
  if (validProxy.includes('{url}')) {
    return validProxy.replaceAll('{url}', encoded);
  }
  return `${validProxy}${encoded}`;
}

/**
 * Đọc cấu hình CORS proxy mặc định từ biến môi trường build-time (`VITE_CORS_PROXY_URL`)
 * nếu người triển khai tự cấu hình relay riêng (tương thích cả Vite lẫn Node test runner).
 */
export function layCorsProxyMacDinh(): string {
  try {
    const meta = import.meta as ImportMeta & { env?: Record<string, string | undefined> };
    const envVal = meta.env?.VITE_CORS_PROXY_URL;
    return typeof envVal === 'string' ? envVal.trim() : '';
  } catch {
    return '';
  }
}

const HMR_URL_PATTERNS: RegExp[] = [
  /\/@vite\/client\b/i,
  /\/@vite\//i,
  /\/@react-refresh\b/i,
  /\/@id\//i,
  /\/node_modules\/\.vite\//i,
  /vite-plugin-checker/i,
  /vite-error-overlay/i,
  /webpack-dev-server/i,
  /webpack-hot-middleware/i,
  /\.hot-update\.(?:js|json)\b/i,
  /sockjs-node/i,
  /browser-sync/i,
  /livereload(?:\.min)?\.js\b/i,
  /\/_next\/webpack-hmr\b/i,
];

const HMR_INLINE_MARKERS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'React Refresh preamble', pattern: /\bRefreshRuntime\b|__vite_plugin_react_preamble_installed__/ },
  { label: 'Vite HMR client', pattern: /\bimport\.meta\.hot\b|\/@vite\/client|vite-error-overlay/ },
  { label: 'Webpack HMR', pattern: /\bwebpackHotUpdate\b|webpack-dev-server|__webpack_hot_middleware/ },
  { label: 'HMR WebSocket', pattern: /new\s+WebSocket\s*\([^)]*(?:\/@vite|sockjs|webpack-hmr|livereload|browser-sync)/i },
];

const OVERLAY_CUSTOM_TAGS = [
  'vite-error-overlay',
  'nextjs-portal',
  'vite-plugin-checker-error-overlay',
  'react-error-overlay',
];

const OVERLAY_DIV_IDS = [
  'webpack-dev-server-client-overlay',
  'webpack-dev-server-client-overlay-div',
  'vite-plugin-checker-error-overlay',
  '__react_refresh_error_overlay__',
  '__next_error__',
  '__next-build-watcher',
  '__bs_notify__',
];

/**
 * Kiểm tra URL tài nguyên có thuộc nhóm HMR / dev server overlay hay không
 * để loại bỏ ngay khi nhập HTML, tránh tải tệp chết vào dự án.
 */
export function laTaiNguyenHmr(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  return HMR_URL_PATTERNS.some((re) => re.test(trimmed));
}

/**
 * Xóa an toàn một thẻ `<div id="...">...</div>` bằng bộ đếm thẻ mở/đóng cân bằng,
 * tránh cắt nhầm các thẻ `<div>` anh em hoặc thẻ cha của trang thật.
 */
function xoaTheDivTheoIdCanBang(
  html: string,
  targetId: string
): { html: string; count: number } {
  const escapedId = targetId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const openRe = new RegExp(
    `<div\\b[^>]*\\bid\\s*=\\s*(?:"${escapedId}"|'${escapedId}'|${escapedId}(?=[\\s>]))[^>]*>`,
    'gi'
  );
  let count = 0;
  let result = '';
  let cursor = 0;

  while (cursor < html.length) {
    openRe.lastIndex = cursor;
    const match = openRe.exec(html);
    if (!match) {
      result += html.slice(cursor);
      break;
    }

    const startIdx = match.index;
    const openEnd = startIdx + match[0].length;
    result += html.slice(cursor, startIdx);

    // Tự đóng kiểu <div ... />
    if (match[0].trimEnd().endsWith('/>')) {
      cursor = openEnd;
      count += 1;
      continue;
    }

    // Quét tìm thẻ </div> tương ứng bằng biến đếm độ sâu
    const tagRe = /<\/?div\b[^>]*>/gi;
    tagRe.lastIndex = openEnd;
    let depth = 1;
    let endIdx = html.length;
    let tagMatch: RegExpExecArray | null;
    while ((tagMatch = tagRe.exec(html)) !== null) {
      const token = tagMatch[0];
      if (/^<\/div/i.test(token)) {
        depth -= 1;
        if (depth === 0) {
          endIdx = tagMatch.index + token.length;
          break;
        }
      } else if (!token.trimEnd().endsWith('/>')) {
        depth += 1;
      }
    }

    cursor = endIdx;
    count += 1;
  }

  return { html: result, count };
}

/**
 * Loại bỏ các overlay HMR/dev server (Vite, React Refresh, Webpack, Next.js dev, BrowserSync)
 * và thẻ `<meta http-equiv="Content-Security-Policy">` để Live Preview của VietCode chạy sạch sẽ.
 */
export function lamSachOverlayHmrVaCsp(rawHtml: string): {
  html: string;
  removedCount: number;
  removedItems: string[];
} {
  let html = rawHtml;
  const removedItems: string[] = [];
  const ghiNhan = (label: string) => {
    if (!removedItems.includes(label)) removedItems.push(label);
  };
  let removedCount = 0;

  // 1) Gỡ thẻ <meta http-equiv="Content-Security-Policy" ...> (chỉ chặn tính năng soi/live reload trong srcDoc)
  html = html.replace(/<meta\b([^>]*?)\/?>/gi, (full, attrs: string) => {
    const httpEquiv = layThuocTinh(attrs, 'http-equiv');
    if (httpEquiv && httpEquiv.toLowerCase() === 'content-security-policy') {
      removedCount += 1;
      ghiNhan('meta CSP');
      return '';
    }
    return full;
  });

  // 2) Gỡ thẻ <link> trỏ tới HMR / dev server
  html = html.replace(/<link\b([^>]*?)\/?>/gi, (full, attrs: string) => {
    const href = layThuocTinh(attrs, 'href');
    if (href && laTaiNguyenHmr(href)) {
      removedCount += 1;
      ghiNhan(`link HMR (${href.slice(0, 48)})`);
      return '';
    }
    return full;
  });

  // 3) Gỡ thẻ <script> ngoài hoặc inline chứa bootstrap HMR / dev overlay
  html = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (full, attrs: string, body: string) => {
    const src = layThuocTinh(attrs, 'src');
    if (src && laTaiNguyenHmr(src)) {
      removedCount += 1;
      ghiNhan(`script HMR (${src.slice(0, 48)})`);
      return '';
    }
    if (!src && body.trim()) {
      const hit = HMR_INLINE_MARKERS.find((m) => m.pattern.test(body));
      if (hit) {
        removedCount += 1;
        ghiNhan(`inline ${hit.label}`);
        return '';
      }
    }
    return full;
  });

  // 4) Gỡ custom element overlay (<vite-error-overlay>, <nextjs-portal>, ...)
  for (const tag of OVERLAY_CUSTOM_TAGS) {
    const re = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>|<${tag}\\b[^>]*\\/?>`, 'gi');
    html = html.replace(re, () => {
      removedCount += 1;
      ghiNhan(`<${tag}>`);
      return '';
    });
  }

  // 5) Gỡ div overlay có id quen thuộc (dùng quét thẻ cân bằng để không nuốt phần nội dung thật)
  for (const id of OVERLAY_DIV_IDS) {
    const cleaned = xoaTheDivTheoIdCanBang(html, id);
    if (cleaned.count > 0) {
      html = cleaned.html;
      removedCount += cleaned.count;
      ghiNhan(`#${id}`);
    }
  }

  // 6) Gỡ các khối <style> dành riêng cho dev error overlay
  html = html.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (full, attrs: string, body: string) => {
    const id = layThuocTinh(attrs, 'id') ?? '';
    const dataVite = layThuocTinh(attrs, 'data-vite-dev-id') ?? '';
    if (
      /vite-error-overlay|webpack-dev-server-client-overlay|__react_refresh_error_overlay__|nextjs-portal/i.test(id) ||
      laTaiNguyenHmr(dataVite)
    ) {
      removedCount += 1;
      ghiNhan('style HMR overlay');
      return '';
    }
    // Chỉ loại bỏ nếu nội dung CSS chứa rule riêng cho overlay dev mà không có selector trang thường
    if (
      /(?:^|\n|\s)(?:vite-error-overlay|#webpack-dev-server-client-overlay|nextjs-portal)\b/i.test(body) &&
      !/\b(?:body|html|main|header|footer|h1|h2|\.app|\.container)\b/i.test(body)
    ) {
      removedCount += 1;
      ghiNhan('style HMR overlay');
      return '';
    }
    return full;
  });

  // Thu gọn các dòng trống thừa do xóa script/overlay để mã tiếng Việt dễ đọc
  if (removedCount > 0) {
    html = html.replace(/\n{3,}/g, '\n\n');
  }

  return { html, removedCount, removedItems };
}

/**
 * Làm sạch tên tệp/đường dẫn tương đối để lưu an toàn vào cây thư mục ảo (chặn `..`, ký tự lạ).
 */
export function lamSachTenTep(raw: string, fallback: string): string {
  const cleaned = raw
    .split('?')[0]
    .split('#')[0]
    .replace(/\\/g, '/')
    .split('/')
    .pop() ?? '';
  const safe = cleaned
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}._-]/gu, '_')
    .replace(/^\.+/, '')
    .replace(/_+/g, '_')
    .slice(0, 80);
  if (!safe || safe === '.' || safe === '..') return fallback;
  return safe;
}

/**
 * Tạo tên thư mục dự án gọn sạch từ URL website (ví dụ: `web_example_com`).
 */
export function taoTenThuMucTuUrl(baseUrl: URL): string {
  const hostPart = baseUrl.hostname
    .toLowerCase()
    .replace(/^www\./, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return hostPart ? `web_${hostPart}` : 'web_nhap_url';
}

function layThuocTinh(attrs: string, attrName: string): string | null {
  const regex = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = attrs.match(regex);
  if (!m) return null;
  return (m[1] ?? m[2] ?? m[3] ?? '').trim();
}

function thayThuocTinh(attrs: string, attrName: string, newValue: string): string {
  const escaped = newValue.replace(/"/g, '&quot;');
  const regex = new RegExp(`(\\b${attrName}\\s*=\\s*)(?:"[^"]*"|'[^']*'|[^\\s>]+)`, 'i');
  if (!regex.test(attrs)) return attrs;
  return attrs.replace(regex, `$1"${escaped}"`);
}

function giaiQuyetUrlAnToan(rawRef: string, baseUrl: URL | null): {
  absUrl: string | null;
  sameOrigin: boolean;
} {
  const trimmed = rawRef.trim();
  if (!trimmed || /^(data:|blob:|mailto:|tel:|javascript:|#)/i.test(trimmed)) {
    return { absUrl: null, sameOrigin: false };
  }
  if (!baseUrl) {
    if (/^https?:\/\//i.test(trimmed)) {
      try {
        const parsed = new URL(trimmed);
        return { absUrl: parsed.toString(), sameOrigin: false };
      } catch {
        return { absUrl: null, sameOrigin: false };
      }
    }
    return { absUrl: null, sameOrigin: false };
  }
  try {
    const resolved = new URL(trimmed, baseUrl.toString());
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return { absUrl: null, sameOrigin: false };
    }
    return {
      absUrl: resolved.toString(),
      sameOrigin: resolved.origin === baseUrl.origin,
    };
  } catch {
    return { absUrl: null, sameOrigin: false };
  }
}

function taoTenTaiNguyenDuyNhat(
  rawUrl: string,
  loai: 'css' | 'js' | 'svg',
  usedNames: Set<string>
): string {
  const extDefault = loai === 'css' ? '.css' : loai === 'js' ? '.js' : '.svg';
  let pathName = '';
  try {
    pathName = new URL(rawUrl).pathname;
  } catch {
    pathName = rawUrl;
  }
  let baseName = lamSachTenTep(pathName, `tai_nguyen_${usedNames.size + 1}${extDefault}`);
  if (!baseName.toLowerCase().endsWith(extDefault)) {
    baseName = `${baseName.replace(/\.[^.]+$/, '')}${extDefault}`;
  }
  let candidate = baseName;
  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const dotIdx = baseName.lastIndexOf('.');
    const stem = dotIdx > 0 ? baseName.slice(0, dotIdx) : baseName;
    const ext = dotIdx > 0 ? baseName.slice(dotIdx) : extDefault;
    candidate = `${stem}_${counter}${ext}`;
    counter += 1;
  }
  usedNames.add(candidate.toLowerCase());
  return `assets/${candidate}`;
}

/**
 * Chuẩn hóa các đường dẫn `url(...)` tương đối bên trong CSS về URL tuyệt đối an toàn.
 */
export function chuanHoaUrlTrongCss(cssText: string, cssBaseUrl: string): string {
  let base: URL | null = null;
  try {
    base = new URL(cssBaseUrl);
  } catch {
    return cssText;
  }
  return cssText.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (full, quote: string, raw: string) => {
    const resolved = giaiQuyetUrlAnToan(raw, base);
    if (!resolved.absUrl) return full;
    return `url(${quote}${resolved.absUrl}${quote})`;
  });
}

/**
 * Phân tích mã HTML thuần (không dùng innerHTML/DOM nguy hiểm):
 * - Thu thập tài nguyên CSS / JS / SVG cùng nguồn để tải về dự án
 * - Chuẩn hóa đường dẫn tương đối của tài nguyên cùng nguồn hoặc ngoài nguồn
 * - Giữ nguyên số lượng và cấu trúc HTML sạch nhất có thể để chuyển đổi sang tiếng Việt
 */
export function phanTichVaChuanHoaHtmlTuUrl(
  rawHtml: string,
  baseUrlInput: string | null,
  options: { stripHmr?: boolean } = {}
): KetQuaPhanTichHtml {
  const shouldStripHmr = options.stripHmr !== false;
  const cleanedStage = shouldStripHmr
    ? lamSachOverlayHmrVaCsp(rawHtml)
    : { html: rawHtml, removedCount: 0, removedItems: [] };

  const baseUrl = baseUrlInput ? chuanHoaUrlWebsite(baseUrlInput) : null;
  const usedNames = new Set<string>();
  const seenAssetByUrl = new Map<string, TaiNguyenPhatHien>();
  const taiNguyenCanTai: TaiNguyenPhatHien[] = [];
  const taiNguyenNgoaiNguon: string[] = [];
  const taiNguyenAnhGoc: string[] = [];

  const titleMatch = cleanedStage.html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').trim() : '';

  const ghiNhanTaiNguyen = (loai: 'css' | 'js' | 'svg', rawRef: string): string | null => {
    if (shouldStripHmr && laTaiNguyenHmr(rawRef)) return null;
    const { absUrl, sameOrigin } = giaiQuyetUrlAnToan(rawRef, baseUrl);
    if (!absUrl) return null;
    if (shouldStripHmr && laTaiNguyenHmr(absUrl)) return null;

    if (!sameOrigin) {
      if (!taiNguyenNgoaiNguon.includes(absUrl)) taiNguyenNgoaiNguon.push(absUrl);
      return absUrl;
    }

    const existing = seenAssetByUrl.get(absUrl);
    if (existing) return existing.localRelativePath;

    if (taiNguyenCanTai.length >= MAX_ASSET_COUNT) {
      if (!taiNguyenNgoaiNguon.includes(absUrl)) taiNguyenNgoaiNguon.push(absUrl);
      return absUrl;
    }

    const localRelativePath = taoTenTaiNguyenDuyNhat(absUrl, loai, usedNames);
    const entry: TaiNguyenPhatHien = {
      loai,
      rawRef,
      absoluteUrl: absUrl,
      sameOrigin: true,
      localRelativePath,
    };
    seenAssetByUrl.set(absUrl, entry);
    taiNguyenCanTai.push(entry);
    return localRelativePath;
  };

  // 1) <link rel="stylesheet" href="...">
  let html = cleanedStage.html.replace(/<link\b([^>]*?)\/?>/gi, (full, attrs: string) => {
    const rel = layThuocTinh(attrs, 'rel');
    const href = layThuocTinh(attrs, 'href');
    if (!href) return full;

    if (rel && /\bstylesheet\b/i.test(rel)) {
      const target = ghiNhanTaiNguyen('css', href);
      if (!target) return full;
      return full.replace(attrs, thayThuocTinh(attrs, 'href', target));
    }

    // Icon / preload khác: chỉ chuẩn hóa sang URL tuyệt đối nếu có baseUrl
    const { absUrl } = giaiQuyetUrlAnToan(href, baseUrl);
    if (!absUrl) return full;
    return full.replace(attrs, thayThuocTinh(attrs, 'href', absUrl));
  });

  // 2) <script src="..."></script>
  html = html.replace(/<script\b([^>]*?)>\s*<\/script>/gi, (full, attrs: string) => {
    const src = layThuocTinh(attrs, 'src');
    if (!src) return full;
    const target = ghiNhanTaiNguyen('js', src);
    if (!target) return full;
    return full.replace(attrs, thayThuocTinh(attrs, 'src', target));
  });

  // 3) <img src="..."> (SVG cùng nguồn tải về local; ảnh nhị phân chuẩn hóa về URL tuyệt đối)
  html = html.replace(/<img\b([^>]*?)\/?>/gi, (full, attrs: string) => {
    const src = layThuocTinh(attrs, 'src');
    if (!src) return full;
    const cleanPath = src.split('?')[0].split('#')[0].toLowerCase();
    if (cleanPath.endsWith('.svg')) {
      const target = ghiNhanTaiNguyen('svg', src);
      if (!target) return full;
      return full.replace(attrs, thayThuocTinh(attrs, 'src', target));
    }
    const { absUrl } = giaiQuyetUrlAnToan(src, baseUrl);
    if (!absUrl) return full;
    if (!taiNguyenAnhGoc.includes(absUrl)) taiNguyenAnhGoc.push(absUrl);
    return full.replace(attrs, thayThuocTinh(attrs, 'src', absUrl));
  });

  // 4) Chuẩn hóa link <a href="..."> tương đối sang URL tuyệt đối để bấm xem không gãy trong sandbox
  if (baseUrl) {
    html = html.replace(/<a\b([^>]*?)>/gi, (full, attrs: string) => {
      const href = layThuocTinh(attrs, 'href');
      if (!href || href.startsWith('#')) return full;
      const { absUrl } = giaiQuyetUrlAnToan(href, baseUrl);
      if (!absUrl) return full;
      return full.replace(attrs, thayThuocTinh(attrs, 'href', absUrl));
    });
  }

  return {
    htmlDaChuanHoa: html,
    taiNguyenCanTai,
    taiNguyenNgoaiNguon,
    taiNguyenAnhGoc,
    removedOverlays: cleanedStage.removedItems,
    title,
  };
}

function phanLoaiUrlChinh(
  rawHtml: string,
  sourceUrl: string,
  fallbackFolder: string,
  entryName: string
): { folderName: string; entryFileName: string; baseUrl: URL | null } {
  const parsed = chuanHoaUrlWebsite(sourceUrl);
  if (!parsed) {
    return {
      folderName: lamSachTenTep(fallbackFolder, 'web_dan_html').replace(/\.[^.]+$/, '') || 'web_dan_html',
      entryFileName: lamSachTenTep(entryName || 'index.html', 'index.html'),
      baseUrl: null,
    };
  }
  const cleanEntry = lamSachTenTep(entryName || 'index.html', 'index.html');
  const ensuredEntry = /\.(html?|xhtml)$/i.test(cleanEntry) ? cleanEntry : `${cleanEntry}.html`;
  // Giữ tiêu đề sạch nếu cần dùng bên ngoài
  void rawHtml;
  return {
    folderName: taoTenThuMucTuUrl(parsed),
    entryFileName: ensuredEntry,
    baseUrl: parsed,
  };
}

function taoProjectFile(
  folder: string,
  name: string,
  content: string,
  targetLang: TargetLang,
  universalLang: UniversalLang
): ProjectFile {
  const now = Date.now();
  return {
    id: `url-${now}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    folder,
    content,
    targetLang,
    universalLang,
    origin: 'universal',
    updatedAt: now,
  };
}

function gopGhiChuChuaTaiVaoHtml(
  html: string,
  replacements: Array<{ localPath: string; absoluteUrl: string }>
): string {
  let result = html;
  for (const item of replacements) {
    // Khôi phục lại URL tuyệt đối cho tài nguyên tải thất bại để trang xem trước vẫn có cơ hội nạp
    result = result.replaceAll(`"${item.localPath}"`, `"${item.absoluteUrl}"`);
    result = result.replaceAll(`'${item.localPath}'`, `'${item.absoluteUrl}'`);
  }
  return result;
}

async function fetchTextCoGioiHan(
  url: string,
  maxBytes: number,
  parentSignal?: AbortSignal
): Promise<{ text: string; contentType: string }> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort('timeout'), FETCH_TIMEOUT_MS);
  const onParentAbort = () => controller.abort('parent');
  parentSignal?.addEventListener('abort', onParentAbort, { once: true });

  try {
    const res = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status} ${res.statusText}`.trim()) as Error & {
        statusCode?: number;
      };
      err.statusCode = res.status;
      throw err;
    }
    const contentLengthHeader = res.headers.get('content-length');
    if (contentLengthHeader) {
      const len = parseInt(contentLengthHeader, 10);
      if (Number.isFinite(len) && len > maxBytes) {
        throw new Error(`SIZE_LIMIT:${len}`);
      }
    }
    const text = await res.text();
    const byteSize = new TextEncoder().encode(text).byteLength;
    if (byteSize > maxBytes) {
      throw new Error(`SIZE_LIMIT:${byteSize}`);
    }
    return {
      text,
      contentType: res.headers.get('content-type') ?? '',
    };
  } finally {
    globalThis.clearTimeout(timer);
    parentSignal?.removeEventListener('abort', onParentAbort);
  }
}

/**
 * Xây dựng bộ `ProjectFile[]` hoàn chỉnh từ chuỗi HTML (dùng chung cho cả Nhập URL,
 * Dán HTML và Tải file `.html`), kèm thử tải tài nguyên CSS/JS/SVG cùng nguồn nếu có `baseUrl`.
 */
export async function taoDuAnTuHtml(
  rawHtml: string,
  options: {
    sourceUrl?: string;
    folderName?: string;
    entryFileName?: string;
    proxyTemplate?: string;
    usedProxy?: boolean;
    fetchAssets?: boolean;
    stripHmr?: boolean;
    signal?: AbortSignal;
    onProgress?: (p: TienDoNhapUrl) => void;
  } = {}
): Promise<KetQuaNhapWebsite> {
  const { folderName, entryFileName, baseUrl } = phanLoaiUrlChinh(
    rawHtml,
    options.sourceUrl ?? '',
    options.folderName ?? 'web_nhap',
    options.entryFileName ?? 'index.html'
  );

  const parsed = phanTichVaChuanHoaHtmlTuUrl(rawHtml, baseUrl ? baseUrl.toString() : null, {
    stripHmr: options.stripHmr !== false,
  });
  const downloadedAssets: string[] = [];
  const skippedAssets: Array<{ url: string; reason: string }> = [];
  const revertList: Array<{ localPath: string; absoluteUrl: string }> = [];
  const assetFiles: ProjectFile[] = [];

  if (options.fetchAssets && baseUrl && parsed.taiNguyenCanTai.length > 0) {
    const queue = [...parsed.taiNguyenCanTai];
    let doneCount = 0;
    const total = queue.length;

    const worker = async () => {
      while (queue.length > 0) {
        if (options.signal?.aborted) return;
        const item = queue.shift();
        if (!item) return;

        options.onProgress?.({
          giaiDoan: 'assets',
          daTai: doneCount,
          tong: total,
          urlHienTai: item.absoluteUrl,
        });

        try {
          const tryUrls: string[] = [];
          if (options.usedProxy && options.proxyTemplate) {
            const proxied = taoUrlQuaProxy(item.absoluteUrl, options.proxyTemplate);
            if (proxied) tryUrls.push(proxied);
          }
          tryUrls.push(item.absoluteUrl);

          let fetchedText: string | null = null;
          let lastErr: unknown = null;
          for (const fetchUrl of tryUrls) {
            try {
              const res = await fetchTextCoGioiHan(fetchUrl, MAX_ASSET_BYTES, options.signal);
              fetchedText = res.text;
              break;
            } catch (err) {
              lastErr = err;
            }
          }

          if (fetchedText === null) {
            throw lastErr instanceof Error ? lastErr : new Error('Không tải được tài nguyên.');
          }

          const finalContent =
            item.loai === 'css'
              ? chuanHoaUrlTrongCss(fetchedText, item.absoluteUrl)
              : fetchedText;

          const fileName = item.localRelativePath.split('/').pop() ?? 'asset.txt';
          const folder = `${folderName}/assets`;
          const targetLang: TargetLang =
            item.loai === 'js' ? 'javascript' : 'html';
          const universalLang: UniversalLang =
            item.loai === 'css' ? 'css' : item.loai === 'js' ? 'javascript' : 'html';

          assetFiles.push(taoProjectFile(folder, fileName, finalContent, targetLang, universalLang));
          downloadedAssets.push(item.localRelativePath);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          const reason = msg.startsWith('SIZE_LIMIT:')
            ? 'vượt quá 512 KB'
            : msg.startsWith('HTTP ')
              ? msg
              : 'bị chặn CORS hoặc lỗi mạng';
          skippedAssets.push({ url: item.absoluteUrl, reason });
          revertList.push({ localPath: item.localRelativePath, absoluteUrl: item.absoluteUrl });
        } finally {
          doneCount += 1;
          options.onProgress?.({
            giaiDoan: 'assets',
            daTai: doneCount,
            tong: total,
            urlHienTai: item.absoluteUrl,
          });
        }
      }
    };

    const workers = Array.from({ length: Math.min(4, queue.length) }, () => worker());
    await Promise.all(workers);
  } else if (parsed.taiNguyenCanTai.length > 0 && !options.fetchAssets) {
    // Ở chế độ Dán HTML / Tải file lẻ: không tự gọi mạng ngoài, giữ nguyên URL tuyệt đối đã chuẩn hóa
    for (const item of parsed.taiNguyenCanTai) {
      revertList.push({ localPath: item.localRelativePath, absoluteUrl: item.absoluteUrl });
      skippedAssets.push({ url: item.absoluteUrl, reason: 'chưa tải tự động (chế độ ngoại tuyến)' });
    }
  }

  for (const extUrl of parsed.taiNguyenNgoaiNguon) {
    skippedAssets.push({ url: extUrl, reason: 'khác nguồn (giữ liên kết gốc)' });
  }

  let finalHtml = gopGhiChuChuaTaiVaoHtml(parsed.htmlDaChuanHoa, revertList);
  if (
    parsed.removedOverlays.length > 0 ||
    skippedAssets.length > 0 ||
    parsed.taiNguyenAnhGoc.length > 0
  ) {
    const notes: string[] = [];
    if (parsed.removedOverlays.length > 0) {
      notes.push(`Đã gỡ overlay HMR/dev & meta CSP: ${parsed.removedOverlays.join(', ')}`);
    }
    if (skippedAssets.length > 0) {
      notes.push(`Tài nguyên giữ liên kết gốc/không tải được (${skippedAssets.length}):`);
      for (const s of skippedAssets.slice(0, 8)) {
        notes.push(`- ${s.url} (${s.reason})`);
      }
      if (skippedAssets.length > 8) {
        notes.push(`- ... và ${skippedAssets.length - 8} tài nguyên khác`);
      }
    }
    if (parsed.taiNguyenAnhGoc.length > 0) {
      notes.push(`Ảnh nhị phân giữ URL tuyệt đối: ${parsed.taiNguyenAnhGoc.length} ảnh`);
    }
    const commentNote = `<!--\n[VietCode Nhập URL]\n${notes.join('\n')}\n-->\n`;
    if (finalHtml.trimStart().toLowerCase().startsWith('<!doctype')) {
      finalHtml = finalHtml.replace(/<!doctype[^>]*>/i, (m) => `${m}\n${commentNote.trimEnd()}`);
    } else {
      finalHtml = `${commentNote}${finalHtml}`;
    }
  }

  const entryFile = taoProjectFile(folderName, entryFileName, finalHtml, 'html', 'html');
  const allFiles = [entryFile, ...assetFiles];

  const extras: string[] = [];
  if (downloadedAssets.length > 0) extras.push(`${downloadedAssets.length} tài nguyên cùng nguồn`);
  if (parsed.removedOverlays.length > 0) extras.push(`đã gỡ ${parsed.removedOverlays.length} mục HMR/CSP`);
  if (skippedAssets.length > 0) extras.push(`${skippedAssets.length} giữ link gốc/bị chặn`);
  const summary = `Đã nhập ${folderName}/${entryFileName}${
    extras.length ? ` (${extras.join(', ')})` : ''
  } và sẵn sàng chạy Tiếng Việt.`;

  options.onProgress?.({
    giaiDoan: 'done',
    daTai: downloadedAssets.length,
    tong: parsed.taiNguyenCanTai.length,
    urlHienTai: '',
  });

  return {
    ok: true,
    files: allFiles,
    folderName,
    entryFileName,
    baseUrl: baseUrl ? baseUrl.toString() : '',
    usedProxy: Boolean(options.usedProxy),
    downloadedAssets,
    skippedAssets,
    removedOverlays: parsed.removedOverlays,
    summary,
  };
}

/**
 * Tải trực tiếp mã HTML từ URL website trong trình duyệt, tự động thử CORS proxy
 * do người dùng cấu hình (nếu có và URL không phải nội bộ), hoặc trả lý do rõ ràng.
 */
export async function nhapWebsiteTuUrl(
  rawUrl: string,
  options: {
    proxyTemplate?: string;
    preferProxy?: boolean;
    stripHmr?: boolean;
    signal?: AbortSignal;
    onProgress?: (p: TienDoNhapUrl) => void;
  } = {}
): Promise<PhanHoiNhapWebsite> {
  const parsedUrl = chuanHoaUrlWebsite(rawUrl);
  if (!parsedUrl) {
    return {
      ok: false,
      reason: 'invalid',
      message: 'Đường dẫn chưa hợp lệ. Chỉ hỗ trợ http:// hoặc https:// (ví dụ: https://example.com).',
      canTryProxy: false,
    };
  }

  const urlStr = parsedUrl.toString();
  const proxyRaw = (options.proxyTemplate ?? '').trim() || layCorsProxyMacDinh();
  const validProxy = proxyRaw ? chuanHoaProxyTemplate(proxyRaw) : null;
  if (proxyRaw && !validProxy) {
    return {
      ok: false,
      reason: 'invalid',
      message: 'CORS Proxy không hợp lệ. Vui lòng nhập URL http:// hoặc https:// (có thể kèm {url}).',
      canTryProxy: false,
    };
  }

  const canProxyTarget = !laDiaChiNoiBo(parsedUrl) || (Boolean(validProxy) && laProxyNoiBo(validProxy!));
  const attempts: Array<{ fetchUrl: string; usedProxy: boolean }> = [];
  if (options.preferProxy && validProxy && canProxyTarget) {
    const proxied = taoUrlQuaProxy(urlStr, validProxy);
    if (proxied) attempts.push({ fetchUrl: proxied, usedProxy: true });
  } else {
    attempts.push({ fetchUrl: urlStr, usedProxy: false });
    if (validProxy && canProxyTarget) {
      const proxied = taoUrlQuaProxy(urlStr, validProxy);
      if (proxied) attempts.push({ fetchUrl: proxied, usedProxy: true });
    }
  }

  let htmlText = '';
  let usedProxy = false;
  let lastError: LoiNhapWebsite | null = null;

  options.onProgress?.({
    giaiDoan: 'html',
    daTai: 0,
    tong: 1,
    urlHienTai: urlStr,
  });

  for (const attempt of attempts) {
    try {
      const res = await fetchTextCoGioiHan(attempt.fetchUrl, MAX_HTML_BYTES, options.signal);
      if (!res.text.trim()) {
        lastError = {
          ok: false,
          reason: 'empty',
          message: 'Trang web trả về nội dung rỗng.',
          canTryProxy: false,
        };
        continue;
      }
      htmlText = res.text;
      usedProxy = attempt.usedProxy;
      lastError = null;
      break;
    } catch (err) {
      if (options.signal?.aborted) {
        return {
          ok: false,
          reason: 'aborted',
          message: 'Đã hủy nhập trang web.',
          canTryProxy: false,
        };
      }
      if (err instanceof Error && err.name === 'AbortError') {
        lastError = {
          ok: false,
          reason: 'timeout',
          message: `Quá thời gian chờ (${Math.round(FETCH_TIMEOUT_MS / 1000)} giây) khi kết nối tới ${parsedUrl.hostname}.`,
          canTryProxy: canProxyTarget && !attempt.usedProxy,
        };
        continue;
      }
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.startsWith('SIZE_LIMIT:')) {
        return {
          ok: false,
          reason: 'size',
          message: 'Trang HTML vượt quá giới hạn 1 MB nên không nạp trực tiếp để tránh nặng trình duyệt.',
          canTryProxy: false,
        };
      }
      const statusCode =
        err && typeof err === 'object' && 'statusCode' in err && typeof err.statusCode === 'number'
          ? err.statusCode
          : undefined;
      if (statusCode) {
        lastError = {
          ok: false,
          reason: 'http',
          statusCode,
          message: `Máy chủ ${parsedUrl.hostname} trả về mã lỗi HTTP ${statusCode}. Hãy kiểm tra lại URL hoặc dùng phương án Dán mã HTML / Tải file .html.`,
          canTryProxy: canProxyTarget && !attempt.usedProxy && (statusCode === 403 || statusCode === 401),
        };
      } else {
        lastError = {
          ok: false,
          reason: 'cors',
          message: `Trình duyệt đã chặn tải trực tiếp từ ${parsedUrl.origin} do chính sách CORS/CSP (trang web không cho phép ứng dụng khác đọc mã nguồn trực tiếp).`,
          canTryProxy: canProxyTarget && !attempt.usedProxy,
        };
      }
    }
  }

  if (lastError || !htmlText) {
    return (
      lastError ?? {
        ok: false,
        reason: 'cors',
        message: 'Không tải được mã HTML từ URL này.',
        canTryProxy: canProxyTarget,
      }
    );
  }

  return taoDuAnTuHtml(htmlText, {
    sourceUrl: urlStr,
    proxyTemplate: validProxy ?? undefined,
    usedProxy,
    fetchAssets: true,
    stripHmr: options.stripHmr !== false,
    signal: options.signal,
    onProgress: options.onProgress,
  });
}
