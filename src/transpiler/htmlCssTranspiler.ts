import webViRaw from './dictionaries/web_vi.json';

export interface WebDictEntry {
  orig: string;
  vi: string;
  note: string;
}

export interface WebViDictionary {
  meta: {
    name: string;
    version: string;
    description: string;
  };
  htmlTags: WebDictEntry[];
  htmlAttrs: WebDictEntry[];
  cssProps: WebDictEntry[];
  cssValues: WebDictEntry[];
  cssPseudos: WebDictEntry[];
}

export const WEB_VI_DICT = webViRaw as WebViDictionary;

type Direction = 'to-orig' | 'to-vi';

function taoBangTra(entries: WebDictEntry[]) {
  const toVi = new Map<string, string>();
  const toOrig = new Map<string, string>();
  for (const e of entries) {
    toVi.set(e.orig.normalize('NFC').toLowerCase(), e.vi.normalize('NFC'));
    toOrig.set(e.vi.normalize('NFC').toLowerCase(), e.orig.normalize('NFC'));
  }
  return { toVi, toOrig };
}

const TAG_MAP = taoBangTra(WEB_VI_DICT.htmlTags);
const ATTR_MAP = taoBangTra(WEB_VI_DICT.htmlAttrs);
const CSS_PROP_MAP = taoBangTra(WEB_VI_DICT.cssProps);
const CSS_VAL_MAP = taoBangTra(WEB_VI_DICT.cssValues);
const CSS_PSEUDO_MAP = taoBangTra(WEB_VI_DICT.cssPseudos);

// Từ định danh CSS/HTML (cho phép chữ Unicode tiếng Việt, số, dấu nối '-', gạch dưới '_')
const RE_WEB_TOKEN = /[\p{L}\p{M}\p{N}_-]+/gu;

export interface WebTransformResult {
  code: string;
  replacedCount: number;
}

function mapToken(
  token: string,
  table: { toVi: Map<string, string>; toOrig: Map<string, string> },
  dir: Direction,
  onReplace: () => void
): string {
  const key = token.normalize('NFC').toLowerCase();
  const mapped = dir === 'to-vi' ? table.toVi.get(key) : table.toOrig.get(key);
  if (mapped !== undefined) {
    onReplace();
    return mapped;
  }
  return token;
}

/**
 * Chuyển đổi danh sách khai báo CSS (`prop: val; prop2: val2;`) theo hướng `to-orig` hoặc `to-vi`.
 * Giữ nguyên comment /* ... * /, chuỗi và màu hex (#0f172a).
 */
export function chuyenKhaiBaoCss(cssBody: string, dir: Direction, onReplace?: () => void): string {
  const hit = onReplace ?? (() => undefined);
  // Tách theo dấu ';' nhưng không tách bên trong comment hoặc chuỗi
  let result = '';
  let i = 0;

  while (i < cssBody.length) {
    const ch = cssBody[i];

    // Comment /* ... */
    if (ch === '/' && cssBody[i + 1] === '*') {
      const end = cssBody.indexOf('*/', i + 2);
      if (end === -1) {
        result += cssBody.slice(i);
        break;
      }
      result += cssBody.slice(i, end + 2);
      i = end + 2;
      continue;
    }

    // Khoảng trắng giữ nguyên
    if (/\s/.test(ch)) {
      result += ch;
      i += 1;
      continue;
    }

    // Đọc đến dấu ';' hoặc hết chuỗi
    let end = i;
    let quote: string | null = null;
    while (end < cssBody.length) {
      const c = cssBody[end];
      if (quote) {
        if (c === '\\' && end + 1 < cssBody.length) {
          end += 2;
          continue;
        }
        if (c === quote) quote = null;
      } else {
        if (c === '"' || c === "'") quote = c;
        else if (c === '/' && cssBody[end + 1] === '*') break;
        else if (c === ';') break;
      }
      end += 1;
    }

    const decl = cssBody.slice(i, end);
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) {
      result += decl;
    } else {
      const rawProp = decl.slice(0, colonIdx);
      const rawVal = decl.slice(colonIdx + 1);
      const propConverted = rawProp.replace(RE_WEB_TOKEN, (tok) => mapToken(tok, CSS_PROP_MAP, dir, hit));
      const valConverted = chuyenGiaTriCss(rawVal, rawProp.trim(), dir, hit);
      result += `${propConverted}:${valConverted}`;
    }

    if (cssBody[end] === ';') {
      result += ';';
      i = end + 1;
    } else {
      i = end;
    }
  }

  return result;
}

