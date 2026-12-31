import { WEB_VI_DICT } from '../transpiler/htmlCssTranspiler';
import { layDanhSachTuDien } from '../transpiler/transpiler';
import { DANH_SACH_PROFILE } from '../transpiler/universal/universalEngine';
import { traCuuTuKhoaPack } from '../packs/packRegistry';
import type { LearningPackId } from '../packs/schema';
import pythonTooltipsRaw from './pythonTooltips.json';

interface PythonTooltipEntry {
  orig: string;
  vi: string;
  group: string;
  note: string;
  exampleOrig: string;
  exampleVi: string;
}

const PYTHON_TOOLTIPS = pythonTooltipsRaw as PythonTooltipEntry[];

function xayDungChiMucPythonMoRong(): {
  origMap: Map<string, TuDienHoverInfo>;
  viMap: Map<string, TuDienHoverInfo>;
} {
  const origMap = new Map<string, TuDienHoverInfo>();
  const viMap = new Map<string, TuDienHoverInfo>();

  for (const item of PYTHON_TOOLTIPS) {
    const infoOrig: TuDienHoverInfo = {
      vi: item.vi,
      orig: item.orig,
      category: `Python · ${item.group}`,
      note: item.note,
      example: item.exampleOrig,
    };
    const infoVi: TuDienHoverInfo = {
      vi: item.vi,
      orig: item.orig,
      category: `Python · ${item.group}`,
      note: item.note,
      example: item.exampleVi,
    };

    if (!origMap.has(item.orig)) {
      origMap.set(item.orig, infoOrig);
    }
    // Cho phép tra cả phần tên ngắn sau dấu chấm (vd: sqrt của math.sqrt) nếu chưa bị chiếm
    const dotIdx = item.orig.lastIndexOf('.');
    if (dotIdx !== -1) {
      const shortName = item.orig.slice(dotIdx + 1);
      if (shortName && !origMap.has(shortName)) {
        origMap.set(shortName, infoOrig);
      }
      if (shortName && !viMap.has(shortName)) {
        viMap.set(shortName, infoVi);
      }
    }

    if (!viMap.has(item.orig)) {
      viMap.set(item.orig, infoVi);
    }
    if (!viMap.has(item.vi)) {
      viMap.set(item.vi, infoVi);
    }
  }

  return { origMap, viMap };
}

const PYTHON_TOOLTIP_INDEX = xayDungChiMucPythonMoRong();

export interface TuDienHoverInfo {
  vi: string;
  orig: string;
  category: string;
  note: string;
  example: string;
  isTag?: boolean;
}

export interface ViTriToken {
  word: string;
  startColumn: number; // 1-based
  endColumn: number;   // 1-based, exclusive
  isInsideTag: boolean;
  isAfterColon: boolean;
}

const JS_LIST = layDanhSachTuDien('javascript');
const PY_LIST = layDanhSachTuDien('python');

