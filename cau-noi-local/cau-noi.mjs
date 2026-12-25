#!/usr/bin/env node
/**
 * Cầu nối localhost cho VietCode PWA (0 dependency, chỉ dùng Node.js built-in).
 * Chạy cục bộ tại http://127.0.0.1:4321 để tải trang web bị chặn CORS trực tiếp
 * trên máy của bạn mà không phải gửi URL qua bất kỳ proxy bên ngoài nào.
 *
 * Cách dùng nhanh:
 *   npm run bridge
 *   node cau-noi-local/cau-noi.mjs --port=4321 --origin=https://ten.github.io
 *   node cau-noi-local/cau-noi.mjs --allow-local   (cho phép tải dev server localhost của bạn)
 */

import http from 'node:http';
import { pathToFileURL } from 'node:url';

export const HOST_MAC_DINH = '127.0.0.1';
export const PORT_MAC_DINH = 4321;
const GIOI_HAN_BYTE = 1024 * 1024; // 1 MB
const GIOI_HAN_REDIRECT = 5;
const THOI_GIAN_CHO_MS = 10000;

const DINH_DANG_CHO_PHEP = [
  'text/html',
  'application/xhtml+xml',
  'text/css',
  'text/javascript',
  'application/javascript',
  'application/x-javascript',
  'image/svg+xml',
  'text/plain',
  'application/json',
];

const ORIGIN_LOCAL_RE = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;

/**
 * Kiểm tra hostname có phải link-local / cloud metadata (luôn luôn chặn).
 */
export function laDiaChiMetadata(rawHostname) {
  const host = String(rawHostname || '')
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '');
  if (/^169\.254\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (host === 'metadata.google.internal' || host === 'metadata') return true;
  if (/^fe[89ab][0-9a-f]*:/i.test(host)) return true;
  return false;
}

/**
 * Kiểm tra hostname có thuộc loopback hoặc mạng nội bộ hay không.
 */
export function laDiaChiNoiBo(rawHostname) {
  const host = String(rawHostname || '')
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '');

  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }

  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const parts = ipv4Match.slice(1).map((n) => Number(n));
    if (parts.some((n) => n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }

  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }

  if (host.includes(':')) {
    if (host === '::' || host === '::1') return true;
    if (/^0{0,4}(:0{0,4})*$/.test(host) || /^0{0,4}(:0{0,4})*:0{0,3}1$/.test(host)) return true;
    if (/^(fc|fd|fe8|fe9|fea|feb)/i.test(host)) return true;
    if (host.startsWith('::ffff:') || /^0{0,4}(:0{0,4})*:ffff:/i.test(host)) return true;
  }

  return false;
}

/**
 * Xác thực URL đích trước khi tải (dùng cho cả request gốc lẫn mọi bước redirect).
 */
export function kiemTraUrlDich(rawUrl, options = {}) {
  const allowLocal = Boolean(options.allowLocal);
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return { ok: false, error: 'URL đích không hợp lệ.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Chỉ hỗ trợ http:// hoặc https://.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Không cho phép URL chứa tài khoản/mật khẩu.' };
  }
  if (laDiaChiMetadata(parsed.hostname)) {
    return { ok: false, error: 'Đã chặn địa chỉ link-local / metadata vì lý do bảo mật.' };
  }
  if (!allowLocal && laDiaChiNoiBo(parsed.hostname)) {
    return {
      ok: false,
      error:
        'Đã chặn địa chỉ localhost/LAN theo mặc định. Thêm cờ --allow-local nếu bạn muốn nhập dev server trên máy của mình.',
    };
  }

  return { ok: true, url: parsed };
}

/**
 * Chỉ cho phép origin loopback (localhost/127.0.0.1/[::1]) hoặc origin nằm trong danh sách cấu hình.
 */
export function chonOriginHopLe(requestOrigin, allowedOrigins = []) {
  if (!requestOrigin) return 'null';
  const normalized = requestOrigin.trim().replace(/\/$/, '');
  if (ORIGIN_LOCAL_RE.test(normalized)) return normalized;

  for (const item of allowedOrigins) {
    const clean = String(item || '').trim().replace(/\/$/, '');
    if (!clean) continue;
    if (clean === '*') return '*';
    if (clean.toLowerCase() === normalized.toLowerCase()) return normalized;
  }
  return null;
}

