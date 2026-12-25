/**
 * VietCode CORS Relay (Cloudflare Worker mini, 0 dependency)
 * Dùng riêng cho tính năng Nhập URL 1 chạm của VietCode PWA trên static hosting/GitHub Pages.
 *
 * Bảo vệ an toàn:
 * - Chỉ cho phép GET / OPTIONS
 * - Chỉ chuyển tiếp URL http:// hoặc https:// (chặn user/pass, loopback, IP mạng nội bộ, metadata)
 * - Tự xử lý redirect (tối đa 5 bước) và kiểm tra lại SSRF trên từng bước nhảy
 * - Giới hạn kiểu nội dung văn bản web (HTML, CSS, JS, SVG, JSON, plain text)
 * - Giới hạn dung lượng tối đa 1 MB (kiểm tra cả Content-Length lẫn stream)
 * - Kiểm tra ALLOWED_ORIGINS nếu được cấu hình để tránh bị dùng ké làm open proxy
 */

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

/**
 * Kiểm tra hostname có trỏ tới mạng nội bộ, loopback, link-local hoặc metadata cloud hay không.
 */
export function laDiaChiCam(rawHostname) {
  const host = String(rawHostname || '')
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '');

  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return true;
  }

  // Kiểm tra IPv4 dạng số thập phân
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const parts = ipv4Match.slice(1).map((n) => Number(n));
    if (parts.some((n) => n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // Carrier-grade NAT
    return false;
  }

  // Chặn số nguyên/hex biểu diễn IP (vd: 2130706433, 0x7f000001)
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }

  // Kiểm tra IPv6 nội bộ / loopback / unspecified / ánh xạ IPv4 (vd: [::ffff:7f00:1])
  if (host.includes(':')) {
    if (host === '::' || host === '::1') return true;
    if (/^0{0,4}(:0{0,4})*$/.test(host) || /^0{0,4}(:0{0,4})*:0{0,3}1$/.test(host)) return true;
    if (/^(fc|fd|fe8|fe9|fea|feb)/i.test(host)) return true;
    if (host.startsWith('::ffff:') || /^0{0,4}(:0{0,4})*:ffff:/i.test(host)) return true;
  }

  return false;
}

/**
 * Xác thực URL đích hợp lệ và an toàn trước khi gọi fetch (dùng cho cả request gốc lẫn redirect).
 */
export function kiemTraUrlDich(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return { ok: false, error: 'URL đích không hợp lệ.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Chỉ hỗ trợ giao thức http:// hoặc https://.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Không cho phép URL chứa thông tin đăng nhập.' };
  }
  if (laDiaChiCam(parsed.hostname)) {
    return { ok: false, error: 'Không cho phép truy cập địa chỉ nội bộ hoặc loopback.' };
  }

  return { ok: true, url: parsed };
}

/**
 * Đọc danh sách domain được phép gọi proxy từ biến môi trường `ALLOWED_ORIGINS`.
 * Trả về header Access-Control-Allow-Origin phù hợp hoặc null nếu bị từ chối.
 */
function chonOriginChoPhep(requestOrigin, envAllowedOrigins) {
  const rawList = String(envAllowedOrigins || '').trim();
  if (!rawList || rawList === '*') {
    return '*';
  }
  if (!requestOrigin) return null;

  const allowed = rawList
    .split(',')
    .map((item) => item.trim().replace(/\/$/, ''))
    .filter(Boolean);

  const normalizedReq = requestOrigin.trim().replace(/\/$/, '');
  return allowed.includes(normalizedReq) ? normalizedReq : null;
}

function taoHeaderCors(allowOrigin) {
  const headers = new Headers({
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Accept, Content-Type',
    'Access-Control-Expose-Headers': 'Content-Type, Content-Length, X-VietCode-Final-Url',
    'Access-Control-Max-Age': '86400',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  });
  if (allowOrigin !== '*') {
    headers.set('Vary', 'Origin');
  }
  return headers;
}

function phanHoiJson(data, status, allowOrigin) {
  const headers = taoHeaderCors(allowOrigin || '*');
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(data), { status, headers });
}

function laDinhDangHopLe(contentType) {
  if (!contentType) return true; // Cho phép khi server đích quên gửi header
  const mime = contentType.split(';')[0].trim().toLowerCase();
  if (mime.startsWith('text/')) return true;
  return DINH_DANG_CHO_PHEP.includes(mime);
}