function taoViDuTuNhom(vi: string, orig: string, group: string, isPython: boolean): string {
  switch (vi) {
    case 'biến':
    case 'khai_báo':
      return `${vi} điểm = 10;`;
    case 'hằng':
      return `${vi} PI = 3.14;`;
    case 'hàm':
      return isPython ? `${vi} tính_tổng(a, b):\n    trả_về a + b` : `${vi} tính_tổng(a, b) {\n  trả_về a + b;\n}`;
    case 'nếu':
      return isPython ? `${vi} x > 0:\n    in_ra("Dương")` : `${vi} (x > 0) {\n  in_ra("Dương");\n}`;
    case 'ngược_nếu':
      return `${vi} x == 0:\n    in_ra("Không")`;
    case 'ngược_lại':
      return isPython ? `${vi}:\n    in_ra("Âm")` : `${vi} {\n  in_ra("Âm");\n}`;
    case 'cho':
      return isPython ? `${vi} i trong khoảng(5):\n    in_ra(i)` : `${vi} (biến i = 0; i < 5; i++) {\n  in_ra(i);\n}`;
    case 'khi':
      return isPython ? `${vi} đếm < 3:\n    đếm += 1` : `${vi} (đếm < 3) {\n  đếm++;\n}`;
    case 'trả_về':
      return `${vi} kết_quả${isPython ? '' : ';'}`;
    case 'in_ra':
      return `${vi}("Xin chào!")${isPython ? '' : ';'}`;
    case 'cảnh_báo':
    case 'báo_lỗi':
      return `${vi}("Thông báo");`;
    case 'chọn_phần_tử':
      return `hằng nút = ${vi}("#nut-bam");`;
    case 'tài_liệu':
      return `${vi}.querySelector(".hop");`;
    case 'lớp':
      return isPython ? `${vi} HọcSinh:\n    bỏ_qua` : `${vi} HọcSinh {\n  khởi_tạo(tên) { chính_nó.tên = tên; }\n}`;
    default:
      break;
  }

  if (group === 'Giá trị') return `biến kq = ${vi}${isPython ? '' : ';'}`;
  if (group === 'DOM') return `${vi} /* → ${orig} */`;
  if (group === 'Vào/Ra') return `${vi}("nội dung")${isPython ? '' : ';'}`;
  if (group === 'Xử lý lỗi') return `${vi} { ... }`;
  return `${vi}  /* → ${orig} */`;
}

function taoViDuWeb(vi: string, category: 'tag' | 'attr' | 'prop' | 'value' | 'pseudo'): string {
  if (category === 'tag') {
    if (vi === 'xuống_dòng' || vi === 'đường_kẻ' || vi === 'siêu_dữ_liệu' || vi === 'liên_kết_ngoài') {
      return `<${vi} />`;
    }
    if (vi === 'hình_ảnh') return `<${vi} nguồn="anh.svg" mô_tả="Minh họa" />`;
    if (vi === 'ô_nhập') return `<${vi} kiểu="text" gợi_ý="Nhập tại đây" />`;
    if (vi === 'nút') return `<${vi} khi_bấm="chạy()">Bấm tôi</${vi}>`;
    return `<${vi}>...</${vi}>`;
  }
  if (category === 'attr') {
    if (vi === 'khi_bấm' || vi === 'khi_đổi' || vi === 'khi_nhập') return `<nút ${vi}="xử_lý()">OK</nút>`;
    if (vi === 'lớp') return `<khối ${vi}="hop">...</khối>`;
    if (vi === 'mã') return `<khối ${vi}="tieu-de">...</khối>`;
    if (vi === 'khóa') return `<nút ${vi}>Đang khóa</nút>`;
    return `<khối ${vi}="giá_trị">...</khối>`;
  }
  if (category === 'prop') {
    if (vi === 'hiển_thị') return `${vi}: linh_hoạt;`;
    if (vi === 'màu_chữ' || vi === 'màu_nền' || vi === 'nền' || vi === 'màu_viền') return `${vi}: #38bdf8;`;
    if (vi === 'bo_góc' || vi === 'cỡ_chữ' || vi === 'khoảng_cách') return `${vi}: 12px;`;
    return `${vi}: ...;`;
  }
  if (category === 'value') {
    return `thuộc_tính: ${vi};`;
  }
  return `.nut:${vi} { nền: #0ea5e9; }`;
}