function chuyenGiaTriCss(rawVal: string, rawPropName: string, dir: Direction, hit: () => void): string {
  const propNorm = rawPropName.normalize('NFC').toLowerCase();
  const isTransition = propNorm === 'transition' || propNorm === 'chuyển_cảnh';
  let out = '';
  let i = 0;

  while (i < rawVal.length) {
    const ch = rawVal[i];

    // Chuỗi trong CSS (vd: "Plus Jakarta Sans") giữ nguyên
    if (ch === '"' || ch === "'") {
      const q = ch;
      let j = i + 1;
      while (j < rawVal.length) {
        if (rawVal[j] === '\\' && j + 1 < rawVal.length) {
          j += 2;
          continue;
        }
        if (rawVal[j] === q) {
          j += 1;
          break;
        }
        j += 1;
      }
      out += rawVal.slice(i, j);
      i = j;
      continue;
    }

    // Màu hex (#0f172a) giữ nguyên
    if (ch === '#') {
      let j = i + 1;
      while (j < rawVal.length && /[0-9a-fA-F]/.test(rawVal[j])) j += 1;
      out += rawVal.slice(i, j);
      i = j;
      continue;
    }

    // Token chữ/số/gạch ngang
    if (/[\p{L}\p{M}_-]/u.test(ch)) {
      let j = i + 1;
      while (j < rawVal.length && /[\p{L}\p{M}\p{N}_-]/u.test(rawVal[j])) j += 1;
      const tok = rawVal.slice(i, j);
      // Không dịch tên hàm CSS như rgb(...), scale(...), var(...)
      const isFuncCall = rawVal[j] === '(';
      // Không dịch giá trị CSS ngay sau chữ số (vd: 14px, 0.12s)
      const prev = rawVal[i - 1] ?? '';
      const isUnit = /[0-9.]/.test(prev);
      if (!isFuncCall && !isUnit) {
        const key = tok.normalize('NFC').toLowerCase();
        const mappedVal = dir === 'to-vi' ? CSS_VAL_MAP.toVi.get(key) : CSS_VAL_MAP.toOrig.get(key);
        if (mappedVal !== undefined) {
          hit();
          out += mappedVal;
        } else if (isTransition) {
          const mappedProp = dir === 'to-vi' ? CSS_PROP_MAP.toVi.get(key) : CSS_PROP_MAP.toOrig.get(key);
          if (mappedProp !== undefined) {
            hit();
            out += mappedProp;
          } else {
            out += tok;
          }
        } else {
          out += tok;
        }
      } else {
        out += tok;
      }
      i = j;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

/**
 * Chuyển đổi selector CSS (`nút:khi_nhấn`, `nội_dung_web`, `.hop`, `#ghi-chu`).
 * Tuyệt đối KHÔNG dịch tên class (sau `.`) hoặc ID (sau `#`).
 */
function chuyenSelectorCss(selector: string, dir: Direction, hit: () => void): string {
  let out = '';
  let i = 0;

  while (i < selector.length) {
    const ch = selector[i];

    // Giữ nguyên comment
    if (ch === '/' && selector[i + 1] === '*') {
      const end = selector.indexOf('*/', i + 2);
      if (end === -1) {
        out += selector.slice(i);
        break;
      }
      out += selector.slice(i, end + 2);
      i = end + 2;
      continue;
    }

    // Class (.hop) hoặc ID (#ghi-chu): giữ nguyên toàn bộ tên ngay sau '.' / '#'
    if (ch === '.' || ch === '#') {
      let j = i + 1;
      while (j < selector.length && /[\p{L}\p{M}\p{N}_-]/u.test(selector[j])) j += 1;
      out += selector.slice(i, j);
      i = j;
      continue;
    }

    // Pseudo-class (:hover / :khi_rê_chuột, :active / :khi_nhấn...)
    if (ch === ':') {
      let j = i + 1;
      if (selector[j] === ':') j += 1;
      const startTok = j;
      while (j < selector.length && /[\p{L}\p{M}\p{N}_-]/u.test(selector[j])) j += 1;
      const tok = selector.slice(startTok, j);
      const mapped = tok ? mapToken(tok, CSS_PSEUDO_MAP, dir, hit) : '';
      out += selector.slice(i, startTok) + mapped;
      i = j;
      continue;
    }

    // Thẻ HTML trần trong selector (body, h1, button, nội_dung_web, nút...)
    if (/[\p{L}\p{M}_]/u.test(ch)) {
      let j = i + 1;
      while (j < selector.length && /[\p{L}\p{M}\p{N}_-]/u.test(selector[j])) j += 1;
      const tok = selector.slice(i, j);
      out += mapToken(tok, TAG_MAP, dir, hit);
      i = j;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

/**
 * Chuyển đổi toàn bộ nội dung CSS bên trong thẻ <style>/<định_dạng>.
 * Bảo toàn 100% xuống dòng, khoảng trắng, comment, màu sắc và class/id.
 */
export function chuyenKhoiCss(cssSource: string, dir: Direction, onReplace?: () => void): string {
  const hit = onReplace ?? (() => undefined);
  let out = '';
  let i = 0;

  while (i < cssSource.length) {
    // Comment ngoài block
    if (cssSource[i] === '/' && cssSource[i + 1] === '*') {
      const end = cssSource.indexOf('*/', i + 2);
      if (end === -1) {
        out += cssSource.slice(i);
        break;
      }
      out += cssSource.slice(i, end + 2);
      i = end + 2;
      continue;
    }

    const openBrace = cssSource.indexOf('{', i);
    if (openBrace === -1) {
      out += chuyenSelectorCss(cssSource.slice(i), dir, hit);
      break;
    }

    const selectorPart = cssSource.slice(i, openBrace);
    out += chuyenSelectorCss(selectorPart, dir, hit) + '{';

    const closeBrace = cssSource.indexOf('}', openBrace + 1);
    if (closeBrace === -1) {
      out += chuyenKhaiBaoCss(cssSource.slice(openBrace + 1), dir, hit);
      break;
    }

    const bodyPart = cssSource.slice(openBrace + 1, closeBrace);
    out += chuyenKhaiBaoCss(bodyPart, dir, hit) + '}';
    i = closeBrace + 1;
  }

  return out;
}

function chuyenThuocTinhTrongThe(
  rawAttrs: string,
  dir: Direction,
  hit: () => void
): string {
  let out = '';
  let i = 0;

  while (i < rawAttrs.length) {
    const ch = rawAttrs[i];
    if (/\s/.test(ch) || ch === '/') {
      out += ch;
      i += 1;
      continue;
    }

    // Đọc tên thuộc tính
    const nameStart = i;
    while (i < rawAttrs.length && !/[\s=/>]/.test(rawAttrs[i])) i += 1;
    const rawName = rawAttrs.slice(nameStart, i);
    const mappedName = mapToken(rawName, ATTR_MAP, dir, hit);
    out += mappedName;

    // Khoảng trắng trước '='
    const wsStart = i;
    while (i < rawAttrs.length && /\s/.test(rawAttrs[i])) i += 1;
    out += rawAttrs.slice(wsStart, i);

    if (rawAttrs[i] === '=') {
      out += '=';
      i += 1;
      const wsAfter = i;
      while (i < rawAttrs.length && /\s/.test(rawAttrs[i])) i += 1;
      out += rawAttrs.slice(wsAfter, i);

      const q = rawAttrs[i];
      if (q === '"' || q === "'") {
        const valStart = i + 1;
        let valEnd = valStart;
        while (valEnd < rawAttrs.length && rawAttrs[valEnd] !== q) valEnd += 1;
        const valBody = rawAttrs.slice(valStart, valEnd);
        const isStyleAttr =
          rawName.normalize('NFC').toLowerCase() === 'style' ||
          rawName.normalize('NFC').toLowerCase() === 'kiểu_dáng';
        const convertedVal = isStyleAttr ? chuyenKhaiBaoCss(valBody, dir, hit) : valBody;
        out += q + convertedVal + (rawAttrs[valEnd] ?? '');
        i = valEnd + 1;
      } else {
        const unqStart = i;
        while (i < rawAttrs.length && !/[\s/>]/.test(rawAttrs[i])) i += 1;
        out += rawAttrs.slice(unqStart, i);
      }
    }
  }

  return out;
}

/**
 * Chuyển đổi cấu trúc HTML + CSS (thẻ, thuộc tính, <!doctype>, <style>, style="...")
 * theo hướng `to-vi` (chuẩn -> tiếng Việt) hoặc `to-orig` (tiếng Việt -> chuẩn trình duyệt).
 * Bỏ qua nội dung bên trong thẻ <script>/<mã_lệnh>, comment HTML và văn bản thường.
 */
export function chuyenHtmlCss(source: string, dir: Direction): WebTransformResult {
  let replacedCount = 0;
  const hit = () => {
    replacedCount += 1;
  };

  let out = '';
  let i = 0;

  while (i < source.length) {
    const lt = source.indexOf('<', i);
    if (lt === -1) {
      out += source.slice(i);
      break;
    }

    // Văn bản bình thường giữa các thẻ -> giữ nguyên 100%!
    out += source.slice(i, lt);

    // Comment HTML <!-- ... -->
    if (source.startsWith('<!--', lt)) {
      const end = source.indexOf('-->', lt + 4);
      if (end === -1) {
        out += source.slice(lt);
        break;
      }
      out += source.slice(lt, end + 3);
      i = end + 3;
      continue;
    }

    // Doctype: <!doctype html> <-> <!tài_liệu trang_web> (chỉ cắt tối đa 48 ký tự tránh O(N²))
    const doctypeMatch = source
      .slice(lt, lt + 48)
      .match(/^<!\s*(doctype\s+html|tài_liệu\s+trang_web)\s*>/i);
    if (doctypeMatch) {
      hit();
      out += dir === 'to-vi' ? '<!tài_liệu trang_web>' : '<!doctype html>';
      i = lt + doctypeMatch[0].length;
      continue;
    }

    // Tìm dấu '>' kết thúc thẻ (bỏ qua '>' nằm trong chuỗi thuộc tính)
    let gt = lt + 1;
    let quote: string | null = null;
    while (gt < source.length) {
      const c = source[gt];
      if (quote) {
        if (c === quote) quote = null;
      } else {
        if (c === '"' || c === "'") quote = c;
        else if (c === '>') break;
      }
      gt += 1;
    }

    if (gt >= source.length) {
      out += source.slice(lt);
      break;
    }

    const innerTag = source.slice(lt + 1, gt);
    const tagMatch = innerTag.match(/^(\/?)([\p{L}\p{M}\p{N}_-]+)([\s\S]*)$/u);
    if (!tagMatch) {
      out += source.slice(lt, gt + 1);
      i = gt + 1;
      continue;
    }

    const slash = tagMatch[1];
    const rawTagName = tagMatch[2];
    const rawRest = tagMatch[3];
    const mappedTagName = mapToken(rawTagName, TAG_MAP, dir, hit);
    const convertedRest = slash ? rawRest : chuyenThuocTinhTrongThe(rawRest, dir, hit);
    out += `<${slash}${mappedTagName}${convertedRest}>`;

    const origTagLower = (dir === 'to-vi' ? rawTagName : mappedTagName).normalize('NFC').toLowerCase();

    // Nếu là thẻ mở <style> / <định_dạng>: dịch toàn bộ nội dung CSS cho tới thẻ đóng
    if (!slash && origTagLower === 'style') {
      const closeRe = /<\/\s*(style|định_dạng)\s*>/gi;
      closeRe.lastIndex = gt + 1;
      const closeMatch = closeRe.exec(source);
      if (closeMatch) {
        const cssBody = source.slice(gt + 1, closeMatch.index);
        out += chuyenKhoiCss(cssBody, dir, hit);
        const closeTagName = dir === 'to-vi' ? 'định_dạng' : 'style';
        hit();
        out += `</${closeTagName}>`;
        i = closeMatch.index + closeMatch[0].length;
        continue;
      }
    }

    // Nếu là thẻ mở <script> / <mã_lệnh>: giữ nguyên phần thân để bộ chuyển JS xử lý riêng
    if (!slash && origTagLower === 'script') {
      const closeRe = /<\/\s*(script|mã_lệnh)\s*>/gi;
      closeRe.lastIndex = gt + 1;
      const closeMatch = closeRe.exec(source);
      if (closeMatch) {
        out += source.slice(gt + 1, closeMatch.index);
        const closeTagName = dir === 'to-vi' ? 'mã_lệnh' : 'script';
        hit();
        out += `</${closeTagName}>`;
        i = closeMatch.index + closeMatch[0].length;
        continue;
      }
    }

    i = gt + 1;
  }

  return { code: out, replacedCount };
}

/**
 * Kiểm tra xem tệp hoặc nội dung có phải HTML/CSS (để hiện nút đổi nhanh sang Tiếng Việt).
 */
export function coTheChuyenHtmlCss(fileName: string, content: string): boolean {
  const lower = fileName.toLowerCase();
  if (
    lower.endsWith('.html') ||
    lower.endsWith('.htm') ||
    lower.endsWith('.html.vn') ||
    lower.endsWith('.css') ||
    lower.endsWith('.css.vn')
  ) {
    return true;
  }
  return /<!\s*(?:doctype|tài_liệu)|<\s*(?:html|head|body|div|section|button|style|trang_web|đầu_trang|nội_dung_web|định_dạng|khối|nút)\b/i.test(
    content
  );
}

/**
 * Chuyển đổi HTML hoặc CSS thông minh dựa vào tên tệp và nội dung:
 * - Tệp .css / .css.vn (hoặc khối CSS thuần không có thẻ HTML): chuyển bằng chuyenKhoiCss.
 * - Các trường hợp còn lại: chuyển bằng chuyenHtmlCss (giữ nguyên nội dung <script>, text, comment).
 */
export function chuyenHtmlCssThongMinh(
  source: string,
  fileName: string,
  dir: Direction
): WebTransformResult {
  const lower = fileName.toLowerCase();
  const isCssFile = lower.endsWith('.css') || lower.endsWith('.css.vn');
  const hasHtmlTag = /<\s*\/?\s*[\p{L}\p{M}]/u.test(source);
  if (isCssFile || (!hasHtmlTag && /\{[\s\S]*:[\s\S]*\}/.test(source))) {
    let replacedCount = 0;
    const code = chuyenKhoiCss(source, dir, () => {
      replacedCount += 1;
    });
    return { code, replacedCount };
  }
  return chuyenHtmlCss(source, dir);
}