/**
 * Đọc body theo luồng và cắt ngay nếu vượt quá giới hạn byte để tránh tốn bộ nhớ Worker.
 */
async function docBodyCoGioiHan(response, maxBytes) {
  const contentLength = Number(response.headers.get('content-length') || '0');
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new Error('SIZE_LIMIT');
  }
  if (!response.body) {
    return new Uint8Array(0);
  }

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
    chunks.push(value);
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

/**
 * Gọi URL đích kèm timeout và tự kiểm tra lại từng bước chuyển hướng (chống SSRF qua redirect).
 */
async function taiUrlAnToan(startUrl, method, timeoutMs) {
  let currentUrl = startUrl;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    for (let hop = 0; hop <= GIOI_HAN_REDIRECT; hop += 1) {
      const check = kiemTraUrlDich(currentUrl);
      if (!check.ok) {
        return { ok: false, status: 400, error: check.error };
      }

      const upstream = await fetch(check.url.toString(), {
        method,
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'VietCode-PWA-Relay/1.0',
          Accept: 'text/html,application/xhtml+xml,text/css,text/javascript,application/javascript,image/svg+xml,application/json,text/plain;q=0.9,*/*;q=0.1',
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

export default {
  async fetch(request, env = {}) {
    const reqOrigin = request.headers.get('Origin') || '';
    const allowOrigin = chonOriginChoPhep(reqOrigin, env.ALLOWED_ORIGINS);

    if (allowOrigin === null) {
      return phanHoiJson(
        { ok: false, error: 'Origin không nằm trong danh sách ALLOWED_ORIGINS.' },
        403,
        '*'
      );
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: taoHeaderCors(allowOrigin) });
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return phanHoiJson({ ok: false, error: 'Chỉ hỗ trợ phương thức GET, HEAD, OPTIONS.' }, 405, allowOrigin);
    }

    const reqUrl = new URL(request.url);
    const targetRaw = reqUrl.searchParams.get('url');

    if (!targetRaw) {
      return phanHoiJson(
        {
          ok: true,
          service: 'VietCode CORS Relay',
          usage: '/?url=https%3A%2F%2Fexample.com',
          maxBytes: GIOI_HAN_BYTE,
        },
        200,
        allowOrigin
      );
    }

    const validTarget = kiemTraUrlDich(targetRaw);
    if (!validTarget.ok) {
      return phanHoiJson({ ok: false, error: validTarget.error }, 400, allowOrigin);
    }

    try {
      const result = await taiUrlAnToan(validTarget.url.toString(), request.method, THOI_GIAN_CHO_MS);
      if (!result.ok) {
        return phanHoiJson({ ok: false, error: result.error }, result.status, allowOrigin);
      }

      const upstream = result.response;
      if (!upstream.ok) {
        return phanHoiJson(
          { ok: false, error: `Máy chủ đích trả về HTTP ${upstream.status}.`, status: upstream.status },
          upstream.status,
          allowOrigin
        );
      }

      const contentType = upstream.headers.get('content-type') || 'text/plain; charset=utf-8';
      if (!laDinhDangHopLe(contentType)) {
        return phanHoiJson(
          { ok: false, error: `Không hỗ trợ kiểu nội dung: ${contentType}` },
          415,
          allowOrigin
        );
      }

      const outHeaders = taoHeaderCors(allowOrigin);
      outHeaders.set('Content-Type', contentType);
      outHeaders.set('X-VietCode-Final-Url', result.finalUrl);

      if (request.method === 'HEAD') {
        return new Response(null, { status: 200, headers: outHeaders });
      }

      const bodyBytes = await docBodyCoGioiHan(upstream, GIOI_HAN_BYTE);
      outHeaders.set('Content-Length', String(bodyBytes.byteLength));
      return new Response(bodyBytes, { status: 200, headers: outHeaders });
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return phanHoiJson({ ok: false, error: 'Quá thời gian chờ khi tải trang đích.' }, 504, allowOrigin);
      }
      if (err && err.message === 'SIZE_LIMIT') {
        return phanHoiJson({ ok: false, error: 'Nội dung vượt quá giới hạn 1 MB.' }, 413, allowOrigin);
      }
      return phanHoiJson({ ok: false, error: 'Không thể kết nối tới máy chủ đích.' }, 502, allowOrigin);
    }
  },
};