// Xây dựng chỉ mục tra cứu tự động 1 lần duy nhất từ toàn bộ từ điển sẵn có
function xayDungChiMuc(isPython: boolean): {
  tagMap: Map<string, TuDienHoverInfo>;
  pseudoMap: Map<string, TuDienHoverInfo>;
  wordMap: Map<string, TuDienHoverInfo>;
} {
  const tagMap = new Map<string, TuDienHoverInfo>();
  const pseudoMap = new Map<string, TuDienHoverInfo>();
  const wordMap = new Map<string, TuDienHoverInfo>();

  const primaryList = isPython ? PY_LIST : JS_LIST;
  const secondaryList = isPython ? JS_LIST : PY_LIST;

  // 1) Ngôn ngữ chính (.vn JS hoặc Python)
  for (const item of primaryList) {
    wordMap.set(item.vi, {
      vi: item.vi,
      orig: item.target,
      category: `${isPython ? 'Python' : 'JavaScript'} · ${item.group}`,
      note: item.note,
      example: taoViDuTuNhom(item.vi, item.target, item.group, isPython),
    });
  }

  // 2) Bổ sung từ khóa phụ (ví dụ hover từ khóa JS trong file lai)
  for (const item of secondaryList) {
    if (!wordMap.has(item.vi)) {
      wordMap.set(item.vi, {
        vi: item.vi,
        orig: item.target,
        category: `${isPython ? 'JavaScript' : 'Python'} · ${item.group}`,
        note: item.note,
        example: taoViDuTuNhom(item.vi, item.target, item.group, !isPython),
      });
    }
  }

  // 3) Thẻ, thuộc tính HTML & thuộc tính, giá trị, pseudo CSS từ web_vi.json
  for (const item of WEB_VI_DICT.htmlTags) {
    tagMap.set(item.vi, {
      vi: `<${item.vi}>`,
      orig: `<${item.orig}>`,
      category: 'Thẻ HTML',
      note: item.note,
      example: taoViDuWeb(item.vi, 'tag'),
      isTag: true,
    });
    if (!wordMap.has(item.vi)) {
      wordMap.set(item.vi, tagMap.get(item.vi)!);
    }
  }

  for (const item of WEB_VI_DICT.htmlAttrs) {
    if (!wordMap.has(item.vi)) {
      wordMap.set(item.vi, {
        vi: item.vi,
        orig: item.orig,
        category: 'Thuộc tính HTML',
        note: item.note,
        example: taoViDuWeb(item.vi, 'attr'),
      });
    }
  }

  for (const item of WEB_VI_DICT.cssProps) {
    if (!wordMap.has(item.vi)) {
      wordMap.set(item.vi, {
        vi: item.vi,
        orig: item.orig,
        category: 'Thuộc tính CSS',
        note: item.note,
        example: taoViDuWeb(item.vi, 'prop'),
      });
    }
  }

  for (const item of WEB_VI_DICT.cssValues) {
    if (!wordMap.has(item.vi)) {
      wordMap.set(item.vi, {
        vi: item.vi,
        orig: item.orig,
        category: 'Giá trị CSS',
        note: item.note,
        example: taoViDuWeb(item.vi, 'value'),
      });
    }
  }

  for (const item of WEB_VI_DICT.cssPseudos) {
    const info: TuDienHoverInfo = {
      vi: `:${item.vi}`,
      orig: `:${item.orig}`,
      category: 'Trạng thái CSS',
      note: item.note,
      example: taoViDuWeb(item.vi, 'pseudo'),
    };
    pseudoMap.set(item.vi, info);
    if (!wordMap.has(item.vi)) {
      wordMap.set(item.vi, info);
    }
  }

  // 4) Bổ sung từ khóa đa ngôn ngữ (Rust / C / C++ / TS) chưa có trong map, dùng đúng note gốc
  for (const profile of DANH_SACH_PROFILE) {
    for (const kw of profile.keywords) {
      if (!wordMap.has(kw.vi)) {
        wordMap.set(kw.vi, {
          vi: kw.vi,
          orig: kw.orig,
          category: `${profile.shortLabel} · ${kw.group}`,
          note: kw.note || `Từ khóa tương ứng với \`${kw.orig}\` trong ${profile.label}`,
          example: `${kw.vi}  /* → ${kw.orig} */`,
        });
      }
    }
  }

  return { tagMap, pseudoMap, wordMap };
}

const INDEX_JS = xayDungChiMuc(false);
const INDEX_PY = xayDungChiMuc(true);

const TOKEN_CHAR_RE = /[\p{L}\p{N}_-]/u;

