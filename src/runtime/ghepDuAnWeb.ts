import { chuyenHtmlCssThongMinh } from '../transpiler/htmlCssTranspiler';
import { transpileVietnamese } from '../transpiler/transpiler';
import { tachDanhSachPackTuMa } from '../packs/packRegistry';
import type { LearningPackId } from '../packs/schema';
import { bienDichTypeScriptSangJs } from './bienDichTypeScript';
import type { IdentifierMode, ProjectFile } from '../types';

export interface KetQuaGhepWeb {
  html: string;
  inlinedCss: string[];
  inlinedJs: string[];
  missingRefs: string[];
  detectedPacks: LearningPackId[];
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

function laTepTypeScript(fileName: string): boolean {
  return /\.(?:ts|tsx)(?:\.vn)?$/i.test(fileName);
}

function laTepJsx(fileName: string): boolean {
  return /\.(?:tsx|jsx)(?:\.vn)?$/i.test(fileName);
}

function laTepHtml(fileName: string): boolean {
  return /\.(?:html|htm)(?:\.vn)?$/i.test(fileName);
}

function laTepCss(fileName: string): boolean {
  return /\.css(?:\.vn)?$/i.test(fileName);
}

function laTepTaiNguyenWeb(fileName: string): boolean {
  return /\.(?:css|js|mjs|cjs|jsx|ts|tsx)(?:\.vn)?$/i.test(fileName);
}

function chuanBiNoiDungCss(
  file: ProjectFile,
  allFiles: ProjectFile[],
  visited: Set<string>,
  inlinedCss: string[],
  missingRefs: string[]
): string {
  const currentPath = layDuongDanDayDu(file);
  if (visited.has(currentPath)) return '';
  visited.add(currentPath);

  let css = file.content;
  if (file.name.toLowerCase().endsWith('.vn') || file.origin === 'vn') {
    css = chuyenHtmlCssThongMinh(css, file.name, 'to-orig').code;
  }

  const baseFolder = file.folder ?? '';

  // Đệ quy gộp @import "./base.css"; hoặc @import url("./base.css");
  css = css.replace(
    /@import\s+(?:url\(\s*(?:"([^"]+)"|'([^']+)'|([^)\s]+))\s*\)|(?:"([^"]+)"|'([^']+)'|([^;\s]+)))\s*;/gi,
    (fullMatch, u1?: string, u2?: string, u3?: string, s1?: string, s2?: string, s3?: string) => {
      const ref = (u1 ?? u2 ?? u3 ?? s1 ?? s2 ?? s3 ?? '').trim();
      if (!ref || !laDuongDanCucBo(ref)) return fullMatch;

      const imported = timTepCucBo(allFiles, baseFolder, ref);
      if (!imported) {
        if (!missingRefs.includes(ref)) missingRefs.push(ref);
        return fullMatch;
      }

      const importedPath = layDuongDanDayDu(imported);
      if (visited.has(importedPath)) return '';
      inlinedCss.push(importedPath);
      return chuanBiNoiDungCss(imported, allFiles, visited, inlinedCss, missingRefs);
    }
  );

  // Chuyển url("./icon.svg") cục bộ trong CSS thành data URI để hiển thị offline
  css = css.replace(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^)\s]+))\s*\)/gi, (fullMatch, u1?: string, u2?: string, u3?: string) => {
    const ref = (u1 ?? u2 ?? u3 ?? '').trim();
    if (!ref || !laDuongDanCucBo(ref)) return fullMatch;
    if (!ref.split('?')[0].split('#')[0].toLowerCase().endsWith('.svg')) return fullMatch;

    const found = timTepCucBo(allFiles, baseFolder, ref);
    if (!found) return fullMatch;

    const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(found.content)}`;
    return `url("${dataUri}")`;
  });

  // Tránh làm gãy thẻ <style> nếu bên trong CSS có chuỗi "</style>"
  return css.replace(/<\/style>/gi, '<\\/style>');
}

function chuanBiNoiDungJs(
  file: ProjectFile,
  identifierMode: IdentifierMode,
  parentPacks: readonly LearningPackId[],
  detectedPacks: Set<LearningPackId>
): string {
  const filePacks = tachDanhSachPackTuMa(file.content);
  for (const id of filePacks) {
    detectedPacks.add(id);
  }
  const combinedPacks = Array.from(new Set([...parentPacks, ...filePacks]));
  const isTs = laTepTypeScript(file.name);
  let code = file.content;

  if (file.name.toLowerCase().endsWith('.vn') || file.origin === 'vn') {
    code = transpileVietnamese(code, isTs ? 'typescript' : 'javascript', identifierMode).code;
  }

  // Nếu HTML nhúng trực tiếp tệp .ts/.tsx/.ts.vn, tự biên dịch sang JS ngay trên trình duyệt
  if (isTs) {
    const compiled = bienDichTypeScriptSangJs(code, { jsx: laTepJsx(file.name) });
    if (!compiled.ok) {
      const safeErr = JSON.stringify(
        `Lỗi biên dịch TypeScript (${layDuongDanDayDu(file)}): ${compiled.message}`
      );
      return `console.error(${safeErr});`;
    }
    code = compiled.code;
    if (/\b(?:exports|module)\b/.test(code)) {
      code = `var exports = {}; var module = { exports: exports };\n${code}`;
    }
  }

  // Bảo lưu thông tin gói từ tệp cha nếu có
  void combinedPacks;

  // Tránh đóng sớm thẻ <script> khi nội dung JS chứa "</script>"
  return code.replace(/<\/script>/gi, '<\\/script>');
}

/**
 * Tìm tệp HTML chủ đang nhúng tệp CSS/JS/TS hiện tại (mô phỏng VS Code Live Server):
 * Ưu tiên tệp HTML cùng thư mục, sau đó tới toàn bộ dự án, cuối cùng rơi về index.html cùng thư mục cho CSS.
 */
export function timTepHtmlChu(
  activeFile: Pick<ProjectFile, 'id' | 'folder' | 'name'>,
  allFiles: ProjectFile[]
): ProjectFile | undefined {
  if (laTepHtml(activeFile.name) || !laTepTaiNguyenWeb(activeFile.name)) {
    return undefined;
  }

  const activePath = layDuongDanDayDu(activeFile);
  const activeLower = activePath.toLowerCase();
  const activeFolder = chuanHoaDuongDan(activeFile.folder ?? '');

  const htmlCandidates = allFiles
    .filter((f) => f.id !== activeFile.id && !f.lazy && laTepHtml(f.name))
    .sort((a, b) => {
      const sameFolderA = chuanHoaDuongDan(a.folder ?? '') === activeFolder ? 0 : 1;
      const sameFolderB = chuanHoaDuongDan(b.folder ?? '') === activeFolder ? 0 : 1;
      if (sameFolderA !== sameFolderB) return sameFolderA - sameFolderB;
      const isIndexA = /^index\.html?(\.vn)?$/i.test(a.name) ? 0 : 1;
      const isIndexB = /^index\.html?(\.vn)?$/i.test(b.name) ? 0 : 1;
      if (isIndexA !== isIndexB) return isIndexA - isIndexB;
      return a.name.localeCompare(b.name);
    });

  for (const htmlFile of htmlCandidates) {
    const baseFolder = htmlFile.folder ?? '';
    const linkMatches = htmlFile.content.matchAll(/<link\b([^>]*?)\/?>/gi);
    for (const m of linkMatches) {
      const rel = layThuocTinh(m[1], 'rel');
      if (!rel || !/\bstylesheet\b/i.test(rel)) continue;
      const href = layThuocTinh(m[1], 'href');
      if (!href || !laDuongDanCucBo(href)) continue;
      if (giaiQuyetDuongDanTuongDoi(baseFolder, href).toLowerCase() === activeLower) {
        return htmlFile;
      }
    }

    const scriptMatches = htmlFile.content.matchAll(/<script\b([^>]*?)>/gi);
    for (const m of scriptMatches) {
      const src = layThuocTinh(m[1], 'src');
      if (!src || !laDuongDanCucBo(src)) continue;
      if (giaiQuyetDuongDanTuongDoi(baseFolder, src).toLowerCase() === activeLower) {
        return htmlFile;
      }
    }
  }

  // Fallback nhẹ cho tệp CSS nằm chung thư mục với index.html (chẳng hạn được @import từ style.css)
  if (laTepCss(activeFile.name)) {
    return htmlCandidates.find(
      (f) =>
        chuanHoaDuongDan(f.folder ?? '') === activeFolder &&
        /^index\.html?(\.vn)?$/i.test(f.name)
    );
  }

  return undefined;
}

/**
 * Gộp CSS (<link rel="stylesheet" href="...">, @import) và JS/TS (<script src="..."></script>)
 * cùng ảnh SVG cục bộ từ cây thư mục dự án vào trực tiếp HTML để Live Preview chạy được
 * dự án web nhiều tệp giống hệt VS Code Live Server.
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
  const htmlPacks = tachDanhSachPackTuMa(html);
  const detectedPackSet = new Set<LearningPackId>(htmlPacks);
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
    const visited = new Set<string>();
    const rawCss = chuanBiNoiDungCss(found, siblingFiles, visited, inlinedCss, missingRefs);
    // Gom CSS về 1 dòng để giữ nguyên số dòng gốc trong tệp HTML khi báo lỗi script
    const singleLineCss = rawCss.replace(/\s*\r?\n\s*/g, ' ').trim();
    const safeLabel = cssPath.replace(/"/g, '&quot;');
    return `<style data-vc-src="${safeLabel}">${singleLineCss}</style>`;
  });

  // 2) Thay thế <script ... src="..."></script> (hỗ trợ cả defer, async, .ts, .tsx, .js.vn, .ts.vn)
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
      const jsCode = chuanBiNoiDungJs(found, identifierMode, htmlPacks, detectedPackSet);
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

  return {
    html: result,
    inlinedCss,
    inlinedJs,
    missingRefs,
    detectedPacks: Array.from(detectedPackSet),
  };
}

