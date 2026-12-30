import webProfileRaw from './profiles/web.json';
import typescriptProfileRaw from './profiles/typescript.json';
import pythonProfileRaw from './profiles/python.json';
import rustProfileRaw from './profiles/rust.json';
import cProfileRaw from './profiles/c.json';
import cppProfileRaw from './profiles/cpp.json';
import sqlProfileRaw from './profiles/sql.json';
import goProfileRaw from './profiles/go.json';
import shellProfileRaw from './profiles/shell.json';
import kotlinProfileRaw from './profiles/kotlin.json';
import type { UniversalLang } from '../../types';
import { chuyenHtmlCss, chuyenKhoiCss } from '../htmlCssTranspiler';
import { layBanDoAnhXaPack, tachDanhSachPackTuMa } from '../../packs/packRegistry';
import type { LearningPackId } from '../../packs/schema';
import type { LanguageProfile, UniversalToken, UniversalTransformResult } from './schema';

const WEB_PROFILE = webProfileRaw as LanguageProfile;
const TYPESCRIPT_EXT_PROFILE = typescriptProfileRaw as LanguageProfile;
const PYTHON_PROFILE = pythonProfileRaw as LanguageProfile;
const RUST_PROFILE = rustProfileRaw as LanguageProfile;
const C_PROFILE = cProfileRaw as LanguageProfile;
const CPP_PROFILE = cppProfileRaw as LanguageProfile;
const SQL_PROFILE = sqlProfileRaw as LanguageProfile;
const GO_PROFILE = goProfileRaw as LanguageProfile;
const SHELL_PROFILE = shellProfileRaw as LanguageProfile;
const KOTLIN_PROFILE = kotlinProfileRaw as LanguageProfile;

// TypeScript kế thừa toàn bộ từ khóa từ web.json và bổ sung các từ khóa/kiểu tiện ích đặc trưng của TS
const TS_PROFILE: LanguageProfile = {
  ...WEB_PROFILE,
  ...TYPESCRIPT_EXT_PROFILE,
  id: 'typescript',
  label: 'TypeScript',
  shortLabel: 'TS',
  extensions: ['.ts', '.tsx'],
  monacoLanguage: 'typescript',
  commentStyle: 'c',
  runtime: 'iframe-js',
  keywords: [...WEB_PROFILE.keywords, ...TYPESCRIPT_EXT_PROFILE.keywords],
};

const HTML_PROFILE: LanguageProfile = {
  ...WEB_PROFILE,
  id: 'html',
  label: 'HTML / Web',
  shortLabel: 'HTML',
  extensions: ['.html', '.htm'],
  monacoLanguage: 'html',
  commentStyle: 'html',
  runtime: 'iframe-html',
};

const CSS_PROFILE: LanguageProfile = {
  ...WEB_PROFILE,
  id: 'css',
  label: 'CSS / Kiểu dáng',
  shortLabel: 'CSS',
  extensions: ['.css'],
  monacoLanguage: 'css',
  commentStyle: 'c',
  runtime: 'iframe-html',
};

export const DANH_SACH_PROFILE: LanguageProfile[] = [
  WEB_PROFILE,
  TS_PROFILE,
  PYTHON_PROFILE,
  RUST_PROFILE,
  C_PROFILE,
  CPP_PROFILE,
  SQL_PROFILE,
  GO_PROFILE,
  SHELL_PROFILE,
  KOTLIN_PROFILE,
];

const PROFILE_MAP: Record<UniversalLang, LanguageProfile> = {
  javascript: WEB_PROFILE,
  typescript: TS_PROFILE,
  html: HTML_PROFILE,
  css: CSS_PROFILE,
  python: PYTHON_PROFILE,
  rust: RUST_PROFILE,
  c: C_PROFILE,
  cpp: CPP_PROFILE,
  sql: SQL_PROFILE,
  go: GO_PROFILE,
  shell: SHELL_PROFILE,
  kotlin: KOTLIN_PROFILE,
};

interface CompiledLookup {
  toVi: Map<string, string>;
  toOrig: Map<string, string>;
}

const LOOKUP_CACHE = new Map<UniversalLang, CompiledLookup>();

function layBangTraCuu(lang: UniversalLang): CompiledLookup {
  const cached = LOOKUP_CACHE.get(lang);
  if (cached) return cached;

  const profile = PROFILE_MAP[lang];
  const toVi = new Map<string, string>();
  const toOrig = new Map<string, string>();

  for (const entry of profile.keywords) {
    const kOrig = entry.orig.normalize('NFC');
    const kVi = entry.vi.normalize('NFC');
    toVi.set(kOrig, kVi);
    toOrig.set(kVi, kOrig);
  }

  const compiled = { toVi, toOrig };
  LOOKUP_CACHE.set(lang, compiled);
  return compiled;
}