/**
 * Tách từ khóa tiếng Việt tại vị trí cột (1-based) trên một dòng văn bản,
 * nhận diện chính xác cả thẻ `<đầu_trang>` lẫn `:di_chuột`.
 */
export function tachTuKhoaTaiViTri(lineText: string, column: number): ViTriToken | null {
  if (!lineText || column < 1) return null;
  let idx = Math.min(column - 1, lineText.length - 1);
  if (idx < 0) return null;

  // Nếu con trỏ nằm ngay sát sau ký tự từ khóa (vd ngay trước '>'), lùi lại 1 ký tự
  if (!TOKEN_CHAR_RE.test(lineText[idx]) && idx > 0 && TOKEN_CHAR_RE.test(lineText[idx - 1])) {
    idx -= 1;
  }
  if (!TOKEN_CHAR_RE.test(lineText[idx])) return null;

  let start = idx;
  while (start > 0 && TOKEN_CHAR_RE.test(lineText[start - 1])) {
    start -= 1;
  }
  let end = idx + 1;
  while (end < lineText.length && TOKEN_CHAR_RE.test(lineText[end])) {
    end += 1;
  }

  const word = lineText.slice(start, end);
  const prevChar = start > 0 ? lineText[start - 1] : '';
  const prevPrevChar = start > 1 ? lineText[start - 2] : '';
  const isInsideTag = prevChar === '<' || (prevChar === '/' && prevPrevChar === '<');
  const isAfterColon = prevChar === ':';

  return {
    word,
    startColumn: start + 1,
    endColumn: end + 1,
    isInsideTag,
    isAfterColon,
  };
}

/**
 * Tra cứu thông tin tooltip tiếng Việt từ từ điển ánh xạ sẵn có.
 */
export function traCuuTooltipTuDien(
  token: Pick<ViTriToken, 'word' | 'isInsideTag' | 'isAfterColon'> & { dottedWord?: string },
  isPython = false
): TuDienHoverInfo | null {
  const index = isPython ? INDEX_PY : INDEX_JS;
  const word = token.word;
  if (!word) return null;

  if (isPython && token.dottedWord && PYTHON_TOOLTIP_INDEX.viMap.has(token.dottedWord)) {
    return PYTHON_TOOLTIP_INDEX.viMap.get(token.dottedWord)!;
  }
  if (token.isInsideTag) {
    return index.tagMap.get(word) ?? null;
  }
  if (token.isAfterColon) {
    const pseudo = index.pseudoMap.get(word);
    if (pseudo) return pseudo;
  }
  const coreHit = index.wordMap.get(word);
  if (coreHit) return coreHit;
  if (isPython) {
    return PYTHON_TOOLTIP_INDEX.viMap.get(word) ?? null;
  }
  return null;
}

/**
 * Chuyển thông tin tra cứu thành nội dung Markdown gọn đẹp cho Monaco Hover Tooltip.
 */
export function dinhDangTooltipMarkdown(info: TuDienHoverInfo): string {
  return [
    `**\`${info.vi}\`** → \`${info.orig}\`  *(${info.category})*`,
    '',
    info.note,
    '',
    `Ví dụ:`,
    '```',
    info.example,
    '```',
  ].join('\n');
}

export const DANH_SACH_NGON_NGU_MA_GOC = [
  'javascript',
  'typescript',
  'html',
  'css',
  'python',
  'rust',
  'c',
  'cpp',
  'sql',
  'go',
  'shell',
  'kotlin',
] as const;

const PROFILE_TO_MONACO: Record<string, string> = {
  web: 'javascript',
  python: 'python',
  rust: 'rust',
  c: 'c',
  cpp: 'cpp',
  sql: 'sql',
  go: 'go',
  shell: 'shell',
  kotlin: 'kotlin',
};

