import rawDictionary from './dictionaries/vi.json';
import typescriptProfileRaw from './universal/profiles/typescript.json';
import { chuanHoaTenTiengViet, coDauTiengViet } from './chuanHoaTen';
import { tokenize } from './lexer';
import {
  emitCFromAst,
  emitCppFromAst,
  emitJavaScriptFromAst,
  emitPythonFromAst,
  emitRustFromAst,
} from './daDich/emitters';
import { parseVietnameseCore, phatHienKieuKhoiLenh } from './daDich/parser';
import { chuyenHtmlCss } from './htmlCssTranspiler';
import { layBanDoAnhXaPack, tachDanhSachPackTuMa } from '../packs/packRegistry';
import type { LearningPackId } from '../packs/schema';
import type { IdentifierMode, KeywordMapping, TargetLang, VietnameseDictionary } from '../types';
import type { LineMapEntry, TranspileResult } from './types';

const dictionary = rawDictionary as VietnameseDictionary;

// Chuẩn hóa khóa từ điển về NFC để khớp cả khi người dùng gõ bàn phím NFD (tổ hợp)
function buildLookupMap(lang: 'javascript' | 'python'): Map<string, string> {
  const map = new Map<string, string>();
  const entries = dictionary[lang].keywords;
  for (const [viWord, meta] of Object.entries(entries)) {
    map.set(viWord.normalize('NFC'), meta.target);
  }
  return map;
}

const JS_MAP = buildLookupMap('javascript');
const PY_MAP = buildLookupMap('python');
// TypeScript kế thừa toàn bộ ánh xạ từ JS (kể cả console.log, bí danh tương thích ngược)
// rồi bổ sung thêm các từ khóa đặc trưng từ profiles/typescript.json
const TS_MAP = new Map<string, string>(JS_MAP);
for (const entry of (typescriptProfileRaw as { keywords: Array<{ orig: string; vi: string }> }).keywords) {
  const key = entry.vi.normalize('NFC');
  if (!TS_MAP.has(key)) {
    TS_MAP.set(key, entry.orig);
  }
}

export function layDanhSachTuDien(lang: 'javascript' | 'python'): KeywordMapping[] {
  const entries = dictionary[lang].keywords;
  return Object.entries(entries).map(([vi, meta]) => ({
    vi,
    target: meta.target,
    group: meta.group,
    note: meta.note,
  }));
}

export function layThongTinTuDien() {
  return dictionary.meta;
}

function buildLineMap(source: string): LineMapEntry[] {
  const totalLines = source.split('\n').length;
  const lineMap: LineMapEntry[] = [];
  for (let i = 1; i <= totalLines; i += 1) {
    lineMap.push({ targetLine: i, sourceLine: i });
  }
  return lineMap;
}

interface CoreTranspileStats {
  code: string;
  replacedKeywords: number;
  normalizedIdentifiers: number;
}

