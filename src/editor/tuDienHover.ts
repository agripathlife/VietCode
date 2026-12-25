import { WEB_VI_DICT } from '../transpiler/htmlCssTranspiler';
import { layDanhSachTuDien } from '../transpiler/transpiler';
import { DANH_SACH_PROFILE } from '../transpiler/universal/universalEngine';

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
  token: Pick<ViTriToken, 'word' | 'isInsideTag' | 'isAfterColon'>,
  isPython = false
): TuDienHoverInfo | null {
  const index = isPython ? INDEX_PY : INDEX_JS;
  const word = token.word;
  if (!word) return null;

  if (token.isInsideTag) {
    return index.tagMap.get(word) ?? null;
  }
  if (token.isAfterColon) {
    const pseudo = index.pseudoMap.get(word);
    if (pseudo) return pseudo;
  }
  return index.wordMap.get(word) ?? null;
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