export function layProfileNgonNgu(lang: UniversalLang): LanguageProfile {
  return PROFILE_MAP[lang];
}

/**
 * Nhận diện ngôn ngữ phổ quát dựa trên phần mở rộng của tên file (GitHub hoặc cục bộ).
 */
export function nhanDienNgonNguTuTenFile(fileName: string): UniversalLang {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.rs')) return 'rust';
  if (
    lower.endsWith('.cpp') ||
    lower.endsWith('.cc') ||
    lower.endsWith('.cxx') ||
    lower.endsWith('.hpp') ||
    lower.endsWith('.hh') ||
    lower.endsWith('.hxx') ||
    lower.endsWith('.ino') ||
    lower.endsWith('.pde')
  ) {
    return 'cpp';
  }
  if (lower.endsWith('.c') || lower.endsWith('.h')) return 'c';
  if (lower.endsWith('.sql')) return 'sql';
  if (lower.endsWith('.go')) return 'go';
  if (lower.endsWith('.sh') || lower.endsWith('.bash') || lower.endsWith('.zsh')) return 'shell';
  if (lower.endsWith('.kt') || lower.endsWith('.kts')) return 'kotlin';
  if (lower.endsWith('.py') || lower.endsWith('.pyw')) return 'python';
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'typescript';
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (lower.endsWith('.css')) return 'css';
  return 'javascript';
}

const RE_IDENT_START = /[\p{L}_$]/u;
const RE_IDENT_PART = /[\p{L}\p{M}\p{N}_$]/u;
const RE_DIGIT = /[0-9]/;

/**
 * Lexer phổ quát giữ nguyên 100% ký tự trắng, comment, chuỗi, lifetime Rust,
 * raw string và header tiền xử lý để đảm bảo chuyển đổi 2 chiều Gốc ↔ Tiếng Việt không mất dữ liệu.
 */