function transpileTokens(
  source: string,
  mode: 'javascript' | 'typescript' | 'python',
  identifierMode: IdentifierMode,
  extraPackIds: readonly LearningPackId[] = []
): CoreTranspileStats {
  const isJsLike = mode === 'javascript' || mode === 'typescript';
  const tokens = tokenize(source, mode === 'python' ? 'python' : 'javascript');
  const lookup = mode === 'javascript' ? JS_MAP : mode === 'typescript' ? TS_MAP : PY_MAP;
  const activePackIds = isJsLike
    ? Array.from(new Set([...extraPackIds, ...tachDanhSachPackTuMa(source)]))
    : [];
  const packMap = activePackIds.length > 0 ? layBanDoAnhXaPack(activePackIds, 'to-orig') : null;

  let replacedKeywords = 0;
  let normalizedIdentifiers = 0;
  let prevSignificant: string | null = null;
  let output = '';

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
      const normalizedKey = token.value.normalize('NFC');
      const isPropertyAccess = prevSignificant === '.';
      const nextSignificant = isJsLike ? timTokenKeTiep(idx) : null;
      const isObjectKey =
        isJsLike &&
        nextSignificant === ':' &&
        (prevSignificant === '{' || prevSignificant === ',');

      // Không thay thế từ khóa sau dấu chấm hoặc ở vị trí tên khóa trong object literal
      const coreMapped = !isPropertyAccess && !isObjectKey ? lookup.get(normalizedKey) : undefined;
      const mapped =
        coreMapped !== undefined
          ? coreMapped
          : !isPropertyAccess && !isObjectKey && packMap
            ? packMap.get(normalizedKey)
            : undefined;

      if (mapped !== undefined) {
        output += mapped;
        replacedKeywords += 1;
      } else if (identifierMode === 'khong_dau' && coDauTiengViet(normalizedKey)) {
        output += chuanHoaTenTiengViet(normalizedKey);
        normalizedIdentifiers += 1;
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

  return {
    code: output,
    replacedKeywords,
    normalizedIdentifiers,
  };
}

/**
 * Chuyển mã HTML có chứa thẻ <script> viết bằng tiếng Việt.
 * Giữ nguyên toàn bộ HTML, CSS, comment HTML và bảo toàn số dòng 1-1 tuyệt đối.
 */
function transpileHtmlWithScripts(
  source: string,
  identifierMode: IdentifierMode
): CoreTranspileStats {
  const webPass = chuyenHtmlCss(source, 'to-orig');
  const htmlWithStandardTags = webPass.code;
  const htmlPacks = tachDanhSachPackTuMa(source);
  let replacedKeywords = webPass.replacedCount;
  let normalizedIdentifiers = 0;

  // Quét từng thẻ <script ...>...</script> không dùng regex quá tham lam
  const scriptRegex = /(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi;
  let result = '';
  let lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = scriptRegex.exec(htmlWithStandardTags)) !== null) {
    const beforeHtml = htmlWithStandardTags.slice(lastIndex, match.index);
    result += transpileInlineEventHandlers(beforeHtml, identifierMode, htmlPacks, (stats) => {
      replacedKeywords += stats.replacedKeywords;
      normalizedIdentifiers += stats.normalizedIdentifiers;
    });

    const openTag = match[1];
    const scriptBody = match[2];
    const closeTag = match[3];

    // Bỏ qua thẻ script nạp file ngoài (<script src="...">)
    if (/\bsrc\s*=/i.test(openTag) && scriptBody.trim().length === 0) {
      result += openTag + scriptBody + closeTag;
    } else {
      const converted = transpileTokens(scriptBody, 'javascript', identifierMode, htmlPacks);
      replacedKeywords += converted.replacedKeywords;
      normalizedIdentifiers += converted.normalizedIdentifiers;
      result += openTag + converted.code + closeTag;
    }

    lastIndex = match.index + match[0].length;
  }

  const tailHtml = htmlWithStandardTags.slice(lastIndex);
  result += transpileInlineEventHandlers(tailHtml, identifierMode, htmlPacks, (stats) => {
    replacedKeywords += stats.replacedKeywords;
    normalizedIdentifiers += stats.normalizedIdentifiers;
  });

  return {
    code: result,
    replacedKeywords,
    normalizedIdentifiers,
  };
}

/**
 * Chuyển mã JS bên trong các thuộc tính sự kiện inline như onclick="tăng_đếm()"
 * mà không ảnh hưởng tới văn bản HTML bình thường hoặc comment.
 */