function taoViDuMaGoc(orig: string, vi: string, group: string, monacoLang: string): string {
  const isPython = monacoLang === 'python';
  switch (orig) {
    case 'let':
    case 'var':
      return `${orig} count = 10;  // ${vi}`;
    case 'const':
      return `${orig} PI = 3.14;  // ${vi}`;
    case 'function':
      return `function tinh_tong(a, b) {\n  return a + b;\n}`;
    case 'def':
      return `def tinh_tong(a, b):\n    return a + b`;
    case 'if':
      return isPython ? `if x > 0:\n    print("Dương")` : `if (x > 0) {\n  // nhánh đúng\n}`;
    case 'elif':
      return `elif x == 0:\n    print("Không")`;
    case 'else':
      return isPython ? `else:\n    print("Âm")` : `else {\n  // nhánh còn lại\n}`;
    case 'for':
      return isPython ? `for i in range(5):\n    print(i)` : `for (let i = 0; i < 5; i++) {\n  // lặp\n}`;
    case 'while':
      return isPython ? `while count < 3:\n    count += 1` : `while (count < 3) {\n  count++;\n}`;
    case 'return':
      return isPython ? `return result` : `return result;`;
    case 'console.log':
    case 'console.warn':
    case 'console.error':
      return `${orig}("Xin chào!");`;
    case 'print':
      return `print("Xin chào!")`;
    case 'document.querySelector':
      return `const btn = document.querySelector("#nut-bam");`;
    case 'document':
      return `document.querySelector(".hop");`;
    case 'class':
      return isPython ? `class HocSinh:\n    pass` : `class HocSinh {\n  constructor(ten) { this.ten = ten; }\n}`;
    case 'match':
      return isPython ? `match value:\n    case 1: pass` : `match value { _ => {} }`;
    case 'fn':
      return `fn main() {\n    // ${vi}\n}`;
    case 'defer':
      return `defer file.Close()`;
    case 'expect':
      return `expect fun tenNenTang(): String`;
    case 'suspend':
      return `suspend fun taiDuLieu() { /* ${vi} */ }`;
    default:
      break;
  }

  if (monacoLang === 'sql') return `${orig} ...  -- ${vi}`;
  if (monacoLang === 'shell') return `${orig} ...  # ${vi}`;
  if (isPython) return `${orig}  # ${vi}`;
  if (group === 'Giá trị') return `const kq = ${orig};  // ${vi}`;
  if (group === 'Vào/Ra') return `${orig}("nội dung");`;
  if (group === 'Xử lý lỗi') return `${orig} { ... }`;
  return `${orig}  // ${vi}`;
}

function taoViDuWebMaGoc(orig: string, vi: string, category: 'tag' | 'attr' | 'prop' | 'value' | 'pseudo'): string {
  if (category === 'tag') {
    if (orig === 'br' || orig === 'hr' || orig === 'meta' || orig === 'link') {
      return `<${orig} />`;
    }
    if (orig === 'img') return `<img src="anh.svg" alt="Minh họa" />`;
    if (orig === 'input') return `<input type="text" placeholder="Nhập tại đây" />`;
    if (orig === 'button') return `<button onclick="chay()">Bấm tôi</button>`;
    return `<${orig}>...</${orig}>`;
  }
  if (category === 'attr') {
    if (orig === 'onclick' || orig === 'onchange' || orig === 'oninput') return `<button ${orig}="xuLy()">OK</button>`;
    if (orig === 'class') return `<div class="hop">...</div>`;
    if (orig === 'id') return `<div id="tieu-de">...</div>`;
    if (orig === 'disabled') return `<button disabled>Đang khóa</button>`;
    return `<div ${orig}="...">...</div>`;
  }
  if (category === 'prop') {
    if (orig === 'display') return `display: flex;`;
    if (orig === 'color' || orig === 'background-color' || orig === 'background' || orig === 'border-color') {
      return `${orig}: #38bdf8;`;
    }
    if (orig === 'border-radius' || orig === 'font-size' || orig === 'gap') return `${orig}: 12px;`;
    return `${orig}: ...;`;
  }
  if (category === 'value') {
    return `/* ${vi} */\nthuoc-tinh: ${orig};`;
  }
  return `.btn:${orig} { background: #0ea5e9; }`;
}