function ghiHeaderCors(res, allowOrigin, isPrivateNetworkRequest) {
  res.setHeader('Access-Control-Allow-Origin', allowOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Accept, Content-Type');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Type, Content-Length, X-VietCode-Final-Url');
  res.setHeader('Access-Control-Max-Age', '86400');
  if (isPrivateNetworkRequest) {
    // Cho phép Chrome/Edge gọi từ trang HTTPS (GitHub Pages) về 127.0.0.1
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
  }
  if (allowOrigin !== '*') {
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
}

function guiJson(res, status, data, allowOrigin, isPna) {
  ghiHeaderCors(res, allowOrigin || '*', isPna);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function laDinhDangHopLe(contentType) {
  if (!contentType) return true;
  const mime = contentType.split(';')[0].trim().toLowerCase();
  if (mime.startsWith('text/')) return true;
  return DINH_DANG_CHO_PHEP.includes(mime);
}

async function docBodyCoGioiHan(response, maxBytes) {
  const contentLength = Number(response.headers.get('content-length') || '0');
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new Error('SIZE_LIMIT');
  }
  if (!response.body) return Buffer.alloc(0);

  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new Error('SIZE_LIMIT');
    }
    chunks.push(Buffer.from(value));
  }

  return Buffer.concat(chunks, total);
}

