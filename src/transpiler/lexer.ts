import type { Token } from './types';

export type LexerMode = 'javascript' | 'python';

// Hỗ trợ nhận diện đầy đủ định danh Unicode tiếng Việt (cả dựng sẵn NFC và tổ hợp NFD)
const RE_IDENT_START = /[\p{L}_$]/u;
const RE_IDENT_PART = /[\p{L}\p{M}\p{N}_$]/u;
const RE_IDENT_START_PY = /[\p{L}_]/u;
const RE_IDENT_PART_PY = /[\p{L}\p{M}\p{N}_]/u;
const RE_DIGIT = /[0-9]/;

/**
 * Tách chuỗi mã nguồn tiếng Việt thành danh sách token có giữ nguyên vị trí dòng/cột.
 * Không dùng regex replace toàn file để bảo đảm chuỗi và comment không bao giờ bị dịch nhầm.
 */
export function tokenize(source: string, mode: LexerMode): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let line = 1;
  let column = 1;

  // Ngăn xếp theo dõi biểu thức nội suy ${...} (JS) hoặc f"{...}" (Python)
  const interpolationStack: Array<{ braceDepth: number; quote: string; isTriple?: boolean; isFString?: boolean }> = [];

  const peek = (offset = 0): string => source[i + offset] ?? '';

  const advance = (): string => {
    const ch = source[i] ?? '';
    i += 1;
    if (ch === '\n') {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
    return ch;
  };

  const pushToken = (type: Token['type'], value: string, startLine: number, startCol: number) => {
    if (value.length > 0) {
      tokens.push({ type, value, line: startLine, column: startCol });
    }
  };

  const readJSLineComment = () => {
    const startLine = line;
    const startCol = column;
    let buf = '';
    while (i < source.length && peek() !== '\n') {
      buf += advance();
    }
    pushToken('comment', buf, startLine, startCol);
  };

  const readJSBlockComment = () => {
    const startLine = line;
    const startCol = column;
    let buf = advance() + advance(); // /*
    while (i < source.length) {
      if (peek() === '*' && peek(1) === '/') {
        buf += advance() + advance();
        break;
      }
      buf += advance();
    }
    pushToken('comment', buf, startLine, startCol);
  };

  const readQuotedString = (quote: string, isRaw = false) => {
    const startLine = line;
    const startCol = column;
    let buf = advance(); // mở nháy
    while (i < source.length) {
      const ch = peek();
      if (!isRaw && ch === '\\' && i + 1 < source.length) {
        buf += advance() + advance();
        continue;
      }
      if (ch === quote) {
        buf += advance();
        break;
      }
      buf += advance();
    }
    pushToken('string', buf, startLine, startCol);
  };

  const readPythonTripleString = (quote: string, isFString = false, prefix = '') => {
    const startLine = line;
    const startCol = column;
    let buf = prefix + advance() + advance() + advance(); // ''' hoặc """
    while (i < source.length) {
      const ch = peek();
      if (ch === '\\' && i + 1 < source.length) {
        buf += advance() + advance();
        continue;
      }
      if (isFString && ch === '{') {
        if (peek(1) === '{') {
          buf += advance() + advance();
          continue;
        }
        buf += advance();
        pushToken('template_start', buf, startLine, startCol);
        interpolationStack.push({ braceDepth: 0, quote, isTriple: true, isFString: true });
        return;
      }
      if (ch === quote && peek(1) === quote && peek(2) === quote) {
        buf += advance() + advance() + advance();
        break;
      }
      buf += advance();
    }
    pushToken('string', buf, startLine, startCol);
  };

  const readPythonFStringBody = (quote: string, isTriple: boolean, prefix = '', isContinuation = false) => {
    const startLine = line;
    const startCol = column;
    let buf = prefix;
    if (!isContinuation) {
      buf += isTriple ? advance() + advance() + advance() : advance();
    }
    while (i < source.length) {
      const ch = peek();
      if (ch === '\\' && i + 1 < source.length) {
        buf += advance() + advance();
        continue;
      }
      if (ch === '{') {
        if (peek(1) === '{') {
          buf += advance() + advance();
          continue;
        }
        buf += advance();
        pushToken(isContinuation ? 'template_middle' : 'template_start', buf, startLine, startCol);
        interpolationStack.push({ braceDepth: 0, quote, isTriple, isFString: true });
        return;
      }
      if (isTriple) {
        if (ch === quote && peek(1) === quote && peek(2) === quote) {
          buf += advance() + advance() + advance();
          pushToken(isContinuation ? 'template_end' : 'string', buf, startLine, startCol);
          return;
        }
      } else if (ch === quote) {
        buf += advance();
        pushToken(isContinuation ? 'template_end' : 'string', buf, startLine, startCol);
        return;
      }
      buf += advance();
    }
    pushToken(isContinuation ? 'template_end' : 'string', buf, startLine, startCol);
  };

  const readJSTemplateBody = (isContinuation = false) => {
    const startLine = line;
    const startCol = column;
    let buf = isContinuation ? '' : advance(); // `
    while (i < source.length) {
      const ch = peek();
      if (ch === '\\' && i + 1 < source.length) {
        buf += advance() + advance();
        continue;
      }
      if (ch === '$' && peek(1) === '{') {
        buf += advance() + advance();
        pushToken(isContinuation ? 'template_middle' : 'template_start', buf, startLine, startCol);
        interpolationStack.push({ braceDepth: 0, quote: '`' });
        return;
      }
      if (ch === '`') {
        buf += advance();
        pushToken(isContinuation ? 'template_end' : 'string', buf, startLine, startCol);
        return;
      }
      buf += advance();
    }
    pushToken(isContinuation ? 'template_end' : 'string', buf, startLine, startCol);
  };

  while (i < source.length) {
    const ch = peek();
    const startLine = line;
    const startCol = column;

    // Xuống dòng
    if (ch === '\r') {
      if (peek(1) === '\n') {
        pushToken('newline', advance() + advance(), startLine, startCol);
      } else {
        pushToken('newline', advance(), startLine, startCol);
      }
      continue;
    }
    if (ch === '\n') {
      pushToken('newline', advance(), startLine, startCol);
      continue;
    }

    // Khoảng trắng ngang
    if (ch === ' ' || ch === '\t' || ch === '\f' || ch === '\v') {
      let buf = '';
      while (i < source.length && (peek() === ' ' || peek() === '\t' || peek() === '\f' || peek() === '\v')) {
        buf += advance();
      }
      pushToken('whitespace', buf, startLine, startCol);
      continue;
    }

    // Comment
    if (mode === 'javascript' && ch === '/' && peek(1) === '/') {
      readJSLineComment();
      continue;
    }
    if (mode === 'javascript' && ch === '/' && peek(1) === '*') {
      readJSBlockComment();
      continue;
    }
    if (mode === 'python' && ch === '#') {
      readJSLineComment();
      continue;
    }

    // Quản lý dấu ngoặc nhọn trong biểu thức nội suy chuỗi
    if (interpolationStack.length > 0) {
      const top = interpolationStack[interpolationStack.length - 1];
      if (ch === '{') {
        top.braceDepth += 1;
        pushToken('punctuation', advance(), startLine, startCol);
        continue;
      }
      if (ch === '}') {
        if (top.braceDepth === 0) {
          interpolationStack.pop();
          const closeBrace = advance();
          pushToken('punctuation', closeBrace, startLine, startCol);
          if (top.isFString) {
            readPythonFStringBody(top.quote, Boolean(top.isTriple), '', true);
          } else {
            readJSTemplateBody(true);
          }
          continue;
        }
        top.braceDepth -= 1;
        pushToken('punctuation', advance(), startLine, startCol);
        continue;
      }
    }

    // Chuỗi trong JavaScript
    if (mode === 'javascript') {
      if (ch === '"' || ch === "'") {
        readQuotedString(ch);
        continue;
      }
      if (ch === '`') {
        readJSTemplateBody(false);
        continue;
      }
    }

    // Chuỗi trong Python (hỗ trợ tiền tố f/r/b/u và triple quotes)
    if (mode === 'python') {
      const lower = ch.toLowerCase();
      if (
        (lower === 'f' || lower === 'r' || lower === 'b' || lower === 'u') &&
        (peek(1) === '"' || peek(1) === "'")
      ) {
        const prefix = advance();
        const quote = peek();
        const isTriple = peek(1) === quote && peek(2) === quote;
        const isF = prefix.toLowerCase() === 'f';
        const isRaw = prefix.toLowerCase() === 'r';
        if (isTriple) {
          if (isF) {
            readPythonTripleString(quote, true, prefix);
          } else {
            const sLine = startLine;
            const sCol = startCol;
            let buf = prefix + advance() + advance() + advance();
            while (i < source.length) {
              if (!isRaw && peek() === '\\' && i + 1 < source.length) {
                buf += advance() + advance();
                continue;
              }
              if (peek() === quote && peek(1) === quote && peek(2) === quote) {
                buf += advance() + advance() + advance();
                break;
              }
              buf += advance();
            }
            pushToken('string', buf, sLine, sCol);
          }
        } else if (isF) {
          readPythonFStringBody(quote, false, prefix, false);
        } else {
          // Ghi nhớ prefix cùng nội dung chuỗi
          const sLine = startLine;
          const sCol = startCol;
          let buf = prefix + advance();
          while (i < source.length) {
            if (!isRaw && peek() === '\\' && i + 1 < source.length) {
              buf += advance() + advance();
              continue;
            }
            if (peek() === quote) {
              buf += advance();
              break;
            }
            buf += advance();
          }
          pushToken('string', buf, sLine, sCol);
        }
        continue;
      }

      if (
        (lower === 'r' || lower === 'f') &&
        (peek(1).toLowerCase() === 'r' || peek(1).toLowerCase() === 'f') &&
        (peek(2) === '"' || peek(2) === "'")
      ) {
        const prefix = advance() + advance();
        const quote = peek();
        const isTriple = peek(1) === quote && peek(2) === quote;
        if (isTriple) {
          readPythonTripleString(quote, prefix.toLowerCase().includes('f'), prefix);
        } else {
          readPythonFStringBody(quote, false, prefix, false);
        }
        continue;
      }

      if (ch === '"' || ch === "'") {
        const isTriple = peek(1) === ch && peek(2) === ch;
        if (isTriple) {
          readPythonTripleString(ch, false, '');
        } else {
          readQuotedString(ch, false);
        }
        continue;
      }
    }

    // Số (hỗ trợ thập phân, khoa học, hex/bin/oct, gạch dưới)
    if (RE_DIGIT.test(ch)) {
      let buf = '';
      while (i < source.length && /[0-9a-zA-Z_.]/.test(peek())) {
        // Tránh nuốt dấu chấm nếu không theo sau bởi chữ số (vd: 1.toString)
        if (peek() === '.' && !RE_DIGIT.test(peek(1))) break;
        buf += advance();
      }
      pushToken('number', buf, startLine, startCol);
      continue;
    }

    // Định danh Unicode tiếng Việt (hoặc từ khóa)
    const startRe = mode === 'python' ? RE_IDENT_START_PY : RE_IDENT_START;
    const partRe = mode === 'python' ? RE_IDENT_PART_PY : RE_IDENT_PART;
    if (startRe.test(ch)) {
      let buf = '';
      while (i < source.length && partRe.test(peek())) {
        buf += advance();
      }
      pushToken('identifier', buf, startLine, startCol);
      continue;
    }

    // Dấu câu & ngoặc
    if ('(){}[];:,.'.includes(ch)) {
      pushToken('punctuation', advance(), startLine, startCol);
      continue;
    }

    // Toán tử (giữ đơn giản và không nuốt ký tự comment/chuỗi)
    pushToken('operator', advance(), startLine, startCol);
  }

  return tokens;
}