export function tokenizeUniversal(source: string, lang: UniversalLang): UniversalToken[] {
  const tokens: UniversalToken[] = [];
  const profile = PROFILE_MAP[lang];
  let i = 0;
  let line = 1;

  const peek = (offset = 0) => source[i + offset] ?? '';
  const advance = () => {
    const ch = source[i] ?? '';
    i += 1;
    if (ch === '\n') line += 1;
    return ch;
  };
  const push = (type: UniversalToken['type'], value: string, startLine: number) => {
    if (value.length > 0) tokens.push({ type, value, line: startLine });
  };

  while (i < source.length) {
    const ch = peek();
    const startLine = line;

    // Xuống dòng
    if (ch === '\r') {
      push('newline', peek(1) === '\n' ? advance() + advance() : advance(), startLine);
      continue;
    }
    if (ch === '\n') {
      push('newline', advance(), startLine);
      continue;
    }

    // Khoảng trắng ngang
    if (ch === ' ' || ch === '\t' || ch === '\f' || ch === '\v') {
      let buf = '';
      while (i < source.length && (peek() === ' ' || peek() === '\t' || peek() === '\f' || peek() === '\v')) {
        buf += advance();
      }
      push('whitespace', buf, startLine);
      continue;
    }

    // Comment dòng & khối kiểu C (JS, TS, Rust, C, C++)
    if (profile.commentStyle === 'c') {
      if (ch === '/' && peek(1) === '/') {
        let buf = '';
        while (i < source.length && peek() !== '\n') buf += advance();
        push('comment', buf, startLine);
        continue;
      }
      if (ch === '/' && peek(1) === '*') {
        let buf = advance() + advance();
        while (i < source.length) {
          if (peek() === '*' && peek(1) === '/') {
            buf += advance() + advance();
            break;
          }
          buf += advance();
        }
        push('comment', buf, startLine);
        continue;
      }
    }

    // Comment Python / Shell (#)
    if (profile.commentStyle === 'python' && ch === '#') {
      let buf = '';
      while (i < source.length && peek() !== '\n') buf += advance();
      push('comment', buf, startLine);
      continue;
    }

    // Comment SQL (-- và /* ... */)
    if (profile.commentStyle === 'sql') {
      if (ch === '-' && peek(1) === '-') {
        let buf = '';
        while (i < source.length && peek() !== '\n') buf += advance();
        push('comment', buf, startLine);
        continue;
      }
      if (ch === '/' && peek(1) === '*') {
        let buf = advance() + advance();
        while (i < source.length) {
          if (peek() === '*' && peek(1) === '/') {
            buf += advance() + advance();
            break;
          }
          buf += advance();
        }
        push('comment', buf, startLine);
        continue;
      }
    }

    // Chỉ thị tiền xử lý C / C++: chỉ ánh xạ từ khóa ngay sau `#`, bỏ qua tên file header `<stdio.h>`
    if (profile.hasPreprocessor && ch === '#') {
      push('punctuation', advance(), startLine);
      let ws = '';
      while (i < source.length && (peek() === ' ' || peek() === '\t')) ws += advance();
      if (ws) push('whitespace', ws, startLine);

      let directive = '';
      while (i < source.length && RE_IDENT_PART.test(peek())) directive += advance();
      if (directive) {
        push('identifier', directive, startLine);
        const norm = directive.normalize('NFC');
        if (norm === 'include' || norm === 'nhập_thư_viện') {
          let rest = '';
          while (i < source.length && peek() !== '\n' && !(peek() === '/' && (peek(1) === '/' || peek(1) === '*'))) {
            rest += advance();
          }
          push('preprocessor', rest, startLine);
          continue;
        }
      }
      continue;
    }

    // Raw string của Rust: r"...", r#"..."#, br#"..."#
    if (lang === 'rust' && (ch === 'r' || (ch === 'b' && peek(1) === 'r'))) {
      let j = i;
      let prefix = '';
      if (ch === 'b') {
        prefix += source[j++];
      }
      if (source[j] === 'r') {
        let hashes = 0;
        let k = j + 1;
        while (source[k] === '#') {
          hashes += 1;
          k += 1;
        }
        if (source[k] === '"') {
          const closing = '"' + '#'.repeat(hashes);
          let buf = '';
          const totalPrefix = k - i + 1;
          for (let t = 0; t < totalPrefix; t += 1) buf += advance();
          while (i < source.length) {
            if (source.startsWith(closing, i)) {
              for (let t = 0; t < closing.length; t += 1) buf += advance();
              break;
            }
            buf += advance();
          }
          push('string', buf, startLine);
          void prefix;
          continue;
        }
      }
    }

    // Raw string của C++: R"(...)" hoặc R"delim(...)delim"
    if (lang === 'cpp' && ch === 'R' && peek(1) === '"') {
      let delim = '';
      let k = i + 2;
      while (k < source.length && source[k] !== '(' && source[k] !== '\n' && delim.length < 16) {
        delim += source[k++];
      }
      if (source[k] === '(') {
        const closing = `)${delim}"`;
        let buf = '';
        const openLen = k - i + 1;
        for (let t = 0; t < openLen; t += 1) buf += advance();
        while (i < source.length) {
          if (source.startsWith(closing, i)) {
            for (let t = 0; t < closing.length; t += 1) buf += advance();
            break;
          }
          buf += advance();
        }
        push('string', buf, startLine);
        continue;
      }
    }

    // Lifetime trong Rust ('a, 'static) — không được nuốt như chuỗi nháy đơn!
    if (lang === 'rust' && ch === "'") {
      if (peek(1) === '\\') {
        // Ký tự escape kiểu '\n', '\''
        let buf = advance();
        while (i < source.length) {
          if (peek() === '\\' && i + 1 < source.length) {
            buf += advance() + advance();
            continue;
          }
          if (peek() === "'") {
            buf += advance();
            break;
          }
          buf += advance();
        }
        push('char', buf, startLine);
        continue;
      }
      if (RE_IDENT_START.test(peek(1)) && peek(2) !== "'") {
        let buf = advance();
        while (i < source.length && RE_IDENT_PART.test(peek())) buf += advance();
        push('lifetime', buf, startLine);
        continue;
      }
    }

    // Chuỗi ba nháy của Python ("""...""" / '''...''') và chuỗi raw ba nháy kép của Kotlin ("""...""")
    if (
      (lang === 'python' && (ch === '"' || ch === "'") && peek(1) === ch && peek(2) === ch) ||
      (lang === 'kotlin' && ch === '"' && peek(1) === '"' && peek(2) === '"')
    ) {
      const q = ch;
      let buf = advance() + advance() + advance();
      while (i < source.length) {
        if (peek() === '\\' && i + 1 < source.length) {
          buf += advance() + advance();
          continue;
        }
        if (peek() === q && peek(1) === q && peek(2) === q) {
          buf += advance() + advance() + advance();
          break;
        }
        buf += advance();
      }
      push('string', buf, startLine);
      continue;
    }

    // Chuỗi thường (", ', `)
    if (ch === '"' || ch === "'" || (profile.commentStyle === 'c' && ch === '`')) {
      const q = ch;
      let buf = advance();
      while (i < source.length) {
        if (peek() === '\\' && i + 1 < source.length) {
          buf += advance() + advance();
          continue;
        }
        if (peek() === q) {
          buf += advance();
          break;
        }
        buf += advance();
      }
      push(q === "'" ? 'char' : 'string', buf, startLine);
      continue;
    }

    // Số
    if (RE_DIGIT.test(ch)) {
      let buf = '';
      while (i < source.length && /[0-9a-zA-Z_.]/.test(peek())) {
        if (peek() === '.' && !RE_DIGIT.test(peek(1))) break;
        buf += advance();
      }
      push('number', buf, startLine);
      continue;
    }

    // Định danh / từ khóa (Unicode NFC & NFD)
    if (RE_IDENT_START.test(ch)) {
      let buf = '';
      while (i < source.length && RE_IDENT_PART.test(peek())) buf += advance();
      push('identifier', buf, startLine);
      continue;
    }

    // Dấu câu
    if ('(){}[];:,.'.includes(ch)) {
      push('punctuation', advance(), startLine);
      continue;
    }

    // Toán tử
    push('operator', advance(), startLine);
  }

  return tokens;
}