async function taiUrlAnToan(startUrl, method, allowLocal) {
  let currentUrl = startUrl;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), THOI_GIAN_CHO_MS);

  try {
    for (let hop = 0; hop <= GIOI_HAN_REDIRECT; hop += 1) {
      const check = kiemTraUrlDich(currentUrl, { allowLocal });
      if (!check.ok) {
        return { ok: false, status: 400, error: check.error };
      }

      const upstream = await fetch(check.url.toString(), {
        method,
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'VietCode-Local-Bridge/1.0',
          Accept:
            'text/html,application/xhtml+xml,text/css,text/javascript,application/javascript,image/svg+xml,application/json,text/plain;q=0.9,*/*;q=0.1',
        },
      });

      if (upstream.status >= 300 && upstream.status < 400) {
        const location = upstream.headers.get('location');
        if (!location) {
          return { ok: false, status: 502, error: 'Chuyển hướng thiếu header Location.' };
        }
        if (hop === GIOI_HAN_REDIRECT) {
          return { ok: false, status: 502, error: 'Quá nhiều lần chuyển hướng.' };
        }
        currentUrl = new URL(location, check.url.toString()).toString();
        continue;
      }

      return { ok: true, response: upstream, finalUrl: check.url.toString() };
    }

    return { ok: false, status: 502, error: 'Quá nhiều lần chuyển hướng.' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Tạo HTTP server cầu nối localhost (chỉ dùng cho máy cá nhân, luôn bind 127.0.0.1).
 */
export function taoCauNoiServer(config = {}) {
  const allowLocal = Boolean(config.allowLocal);
  const allowedOrigins = Array.isArray(config.allowedOrigins) ? config.allowedOrigins : [];

  return http.createServer(async (req, res) => {
    const reqOrigin = String(req.headers.origin || '');
    const isPna = req.headers['access-control-request-private-network'] === 'true';
    const allowOrigin = chonOriginHopLe(reqOrigin, allowedOrigins);

    if (allowOrigin === null) {
      guiJson(
        res,
        403,
        {
          ok: false,
          error: `Origin ${reqOrigin} chưa được phép. Khởi chạy kèm --origin=${reqOrigin}`,
        },
        '*',
        false
      );
      return;
    }

    if (req.method === 'OPTIONS') {
      ghiHeaderCors(res, allowOrigin, isPna);
      res.statusCode = 204;
      res.end();
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      guiJson(res, 405, { ok: false, error: 'Chỉ hỗ trợ GET, HEAD, OPTIONS.' }, allowOrigin, isPna);
      return;
    }

    let reqUrl;
    try {
      reqUrl = new URL(req.url || '/', `http://${HOST_MAC_DINH}:${PORT_MAC_DINH}`);
    } catch {
      guiJson(res, 400, { ok: false, error: 'Đường dẫn yêu cầu không hợp lệ.' }, allowOrigin, isPna);
      return;
    }

    if (reqUrl.pathname === '/health' || !reqUrl.searchParams.has('url')) {
      guiJson(
        res,
        200,
        {
          ok: true,
          service: 'VietCode Local Bridge',
          allowLocal,
          maxBytes: GIOI_HAN_BYTE,
          usage: '/?url=https%3A%2F%2Fexample.com',
        },
        allowOrigin,
        isPna
      );
      return;
    }

    const targetRaw = reqUrl.searchParams.get('url') || '';
    const valid = kiemTraUrlDich(targetRaw, { allowLocal });
    if (!valid.ok) {
      guiJson(res, 400, { ok: false, error: valid.error }, allowOrigin, isPna);
      return;
    }

    try {
      const result = await taiUrlAnToan(valid.url.toString(), req.method, allowLocal);
      if (!result.ok) {
        guiJson(res, result.status, { ok: false, error: result.error }, allowOrigin, isPna);
        return;
      }

      const upstream = result.response;
      if (!upstream.ok) {
        guiJson(
          res,
          upstream.status,
          { ok: false, error: `Máy chủ đích trả về HTTP ${upstream.status}.`, status: upstream.status },
          allowOrigin,
          isPna
        );
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'text/plain; charset=utf-8';
      if (!laDinhDangHopLe(contentType)) {
        guiJson(
          res,
          415,
          { ok: false, error: `Không hỗ trợ kiểu nội dung: ${contentType}` },
          allowOrigin,
          isPna
        );
        return;
      }

      ghiHeaderCors(res, allowOrigin, isPna);
      res.setHeader('Content-Type', contentType);
      res.setHeader('X-VietCode-Final-Url', result.finalUrl);

      if (req.method === 'HEAD') {
        res.statusCode = 200;
        res.end();
        return;
      }

      const body = await docBodyCoGioiHan(upstream, GIOI_HAN_BYTE);
      res.statusCode = 200;
      res.setHeader('Content-Length', String(body.byteLength));
      res.end(body);
    } catch (err) {
      if (err && err.name === 'AbortError') {
        guiJson(res, 504, { ok: false, error: 'Quá thời gian chờ khi tải trang đích.' }, allowOrigin, isPna);
        return;
      }
      if (err && err.message === 'SIZE_LIMIT') {
        guiJson(res, 413, { ok: false, error: 'Nội dung vượt quá giới hạn 1 MB.' }, allowOrigin, isPna);
        return;
      }
      guiJson(res, 502, { ok: false, error: 'Không thể kết nối tới máy chủ đích.' }, allowOrigin, isPna);
    }
  });
}

function docThamSoCli(argv) {
  let port = Number(process.env.PORT || PORT_MAC_DINH);
  let allowLocal = process.env.ALLOW_LOCAL === '1' || process.env.ALLOW_LOCAL === 'true';
  const origins = String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const arg of argv) {
    if (arg === '--allow-local') {
      allowLocal = true;
    } else if (arg.startsWith('--port=')) {
      const n = Number(arg.slice('--port='.length));
      if (Number.isInteger(n) && n > 0 && n < 65536) port = n;
    } else if (arg.startsWith('--origin=')) {
      const o = arg.slice('--origin='.length).trim();
      if (o) origins.push(o);
    }
  }

  return {
    port: Number.isInteger(port) && port > 0 && port < 65536 ? port : PORT_MAC_DINH,
    allowLocal,
    allowedOrigins: [...new Set(origins)],
  };
}

const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const cfg = docThamSoCli(process.argv.slice(2));
  const server = taoCauNoiServer({
    allowLocal: cfg.allowLocal,
    allowedOrigins: cfg.allowedOrigins,
  });

  server.listen(cfg.port, HOST_MAC_DINH, () => {
    console.log('');
    console.log('VietCode Local Bridge đã sẵn sàng!');
    console.log(`- Địa chỉ cầu nối : http://${HOST_MAC_DINH}:${cfg.port}/?url={url}`);
    console.log(`- Kiểm tra nhanh  : http://${HOST_MAC_DINH}:${cfg.port}/health`);
    console.log(`- Tải dev localhost: ${cfg.allowLocal ? 'ĐÃ BẬT (--allow-local)' : 'Đang tắt (mặc định an toàn)'}`);
    console.log(
      `- Origin cho phép : localhost/127.0.0.1${
        cfg.allowedOrigins.length ? `, ${cfg.allowedOrigins.join(', ')}` : ''
      }`
    );
    console.log('- Nhấn Ctrl+C để dừng.');
    console.log('');
  });
}
