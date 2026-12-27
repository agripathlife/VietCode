import type { TargetLang, UniversalLang } from '../types';

export interface LoiCuPhap {
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  message: string;
  severity: 'error' | 'warning';
}

const CAP_NGOAC_MO: Record<string, string> = {
  '(': ')',
  '[': ']',
  '{': '}',
};

const CAP_NGOAC_DONG: Record<string, string> = {
  ')': '(',
  ']': '[',
  '}': '{',
};

const THE_RONG_HTML = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta',
  'param', 'source', 'track', 'wbr',
  'siêu_dữ_liệu', 'liên_kết_ngoài', 'ảnh', 'hình_ảnh', 'xuống_dòng',
  'đường_kẻ', 'đường_kẻ_ngang', 'ô_nhập', 'nguồn_media',
]);

const THE_NOI_DUNG_THO = new Set([
  'script', 'style', 'mã_lệnh', 'định_dạng',
]);

function laFileHtml(targetLang: TargetLang, universalLang?: UniversalLang): boolean {
  if (universalLang === 'html') return true;
  if (universalLang === 'css') return false;
  return targetLang === 'html';
}

function laFilePython(targetLang: TargetLang, universalLang?: UniversalLang): boolean {
  return targetLang === 'python' || universalLang === 'python';
}

function kiemTraNgoacVaChuoi(code: string, isPython: boolean): LoiCuPhap[] {
  const issues: LoiCuPhap[] = [];
  const stack: Array<{ ch: string; line: number; col: number }> = [];

  let line = 1;
  let col = 1;
  let i = 0;
  const len = code.length;

  while (i < len) {
    const ch = code[i];
    const next = code[i + 1];

    // Xử lý xuống dòng CRLF / LF
    if (ch === '\r') {
      if (next === '\n') i += 1;
      line += 1;
      col = 1;
      i += 1;
      continue;
    }
    if (ch === '\n') {
      line += 1;
      col = 1;
      i += 1;
      continue;
    }

    // Comment một dòng
    if ((!isPython && ch === '/' && next === '/') || (isPython && ch === '#')) {
      while (i < len && code[i] !== '\n' && code[i] !== '\r') {
        i += 1;
        col += 1;
      }
      continue;
    }

    // Comment nhiều dòng /* ... */
    if (!isPython && ch === '/' && next === '*') {
      const startLine = line;
      const startCol = col;
      i += 2;
      col += 2;
      let closed = false;
      while (i < len) {
        if (code[i] === '*' && code[i + 1] === '/') {
          i += 2;
          col += 2;
          closed = true;
          break;
        }
        if (code[i] === '\n') {
          line += 1;
          col = 1;
        } else {
          col += 1;
        }
        i += 1;
      }
      if (!closed) {
        issues.push({
          line: startLine,
          column: startCol,
          endLine: startLine,
          endColumn: startCol + 2,
          message: 'Chú thích khối /* ... */ chưa được đóng.',
          severity: 'warning',
        });
      }
      continue;
    }

    // Chuỗi nhiều dòng Python (''' hoặc """)
    if (isPython && (ch === '"' || ch === "'") && code[i + 1] === ch && code[i + 2] === ch) {
      const quote = ch;
      i += 3;
      col += 3;
      while (i < len) {
        if (code[i] === '\\' && i + 1 < len) {
          i += 2;
          col += 2;
          continue;
        }
        if (code[i] === quote && code[i + 1] === quote && code[i + 2] === quote) {
          i += 3;
          col += 3;
          break;
        }
        if (code[i] === '\n') {
          line += 1;
          col = 1;
        } else {
          col += 1;
        }
        i += 1;
      }
      continue;
    }

    // Chuỗi mẫu JS (`...`) được phép xuống dòng
    if (!isPython && ch === '`') {
      const startLine = line;
      const startCol = col;
      i += 1;
      col += 1;
      let closed = false;
      while (i < len) {
        if (code[i] === '\\' && i + 1 < len) {
          i += 2;
          col += 2;
          continue;
        }
        if (code[i] === '`') {
          i += 1;
          col += 1;
          closed = true;
          break;
        }
        if (code[i] === '\n') {
          line += 1;
          col = 1;
        } else {
          col += 1;
        }
        i += 1;
      }
      if (!closed) {
        issues.push({
          line: startLine,
          column: startCol,
          endLine: startLine,
          endColumn: startCol + 1,
          message: 'Chuỗi mẫu `...` chưa được đóng.',
          severity: 'error',
        });
      }
      continue;
    }

    // Chuỗi đơn dòng "..." hoặc '...'
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const startLine = line;
      const startCol = col;
      i += 1;
      col += 1;
      let closed = false;
      while (i < len) {
        const c = code[i];
        if (c === '\\' && i + 1 < len) {
          i += 2;
          col += 2;
          continue;
        }
        if (c === '\n' || c === '\r') {
          break;
        }
        if (c === quote) {
          i += 1;
          col += 1;
          closed = true;
          break;
        }
        i += 1;
        col += 1;
      }
      if (!closed) {
        issues.push({
          line: startLine,
          column: startCol,
          endLine: startLine,
          endColumn: Math.max(startCol + 1, col),
          message: `Chuỗi ký tự ${quote}...${quote} chưa được đóng.`,
          severity: 'error',
        });
      }
      continue;
    }

    // Ngoặc mở / đóng
    if (CAP_NGOAC_MO[ch]) {
      stack.push({ ch, line, col });
    } else if (CAP_NGOAC_DONG[ch]) {
      const expectedOpen = CAP_NGOAC_DONG[ch];
      const top = stack[stack.length - 1];
      if (!top) {
        issues.push({
          line,
          column: col,
          endLine: line,
          endColumn: col + 1,
          message: `Thừa dấu đóng "${ch}" không có dấu mở "${expectedOpen}" tương ứng.`,
          severity: 'error',
        });
      } else if (top.ch !== expectedOpen) {
        issues.push({
          line,
          column: col,
          endLine: line,
          endColumn: col + 1,
          message: `Dấu đóng "${ch}" không khớp với dấu mở "${top.ch}" ở dòng ${top.line}.`,
          severity: 'error',
        });
        stack.pop();
      } else {
        stack.pop();
      }
    }

    i += 1;
    col += 1;
  }

  for (const leftover of stack) {
    issues.push({
      line: leftover.line,
      column: leftover.col,
      endLine: leftover.line,
      endColumn: leftover.col + 1,
      message: `Thiếu dấu đóng "${CAP_NGOAC_MO[leftover.ch]}" cho "${leftover.ch}".`,
      severity: 'error',
    });
  }

  return issues;
}