interface ChiMucMaGoc {
  htmlTagMap: Map<string, TuDienHoverInfo>;
  htmlAttrMap: Map<string, TuDienHoverInfo>;
  cssPropMap: Map<string, TuDienHoverInfo>;
  cssValueMap: Map<string, TuDienHoverInfo>;
  cssPseudoMap: Map<string, TuDienHoverInfo>;
  langMaps: Map<string, Map<string, TuDienHoverInfo>>;
}

function xayDungChiMucMaGoc(): ChiMucMaGoc {
  const htmlTagMap = new Map<string, TuDienHoverInfo>();
  const htmlAttrMap = new Map<string, TuDienHoverInfo>();
  const cssPropMap = new Map<string, TuDienHoverInfo>();
  const cssValueMap = new Map<string, TuDienHoverInfo>();
  const cssPseudoMap = new Map<string, TuDienHoverInfo>();
  const langMaps = new Map<string, Map<string, TuDienHoverInfo>>();

  const layMap = (monacoLang: string): Map<string, TuDienHoverInfo> => {
    let map = langMaps.get(monacoLang);
    if (!map) {
      map = new Map<string, TuDienHoverInfo>();
      langMaps.set(monacoLang, map);
    }
    return map;
  };

  // 1) Từ điển cốt lõi JavaScript & Python (vi.json)
  const jsMap = layMap('javascript');
  for (const item of JS_LIST) {
    if (!jsMap.has(item.target)) {
      jsMap.set(item.target, {
        vi: item.vi,
        orig: item.target,
        category: `JavaScript · ${item.group}`,
        note: item.note,
        example: taoViDuMaGoc(item.target, item.vi, item.group, 'javascript'),
      });
    }
  }

  const pyMap = layMap('python');
  for (const item of PY_LIST) {
    if (!pyMap.has(item.target)) {
      pyMap.set(item.target, {
        vi: item.vi,
        orig: item.target,
        category: `Python · ${item.group}`,
        note: item.note,
        example: taoViDuMaGoc(item.target, item.vi, item.group, 'python'),
      });
    }
  }

  // 2) Từ điển HTML & CSS (web_vi.json) — chuẩn hóa chữ thường để khớp cả HTML/CSS viết hoa
  for (const item of WEB_VI_DICT.htmlTags) {
    const key = item.orig.toLowerCase();
    if (!htmlTagMap.has(key)) {
      htmlTagMap.set(key, {
        vi: `<${item.vi}>`,
        orig: `<${item.orig}>`,
        category: 'Thẻ HTML',
        note: item.note,
        example: taoViDuWebMaGoc(item.orig, item.vi, 'tag'),
        isTag: true,
      });
    }
  }

  for (const item of WEB_VI_DICT.htmlAttrs) {
    const key = item.orig.toLowerCase();
    if (!htmlAttrMap.has(key)) {
      htmlAttrMap.set(key, {
        vi: item.vi,
        orig: item.orig,
        category: 'Thuộc tính HTML',
        note: item.note,
        example: taoViDuWebMaGoc(item.orig, item.vi, 'attr'),
      });
    }
  }

  for (const item of WEB_VI_DICT.cssProps) {
    const key = item.orig.toLowerCase();
    if (!cssPropMap.has(key)) {
      cssPropMap.set(key, {
        vi: item.vi,
        orig: item.orig,
        category: 'Thuộc tính CSS',
        note: item.note,
        example: taoViDuWebMaGoc(item.orig, item.vi, 'prop'),
      });
    }
  }

  for (const item of WEB_VI_DICT.cssValues) {
    const key = item.orig.toLowerCase();
    if (!cssValueMap.has(key)) {
      cssValueMap.set(key, {
        vi: item.vi,
        orig: item.orig,
        category: 'Giá trị CSS',
        note: item.note,
        example: taoViDuWebMaGoc(item.orig, item.vi, 'value'),
      });
    }
  }

  for (const item of WEB_VI_DICT.cssPseudos) {
    const key = item.orig.toLowerCase();
    if (!cssPseudoMap.has(key)) {
      cssPseudoMap.set(key, {
        vi: `:${item.vi}`,
        orig: `:${item.orig}`,
        category: 'Trạng thái CSS',
        note: item.note,
        example: taoViDuWebMaGoc(item.orig, item.vi, 'pseudo'),
      });
    }
  }

  // 3) Toàn bộ 9 profile ngôn ngữ phổ quát
  for (const profile of DANH_SACH_PROFILE) {
    const monacoLang = PROFILE_TO_MONACO[profile.id] ?? profile.monacoLanguage;
    const map = layMap(monacoLang);
    for (const kw of profile.keywords) {
      const key = monacoLang === 'sql' ? kw.orig.toUpperCase() : kw.orig;
      if (!map.has(key)) {
        map.set(key, {
          vi: kw.vi,
          orig: kw.orig,
          category: `${profile.shortLabel} · ${kw.group}`,
          note: kw.note || `Từ khóa tương ứng với \`${kw.vi}\` trong ${profile.label}`,
          example: taoViDuMaGoc(kw.orig, kw.vi, kw.group, monacoLang),
        });
      }
    }
  }

  return {
    htmlTagMap,
    htmlAttrMap,
    cssPropMap,
    cssValueMap,
    cssPseudoMap,
    langMaps,
  };
}

