export interface KetQuaGanDong {
  html: string;
  taggedCount: number;
}

const THE_BO_QUA = new Set([
  'html',
  'head',
  'meta',
  'title',
  'link',
  'style',
  'script',
  'base',
  'noscript',
  'template',
  'br',
  'wbr',
  'param',
  'source',
  'track',
  'defs',
  'clippath',
  'mask',
  'lineargradient',
  'radialgradient',
  'stop',
]);

function timCuoiTheMo(html: string, startIndex: number): number {
  let i = startIndex + 1;
  let quote: '"' | "'" | null = null;
  while (i < html.length) {
    const ch = html[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i;
    }
    i += 1;
  }
  return -1;
}

function anhXaDong(rawLine: number, lineMap?: number[]): number {
  if (!lineMap || lineMap.length === 0) return rawLine;
  const mapped = lineMap[rawLine - 1];
  return typeof mapped === 'number' && mapped >= 1 ? mapped : rawLine;
}

/**
 * Gắn thuộc tính `data-vc-line="<số dòng gốc>"` cho các thẻ HTML/SVG hiển thị chính
 * mà KHÔNG làm thay đổi số dòng tài liệu hay đụng vào nội dung trong <script>, <style>, comment.
 */
export function ganThuocTinhDongHtml(html: string, lineMap?: number[]): KetQuaGanDong {
  if (!html) return { html: '', taggedCount: 0 };

  let out = '';
  let i = 0;
  let line = 1;
  let taggedCount = 0;
  let rawTagEnd: 'script' | 'style' | null = null;

  while (i < html.length) {
    const ch = html[i];

    if (ch !== '<') {
      if (ch === '\n') line += 1;
      out += ch;
      i += 1;
      continue;
    }

    // Nếu đang ở bên trong <script> hoặc <style>, chỉ tìm thẻ đóng tương ứng
    if (rawTagEnd) {
      const closePrefix = `</${rawTagEnd}`;
      const restLower = html.slice(i, i + closePrefix.length + 1).toLowerCase();
      const boundaryChar = restLower[closePrefix.length] ?? '';
      if (
        restLower.startsWith(closePrefix) &&
        (boundaryChar === '>' || boundaryChar === '/' || /\s/.test(boundaryChar))
      ) {
        const closeEnd = timCuoiTheMo(html, i);
        if (closeEnd !== -1) {
          const rawClose = html.slice(i, closeEnd + 1);
          line += (rawClose.match(/\n/g) ?? []).length;
          out += rawClose;
          i = closeEnd + 1;
          rawTagEnd = null;
          continue;
        }
      }
      out += ch;
      i += 1;
      continue;
    }

    // Comment HTML <!-- ... -->
    if (html.startsWith('<!--', i)) {
      const commentEnd = html.indexOf('-->', i + 4);
      const end = commentEnd === -1 ? html.length : commentEnd + 3;
      const chunk = html.slice(i, end);
      line += (chunk.match(/\n/g) ?? []).length;
      out += chunk;
      i = end;
      continue;
    }

    // Khai báo DOCTYPE / CDATA / PI
    const nextChar = html[i + 1];
    if (nextChar === '!' || nextChar === '?') {
      const declEnd = html.indexOf('>', i + 2);
      const end = declEnd === -1 ? html.length : declEnd + 1;
      const chunk = html.slice(i, end);
      line += (chunk.match(/\n/g) ?? []).length;
      out += chunk;
      i = end;
      continue;
    }

    // Thẻ đóng </...>
    if (nextChar === '/') {
      const closeEnd = timCuoiTheMo(html, i);
      if (closeEnd === -1) {
        out += ch;
        i += 1;
        continue;
      }
      const chunk = html.slice(i, closeEnd + 1);
      line += (chunk.match(/\n/g) ?? []).length;
      out += chunk;
      i = closeEnd + 1;
      continue;
    }

    // Đọc tên thẻ mở
    const nameMatch = html.slice(i + 1, i + 40).match(/^([a-zA-Z][a-zA-Z0-9:-]*)/);
    if (!nameMatch) {
      out += ch;
      i += 1;
      continue;
    }

    const tagName = nameMatch[1];
    const tagLower = tagName.toLowerCase();
    const tagEnd = timCuoiTheMo(html, i);
    if (tagEnd === -1) {
      out += ch;
      i += 1;
      continue;
    }

    const fullTag = html.slice(i, tagEnd + 1);
    const openLine = line;
    line += (fullTag.match(/\n/g) ?? []).length;

    const alreadyTagged = /\bdata-vc-line\s*=/i.test(fullTag);
    const shouldTag = !THE_BO_QUA.has(tagLower) && !alreadyTagged;

    if (shouldTag) {
      const mappedLine = anhXaDong(openLine, lineMap);
      const insertAt = 1 + tagName.length;
      const injected =
        fullTag.slice(0, insertAt) + ` data-vc-line="${mappedLine}"` + fullTag.slice(insertAt);
      out += injected;
      taggedCount += 1;
    } else {
      out += fullTag;
    }

    const isSelfClosing = /\/\s*>$/.test(fullTag);
    if (!isSelfClosing && (tagLower === 'script' || tagLower === 'style')) {
      rawTagEnd = tagLower;
    }

    i = tagEnd + 1;
  }

  return { html: out, taggedCount };
}
