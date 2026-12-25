import { chuyenHtmlCssThongMinh } from '../transpiler/htmlCssTranspiler';
import { transpileVietnamese } from '../transpiler/transpiler';
import type { IdentifierMode, ProjectFile } from '../types';

export interface KetQuaGhepWeb {
  html: string;
  inlinedCss: string[];
  inlinedJs: string[];
  missingRefs: string[];
}

/**
 * Chuẩn hóa đường dẫn tệp trong cây thư mục ảo (dùng dấu /, bỏ ./ và / ở đầu).
 */
export function chuanHoaDuongDan(rawPath: string): string {
  const cleaned = rawPath.replace(/\\/g, '/').split('?')[0].split('#')[0].trim();
  const parts = cleaned.split('/');
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return stack.join('/');
}

/**
 * Kiểm tra đường dẫn tài nguyên có phải tệp cục bộ hay URL ngoài (http/https/data/blob).
 */
export function laDuongDanCucBo(href: string): boolean {
  const trimmed = href.trim();
  if (!trimmed) return false;
  if (/^(https?:|data:|blob:|mailto:|tel:|javascript:|\/\/)/i.test(trimmed)) {
    return false;
  }
  return true;
}

/**
 * Ghép đường dẫn tương đối tính từ thư mục của tệp HTML hiện tại.
 */
export function giaiQuyetDuongDanTuongDoi(baseFolder: string, refPath: string): string {
  if (refPath.trim().startsWith('/')) {
    return chuanHoaDuongDan(refPath.trim().slice(1));
  }
  const folder = chuanHoaDuongDan(baseFolder);
  return chuanHoaDuongDan(folder ? `${folder}/${refPath}` : refPath);
}

function layDuongDanDayDu(file: Pick<ProjectFile, 'folder' | 'name'>): string {
  return chuanHoaDuongDan(file.folder ? `${file.folder}/${file.name}` : file.name);
}

function timTepCucBo(
  files: ProjectFile[],
  baseFolder: string,
  rawRef: string
): ProjectFile | undefined {
  const target = giaiQuyetDuongDanTuongDoi(baseFolder, rawRef);
  if (!target) return undefined;

  const exact = files.find((f) => layDuongDanDayDu(f) === target);
  if (exact) return exact;

  // Thử không phân biệt hoa/thường cho dự án đóng gói từ Windows
  const lower = target.toLowerCase();
  const ci = files.find((f) => layDuongDanDayDu(f).toLowerCase() === lower);
  if (ci) return ci;

  return undefined;
}

function layThuocTinh(tagAttrs: string, attrName: string): string | null {
  const regex = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = tagAttrs.match(regex);
  if (!m) return null;
  return (m[1] ?? m[2] ?? m[3] ?? '').trim();
}

function chuanBiNoiDungCss(file: ProjectFile): string {
  let css = file.content;
  if (file.name.toLowerCase().endsWith('.vn') || file.origin === 'vn') {
    css = chuyenHtmlCssThongMinh(css, file.name, 'to-orig').code;
  }
  // Tránh làm gãy thẻ <style> nếu bên trong CSS có chuỗi "</style>"
  return css.replace(/<\/style>/gi, '<\\/style>');
}

function chuanBiNoiDungJs(file: ProjectFile, identifierMode: IdentifierMode): string {
  let js = file.content;
  if (file.name.toLowerCase().endsWith('.vn') || file.origin === 'vn') {
    js = transpileVietnamese(js, 'javascript', identifierMode).code;
  }
  // Tránh đóng sớm thẻ <script> khi nội dung JS chứa "</script>"
  return js.replace(/<\/script>/gi, '<\\/script>');
}

/**
 * Gộp CSS (<link rel="stylesheet" href="...">) và JS (<script src="..."></script>)
 * từ cây thư mục dự án trong IndexedDB vào trực tiếp HTML để Live Preview chạy được
 * dự án web nhiều tệp tải lên từ file ZIP hoặc máy người dùng.
 *
 * Lưu ý: CSS được gộp gọn trên 1 dòng (giữ nguyên số dòng HTML phía dưới).
 * JS giữ nguyên xuống dòng để dễ đọc và không phá comment "//".
 */