const INDEX_MA_GOC = xayDungChiMucMaGoc();

const DOTTED_CHAR_RE = /[A-Za-z0-9_.$]/;

/**
 * Tách biểu thức có dấu chấm quanh vị trí con trỏ (vd: console.log, document.querySelector)
 * để khi hover vào tên hàm trong mã gốc vẫn hiện đúng giải thích tiếng Việt.
 */
export function tachBieuThucCham(lineText: string, column: number): string | undefined {
  if (!lineText || column < 1) return undefined;
  let idx = Math.min(column - 1, lineText.length - 1);
  if (idx < 0) return undefined;
  if (!DOTTED_CHAR_RE.test(lineText[idx]) && idx > 0 && DOTTED_CHAR_RE.test(lineText[idx - 1])) {
    idx -= 1;
  }
  if (!DOTTED_CHAR_RE.test(lineText[idx])) return undefined;

  let start = idx;
  while (start > 0 && DOTTED_CHAR_RE.test(lineText[start - 1])) {
    start -= 1;
  }
  let end = idx + 1;
  while (end < lineText.length && DOTTED_CHAR_RE.test(lineText[end])) {
    end += 1;
  }

  const expr = lineText.slice(start, end);
  return expr.includes('.') ? expr : undefined;
}

/**
 * Tra cứu ngược tooltip giải thích tiếng Việt khi đang xem Mã gốc / Mã đích.
 */