function kiemTraTheHtml(code: string): LoiCuPhap[] {
  const issues: LoiCuPhap[] = [];
  const stack: Array<{ name: string; line: number; col: number }> = [];
  const tagRegex = /<!--[\s\S]*?-->|<!([^>]*)>|<\/?\s*([\p{L}\p{N}_-]+)(?:\s+[^<>]*)?(\/?)>/gu;

  let insideRawTag: string | null = null;
  let match: RegExpExecArray | null;
  let lastOffset = 0;
  let curLine = 1;
  let curCol = 1;

  const advanceTo = (targetOffset: number): { line: number; col: number } => {
    for (let i = lastOffset; i < targetOffset; i += 1) {
      if (code[i] === '\n') {
        curLine += 1;
        curCol = 1;
      } else if (code[i] !== '\r') {
        curCol += 1;
      }
    }
    lastOffset = targetOffset;
    return { line: curLine, col: curCol };
  };

  while ((match = tagRegex.exec(code)) !== null) {
    const raw = match[0];
    if (raw.startsWith('<!--') || raw.startsWith('<!')) continue;

    const tagName = (match[2] ?? '').toLowerCase();
    const isClosing = raw.startsWith('</');
    const isSelfClosing = match[3] === '/' || THE_RONG_HTML.has(tagName);
    if (!tagName) continue;

    if (insideRawTag) {
      if (isClosing && tagName === insideRawTag) {
        insideRawTag = null;
      }
      continue;
    }

    const pos = advanceTo(match.index);

    if (isClosing) {
      const top = stack[stack.length - 1];
      if (!top) {
        issues.push({
          line: pos.line,
          column: pos.col,
          endLine: pos.line,
          endColumn: pos.col + raw.length,
          message: `Thẻ đóng </${tagName}> thừa (không tìm thấy thẻ mở).`,
          severity: 'warning',
        });
      } else if (top.name === tagName) {
        stack.pop();
      } else {
        const idx = [...stack].reverse().findIndex((item) => item.name === tagName);
        if (idx >= 0) {
          const removeFrom = stack.length - 1 - idx;
          const skipped = stack.splice(removeFrom);
          for (let s = skipped.length - 1; s >= 1; s -= 1) {
            const unclosed = skipped[s];
            issues.push({
              line: unclosed.line,
              column: unclosed.col,
              endLine: unclosed.line,
              endColumn: unclosed.col + unclosed.name.length + 2,
              message: `Thẻ <${unclosed.name}> chưa được đóng trước </${tagName}>.`,
              severity: 'warning',
            });
          }
        } else {
          issues.push({
            line: pos.line,
            column: pos.col,
            endLine: pos.line,
            endColumn: pos.col + raw.length,
            message: `Thẻ đóng </${tagName}> không khớp với thẻ mở <${top.name}> ở dòng ${top.line}.`,
            severity: 'warning',
          });
        }
      }
      continue;
    }

    if (isSelfClosing) continue;

    if (THE_NOI_DUNG_THO.has(tagName)) {
      insideRawTag = tagName;
      continue;
    }

    stack.push({ name: tagName, line: pos.line, col: pos.col });
  }

  for (const unclosed of stack) {
    issues.push({
      line: unclosed.line,
      column: unclosed.col,
      endLine: unclosed.line,
      endColumn: unclosed.col + unclosed.name.length + 2,
      message: `Thẻ <${unclosed.name}> chưa được đóng.`,
      severity: 'warning',
    });
  }

  return issues;
}

/**
 * Kiểm tra cú pháp nhẹ ngay khi gõ để đẩy gạch chân đỏ/vàng lên Monaco Editor.
 * Tránh báo sai giả (bỏ qua comment, chuỗi mẫu, thẻ rỗng HTML và giới hạn tối đa 25 cảnh báo).
 */
export function kiemTraCuPhapTrucTiep(
  code: string,
  targetLang: TargetLang,
  universalLang?: UniversalLang
): LoiCuPhap[] {
  if (!code || code.length > 150_000) return [];

  if (laFileHtml(targetLang, universalLang)) {
    return kiemTraTheHtml(code).slice(0, 25);
  }

  // Với Rust/C/C++ ở dạng gốc, bỏ qua kiểm tra chuỗi đơn giản (lifetime 'a trong Rust)
  if (universalLang === 'rust') {
    return [];
  }

  return kiemTraNgoacVaChuoi(code, laFilePython(targetLang, universalLang)).slice(0, 25);
}