function transpileInlineEventHandlers(
  htmlChunk: string,
  identifierMode: IdentifierMode,
  extraPackIds: readonly LearningPackId[],
  onStats: (stats: { replacedKeywords: number; normalizedIdentifiers: number }) => void
): string {
  return htmlChunk.replace(
    /(\bon[a-z]+\s*=\s*)(["'])([\s\S]*?)\2/gi,
    (_full, prefix: string, quote: string, jsExpr: string) => {
      const converted = transpileTokens(jsExpr, 'javascript', identifierMode, extraPackIds);
      onStats({
        replacedKeywords: converted.replacedKeywords,
        normalizedIdentifiers: converted.normalizedIdentifiers,
      });
      return `${prefix}${quote}${converted.code}${quote}`;
    }
  );
}

function laTaiLieuHtml(source: string): boolean {
  const head = source.trimStart().slice(0, 140).toLowerCase();
  return (
    head.startsWith('<!doctype html') ||
    head.startsWith('<html') ||
    head.startsWith('<!tài_liệu') ||
    head.startsWith('<trang_web')
  );
}

/**
 * Hàm chuyển mã chính: tiếng Việt có dấu -> HTML/JS, JavaScript, Python, Rust, C, hoặc C++.
 * - Khi cùng kiểu cú pháp (vd: JS -> JS, Python -> Python, HTML -> HTML): bảo toàn số dòng 1-1.
 * - Khi chuyển chéo (vd: JS kiểu ngoặc nhọn -> Python, Rust, C, C++ hoặc Python -> JS):
 *   dùng cây cú pháp AST đa đích để sinh mã tương thích, kèm cảnh báo trung thực nếu có cú pháp ngoài tập phổ quát.
 */
export function transpileVietnamese(
  source: string,
  targetLang: TargetLang,
  identifierMode: IdentifierMode = 'khong_dau'
): TranspileResult {
  const warnings: string[] = [];

  if (targetLang === 'html') {
    const stats = transpileHtmlWithScripts(source, identifierMode);
    return {
      code: stats.code,
      targetLang,
      identifierMode,
      lineMap: buildLineMap(source),
      replacedKeywords: stats.replacedKeywords,
      normalizedIdentifiers: stats.normalizedIdentifiers,
      warnings,
    };
  }

  // Nếu tệp HTML mà người dùng đổi sang ngôn ngữ backend/hệ thống -> cảnh báo rõ ràng
  if (laTaiLieuHtml(source)) {
    const msg = `Tệp HTML/CSS/DOM không thể chuyển trực tiếp sang ${targetLang.toUpperCase()}. Hãy chọn HTML/JS hoặc viết logic thuần bằng tiếng Việt.`;
    const prefix = targetLang === 'python' ? '#' : '//';
    return {
      code: `${prefix} ${msg}\n`,
      targetLang,
      identifierMode,
      lineMap: [],
      replacedKeywords: 0,
      normalizedIdentifiers: 0,
      warnings: [msg],
    };
  }

  if (targetLang === 'rust' || targetLang === 'c' || targetLang === 'cpp') {
    const parsed = parseVietnameseCore(source);
    const emitted =
      targetLang === 'rust'
        ? emitRustFromAst(parsed.body, identifierMode, parsed.warnings)
        : targetLang === 'cpp'
          ? emitCppFromAst(parsed.body, identifierMode, parsed.warnings)
          : emitCFromAst(parsed.body, identifierMode, parsed.warnings);
    return {
      code: emitted.code,
      targetLang,
      identifierMode,
      lineMap: [],
      replacedKeywords: emitted.replacedCount,
      normalizedIdentifiers: emitted.normalizedCount,
      warnings: emitted.warnings,
    };
  }

  const style = phatHienKieuKhoiLenh(source);

  // Chuyển chéo JS (ngoặc nhọn) -> Python 3 chạy được trong Pyodide!
  if (targetLang === 'python' && style === 'brace') {
    const parsed = parseVietnameseCore(source);
    const emitted = emitPythonFromAst(parsed.body, identifierMode, parsed.warnings);
    return {
      code: emitted.code,
      targetLang,
      identifierMode,
      lineMap: [],
      replacedKeywords: emitted.replacedCount,
      normalizedIdentifiers: emitted.normalizedCount,
      warnings: emitted.warnings,
    };
  }

  // Chuyển chéo Python (thụt lề) -> JavaScript / TypeScript chạy được trong iframe sandbox!
  if ((targetLang === 'javascript' || targetLang === 'typescript') && style === 'indent') {
    const parsed = parseVietnameseCore(source);
    const emitted = emitJavaScriptFromAst(parsed.body, identifierMode, parsed.warnings);
    return {
      code: emitted.code,
      targetLang,
      identifierMode,
      lineMap: [],
      replacedKeywords: emitted.replacedCount,
      normalizedIdentifiers: emitted.normalizedCount,
      warnings: emitted.warnings,
    };
  }

  const stats = transpileTokens(source, targetLang, identifierMode);
  return {
    code: stats.code,
    targetLang,
    identifierMode,
    lineMap: buildLineMap(source),
    replacedKeywords: stats.replacedKeywords,
    normalizedIdentifiers: stats.normalizedIdentifiers,
    warnings,
  };
}

/**
 * Suy luận ngôn ngữ đích mặc định dựa theo tên file.
 */
export function suyLuanNgonNguTuTenFile(fileName: string): TargetLang {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.py.vn') || lower.endsWith('.py')) return 'python';
  if (lower.endsWith('.html.vn') || lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (lower.endsWith('.ts.vn') || lower.endsWith('.tsx.vn') || lower.endsWith('.ts') || lower.endsWith('.tsx')) {
    return 'typescript';
  }
  if (lower.endsWith('.rs.vn') || lower.endsWith('.rs')) return 'rust';
  if (lower.endsWith('.cpp.vn') || lower.endsWith('.cpp') || lower.endsWith('.cc') || lower.endsWith('.cxx')) return 'cpp';
  if (lower.endsWith('.c.vn') || lower.endsWith('.c')) return 'c';
  return 'javascript';
}