export function ghepTepWebCucBo(
  html: string,
  activeFile: Pick<ProjectFile, 'id' | 'folder' | 'name'>,
  allFiles: ProjectFile[],
  identifierMode: IdentifierMode = 'khong_dau'
): KetQuaGhepWeb {
  const inlinedCss: string[] = [];
  const inlinedJs: string[] = [];
  const missingRefs: string[] = [];
  const siblingFiles = allFiles.filter((f) => f.id !== activeFile.id);
  const baseFolder = activeFile.folder ?? '';

  // 1) Thay thế <link ... rel="stylesheet" ... href="...">
  let result = html.replace(/<link\b([^>]*?)\/?>/gi, (fullMatch, attrs: string) => {
    const rel = layThuocTinh(attrs, 'rel');
    if (!rel || !/\bstylesheet\b/i.test(rel)) return fullMatch;

    const href = layThuocTinh(attrs, 'href');
    if (!href || !laDuongDanCucBo(href)) return fullMatch;

    const found = timTepCucBo(siblingFiles, baseFolder, href);
    if (!found) {
      if (!missingRefs.includes(href)) missingRefs.push(href);
      return fullMatch;
    }

    const cssPath = layDuongDanDayDu(found);
    inlinedCss.push(cssPath);
    // Gom CSS về 1 dòng để giữ nguyên số dòng gốc trong tệp HTML khi báo lỗi script
    const singleLineCss = chuanBiNoiDungCss(found).replace(/\s*\r?\n\s*/g, ' ').trim();
    const safeLabel = cssPath.replace(/"/g, '&quot;');
    return `<style data-vc-src="${safeLabel}">${singleLineCss}</style>`;
  });

  // 2) Thay thế <script ... src="..."></script>
  result = result.replace(
    /<script\b([^>]*?)>\s*<\/script>/gi,
    (fullMatch, attrs: string) => {
      const src = layThuocTinh(attrs, 'src');
      if (!src || !laDuongDanCucBo(src)) return fullMatch;

      const found = timTepCucBo(siblingFiles, baseFolder, src);
      if (!found) {
        if (!missingRefs.includes(src)) missingRefs.push(src);
        return fullMatch;
      }

      const jsPath = layDuongDanDayDu(found);
      inlinedJs.push(jsPath);
      const jsCode = chuanBiNoiDungJs(found, identifierMode);
      const typeAttr = layThuocTinh(attrs, 'type');
      const keptType =
        typeAttr && typeAttr.toLowerCase() !== 'module'
          ? ` type="${typeAttr.replace(/"/g, '&quot;')}"`
          : '';
      const safeLabel = jsPath.replace(/"/g, '&quot;');
      return `<script${keptType} data-vc-src="${safeLabel}">\n${jsCode}\n</script>`;
    }
  );

  // 3) Inline ảnh SVG cục bộ (<img src="./icon.svg">) thành data URI để hiển thị offline trong iframe
  result = result.replace(/<img\b([^>]*?)\/?>/gi, (fullMatch, attrs: string) => {
    const src = layThuocTinh(attrs, 'src');
    if (!src || !laDuongDanCucBo(src)) return fullMatch;
    if (!src.split('?')[0].split('#')[0].toLowerCase().endsWith('.svg')) return fullMatch;

    const found = timTepCucBo(siblingFiles, baseFolder, src);
    if (!found) return fullMatch;

    const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(found.content)}`;
    const updatedAttrs = attrs.replace(
      /\bsrc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i,
      `src="${dataUri}"`
    );
    return fullMatch.replace(attrs, updatedAttrs);
  });

  return { html: result, inlinedCss, inlinedJs, missingRefs };
}