function transformCodeTokens(
  source: string,
  lang: UniversalLang,
  direction: 'to-vi' | 'to-orig',
  extraPackIds: readonly LearningPackId[] = []
): { code: string; replacedCount: number } {
  const tokens = tokenizeUniversal(source, lang);
  const lookup = layBangTraCuu(lang);
  const map = direction === 'to-vi' ? lookup.toVi : lookup.toOrig;
  const activePackIds =
    lang === 'javascript' || lang === 'typescript'
      ? Array.from(new Set([...extraPackIds, ...tachDanhSachPackTuMa(source)]))
      : [];
  const packMap = activePackIds.length > 0 ? layBanDoAnhXaPack(activePackIds, direction) : null;

  let output = '';
  let replacedCount = 0;
  let prevSignificant: string | null = null;

  const timTokenKeTiep = (startIdx: number): string | null => {
    for (let j = startIdx + 1; j < tokens.length; j += 1) {
      const t = tokens[j];
      if (t.type !== 'whitespace' && t.type !== 'newline' && t.type !== 'comment') {
        return t.value;
      }
    }
    return null;
  };

  for (let idx = 0; idx < tokens.length; idx += 1) {
    const token = tokens[idx];
    if (token.type === 'identifier') {
      const key = token.value.normalize('NFC');
      const isPropertyAccess = prevSignificant === '.';
      const nextSignificant = timTokenKeTiep(idx);
      const isObjectKey =
        (lang === 'javascript' || lang === 'typescript' || lang === 'html') &&
        nextSignificant === ':' &&
        (prevSignificant === '{' || prevSignificant === ',' || prevSignificant === ';');

      // Không dịch khóa object literal hoặc tên thuộc tính ngay sau dấu chấm
      // (riêng macro Rust println! hay std::cout có '!' / '::' nên vẫn được dịch chính xác 1-1!)
      // Với SQL khi đọc sang tiếng Việt, hỗ trợ cả từ khóa viết thường lẫn viết hoa (như SELECT / select).
      const direct = !isPropertyAccess && !isObjectKey ? map.get(key) : undefined;
      const fromPack =
        direct === undefined && !isPropertyAccess && !isObjectKey && packMap
          ? packMap.get(key)
          : undefined;
      const mapped =
        direct !== undefined
          ? direct
          : fromPack !== undefined
            ? fromPack
            : !isPropertyAccess && !isObjectKey && lang === 'sql' && direction === 'to-vi'
              ? map.get(key.toUpperCase())
              : undefined;
      if (mapped !== undefined) {
        output += mapped;
        replacedCount += 1;
      } else {
        output += token.value;
      }
      prevSignificant = token.value;
    } else {
      output += token.value;
      if (token.type !== 'whitespace' && token.type !== 'newline' && token.type !== 'comment') {
        prevSignificant = token.value;
      }
    }
  }

  return { code: output, replacedCount };
}