export function traCuuTooltipTuDienMaGoc(
  token: Pick<ViTriToken, 'word' | 'isInsideTag' | 'isAfterColon'> & { dottedWord?: string },
  monacoLang: string
): TuDienHoverInfo | null {
  const word = token.word;
  if (!word) return null;

  const lang = monacoLang.toLowerCase();
  const lower = word.toLowerCase();
  const jsMap = INDEX_MA_GOC.langMaps.get('javascript');

  if (lang === 'html') {
    if (token.isInsideTag) {
      return INDEX_MA_GOC.htmlTagMap.get(lower) ?? null;
    }
    if (token.isAfterColon) {
      return (
        INDEX_MA_GOC.cssPseudoMap.get(lower) ??
        INDEX_MA_GOC.cssValueMap.get(lower) ??
        jsMap?.get(word) ??
        null
      );
    }
    if (token.dottedWord && jsMap?.has(token.dottedWord)) {
      return jsMap.get(token.dottedWord)!;
    }
    return (
      INDEX_MA_GOC.htmlAttrMap.get(lower) ??
      INDEX_MA_GOC.cssPropMap.get(lower) ??
      INDEX_MA_GOC.cssValueMap.get(lower) ??
      jsMap?.get(word) ??
      null
    );
  }

  if (lang === 'css') {
    if (token.isAfterColon) {
      return INDEX_MA_GOC.cssPseudoMap.get(lower) ?? INDEX_MA_GOC.cssValueMap.get(lower) ?? null;
    }
    return (
      INDEX_MA_GOC.cssPropMap.get(lower) ??
      INDEX_MA_GOC.cssValueMap.get(lower) ??
      INDEX_MA_GOC.cssPseudoMap.get(lower) ??
      INDEX_MA_GOC.htmlTagMap.get(lower) ??
      null
    );
  }

  if (lang === 'javascript' || lang === 'typescript') {
    const tsMap = lang === 'typescript' ? INDEX_MA_GOC.langMaps.get('typescript') : undefined;
    if (token.dottedWord) {
      if (tsMap?.has(token.dottedWord)) return tsMap.get(token.dottedWord)!;
      if (jsMap?.has(token.dottedWord)) return jsMap.get(token.dottedWord)!;
    }
    if (tsMap?.has(word)) return tsMap.get(word)!;
    return jsMap?.get(word) ?? null;
  }

  if (lang === 'sql') {
    return INDEX_MA_GOC.langMaps.get('sql')?.get(word.toUpperCase()) ?? null;
  }

  if (lang === 'python') {
    if (token.dottedWord && PYTHON_TOOLTIP_INDEX.origMap.has(token.dottedWord)) {
      return PYTHON_TOOLTIP_INDEX.origMap.get(token.dottedWord)!;
    }
    const pyCore = INDEX_MA_GOC.langMaps.get('python')?.get(word);
    if (pyCore) return pyCore;
    return PYTHON_TOOLTIP_INDEX.origMap.get(word) ?? null;
  }

  const primary = INDEX_MA_GOC.langMaps.get(lang);
  if (primary?.has(word)) {
    return primary.get(word)!;
  }

  // File C++ (.cpp/.hpp/.ino) dùng chung từ khóa chuẩn của C
  if (lang === 'cpp') {
    return INDEX_MA_GOC.langMaps.get('c')?.get(word) ?? null;
  }

  return null;
}

/**
 * Định dạng tooltip tiếng Việt cho chế độ xem Mã gốc (hiển thị từ khóa gốc → nghĩa tiếng Việt).
 */
export function dinhDangTooltipMaGocMarkdown(info: TuDienHoverInfo): string {
  return [
    `**\`${info.orig}\`** → \`${info.vi}\`  *(${info.category})*`,
    '',
    info.note,
    '',
    `Ví dụ:`,
    '```',
    info.example,
    '```',
  ].join('\n');
}

/**
 * Tra cứu tooltip tiếng Việt cho các hàm thuộc gói học tập (vd: `// @pack: canvas_audio`).
 * Hoạt động đồng nhất ở cả chế độ Tiếng Việt ('vi') và chế độ Mã gốc ('goc').
 */
export function traCuuTooltipPack(
  word: string,
  packIds: readonly LearningPackId[],
  mode: 'vi' | 'goc'
): TuDienHoverInfo | null {
  const hit = traCuuTuKhoaPack(word, packIds, mode);
  if (!hit) return null;
  const { pack, entry } = hit;
  return {
    vi: entry.vi,
    orig: entry.orig,
    category: `${pack.shortLabel} · ${entry.group}`,
    note: entry.note,
    example:
      (mode === 'vi' ? entry.exampleVi : entry.exampleOrig) ??
      (mode === 'vi' ? `${entry.vi}(...)  /* → ${entry.orig} */` : `${entry.orig}(...)  // ${entry.vi}`),
  };
}