function transformHtmlUniversal(
  source: string,
  direction: 'to-vi' | 'to-orig'
): { code: string; replacedCount: number } {
  const webPass = chuyenHtmlCss(source, direction);
  const working = webPass.code;
  const htmlPacks = tachDanhSachPackTuMa(source);
  let replacedCount = webPass.replacedCount;
  const scriptRegex = /(<(?:script|mã_lệnh)\b[^>]*>)([\s\S]*?)(<\/(?:script|mã_lệnh)>)/gi;
  let result = '';
  let lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = scriptRegex.exec(working)) !== null) {
    result += working.slice(lastIndex, match.index);
    const openTag = match[1];
    const body = match[2];
    const closeTag = match[3];
    if (/\b(?:src|nguồn)\s*=/i.test(openTag) && body.trim().length === 0) {
      result += openTag + body + closeTag;
    } else {
      const converted = transformCodeTokens(body, 'javascript', direction, htmlPacks);
      replacedCount += converted.replacedCount;
      result += openTag + converted.code + closeTag;
    }
    lastIndex = match.index + match[0].length;
  }

  result += working.slice(lastIndex);
  return { code: result, replacedCount };
}

export const GIOI_HAN_BYTE_TU_DICH = 120_000;
export const GIOI_HAN_DONG_TU_DICH = 3_000;
export const GIOI_HAN_DONG_DAI_TU_DICH = 5_000;

/**
 * Kiểm tra nhanh (O(N), dừng ngay khi chạm ngưỡng) xem nội dung có quá lớn hoặc bị nén
 * thành dòng cực dài hay không, để tự động giữ mã gốc và tránh treo luồng giao diện.
 */
export function nenBoQuaDichTuDong(
  source: string
): { skip: boolean; reason?: 'too_large' | 'too_many_lines' | 'minified_line' } {
  if (!source) return { skip: false };
  if (source.length > GIOI_HAN_BYTE_TU_DICH) {
    return { skip: true, reason: 'too_large' };
  }

  let lines = 1;
  let lineLen = 0;
  for (let i = 0; i < source.length; i += 1) {
    const code = source.charCodeAt(i);
    if (code === 10) {
      lines += 1;
      if (lines > GIOI_HAN_DONG_TU_DICH) {
        return { skip: true, reason: 'too_many_lines' };
      }
      lineLen = 0;
    } else if (code !== 13) {
      lineLen += 1;
      if (lineLen > GIOI_HAN_DONG_DAI_TU_DICH) {
        return { skip: true, reason: 'minified_line' };
      }
    }
  }
  return { skip: false };
}

/**
 * Chuyển mã nguồn gốc bất kỳ (JS, TS, HTML, Python, Rust, C, C++) sang góc nhìn Tiếng Việt có dấu.
 * Đảm bảo bảo toàn số dòng 1-1 và không đụng vào chuỗi, comment, lifetime hay header.
 */
export function chuyenSangTiengViet(
  source: string,
  lang: UniversalLang
): UniversalTransformResult {
  let converted: { code: string; replacedCount: number };
  if (lang === 'html') {
    converted = transformHtmlUniversal(source, 'to-vi');
  } else if (lang === 'css') {
    let count = 0;
    const code = chuyenKhoiCss(source, 'to-vi', () => {
      count += 1;
    });
    converted = { code, replacedCount: count };
  } else {
    converted = transformCodeTokens(source, lang, 'to-vi');
  }
  return {
    code: converted.code,
    lang,
    direction: 'to-vi',
    replacedCount: converted.replacedCount,
    lineCount: source.split('\n').length,
  };
}

/**
 * Chuyển ngược mã Tiếng Việt có dấu về đúng mã gốc ban đầu (song ánh 1-1).
 * Dùng khi bấm Chạy hoặc khi người dùng sửa trực tiếp ở chế độ Tiếng Việt.
 */
export function chuyenVeMaGoc(
  viSource: string,
  lang: UniversalLang
): UniversalTransformResult {
  let converted: { code: string; replacedCount: number };
  if (lang === 'html') {
    converted = transformHtmlUniversal(viSource, 'to-orig');
  } else if (lang === 'css') {
    let count = 0;
    const code = chuyenKhoiCss(viSource, 'to-orig', () => {
      count += 1;
    });
    converted = { code, replacedCount: count };
  } else {
    converted = transformCodeTokens(viSource, lang, 'to-orig');
  }
  return {
    code: converted.code,
    lang,
    direction: 'to-orig',
    replacedCount: converted.replacedCount,
    lineCount: viSource.split('\n').length,
  };
}
