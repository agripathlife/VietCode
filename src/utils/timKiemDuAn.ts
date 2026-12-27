import type { ProjectFile } from '../types';

export interface KetQuaMoNhanh {
  file: ProjectFile;
  path: string;
  score: number;
}

export interface DongKhopTimKiem {
  line: number;
  column: number;
  matchLength: number;
  preview: string;
  previewStartOffset: number;
}

export interface NhomKetQuaTimKiem {
  file: ProjectFile;
  path: string;
  matches: DongKhopTimKiem[];
}

export interface TuyChonTimKiem {
  caseSensitive?: boolean;
  maxResultsTotal?: number;
  maxMatchesPerFile?: number;
  getContent?: (file: ProjectFile) => string;
}

/**
 * Loại bỏ dấu tiếng Việt để hỗ trợ tìm tệp không dấu (vd: "giao dien" -> "giao_dien.html.vn").
 */
export function boDauTiengViet(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function duongDanTep(file: ProjectFile): string {
  return file.folder ? `${file.folder}/${file.name}` : file.name;
}

function tinhDiemKhopChuoiCon(target: string, query: string): number {
  let ti = 0;
  let qi = 0;
  let streak = 0;
  let score = 0;

  while (ti < target.length && qi < query.length) {
    if (target[ti] === query[qi]) {
      streak += 1;
      score += 2 + streak;
      qi += 1;
    } else {
      streak = 0;
    }
    ti += 1;
  }

  return qi === query.length ? score : -1;
}

function chuanHoaTimTep(input: string): string {
  return boDauTiengViet(input).replace(/[\s_-]+/g, ' ').trim();
}

/**
 * Lọc và xếp hạng danh sách tệp cho hộp thoại Mở nhanh (Ctrl+P).
 */
export function locTepMoNhanh(files: ProjectFile[], query: string): KetQuaMoNhanh[] {
  const cleaned = query.trim();
  if (!cleaned) {
    return [...files]
      .sort((a, b) => b.updatedAt - a.updatedAt || duongDanTep(a).localeCompare(duongDanTep(b)))
      .map((file) => ({ file, path: duongDanTep(file), score: 0 }));
  }

  const qNorm = chuanHoaTimTep(cleaned);
  const qCompact = qNorm.replace(/\s+/g, '');
  const results: KetQuaMoNhanh[] = [];

  for (const file of files) {
    const path = duongDanTep(file);
    const nameNorm = chuanHoaTimTep(file.name);
    const pathNorm = chuanHoaTimTep(path);
    const nameCompact = nameNorm.replace(/\s+/g, '');
    const pathCompact = pathNorm.replace(/\s+/g, '');

    let score = -1;
    if (nameNorm === qNorm || nameCompact === qCompact) {
      score = 1000;
    } else if (nameNorm.startsWith(qNorm) || nameCompact.startsWith(qCompact)) {
      score = 800 - (nameNorm.length - qNorm.length);
    } else if (nameNorm.includes(qNorm) || nameCompact.includes(qCompact)) {
      score = 600 - Math.max(0, nameNorm.indexOf(qNorm)) * 2;
    } else if (pathNorm.includes(qNorm) || pathCompact.includes(qCompact)) {
      score = 400 - Math.max(0, pathNorm.indexOf(qNorm));
    } else {
      const subName = tinhDiemKhopChuoiCon(nameCompact, qCompact);
      if (subName >= 0) {
        score = 200 + subName;
      } else {
        const subPath = tinhDiemKhopChuoiCon(pathCompact, qCompact);
        if (subPath >= 0) {
          score = 100 + subPath;
        }
      }
    }

    if (score >= 0) {
      results.push({ file, path, score });
    }
  }

  return results.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
}

/**
 * Tìm kiếm nội dung trên toàn bộ tệp trong dự án (Ctrl+Shift+F).
 * Hỗ trợ phân biệt hoa/thường và giới hạn kết quả để không làm đơ giao diện với dự án lớn.
 */
export function timKiemTrongDuAn(
  files: ProjectFile[],
  query: string,
  options: TuyChonTimKiem = {}
): {
  groups: NhomKetQuaTimKiem[];
  totalMatches: number;
  truncated: boolean;
  skippedLazyCount: number;
} {
  const needleRaw = query.trim();
  if (!needleRaw) {
    return { groups: [], totalMatches: 0, truncated: false, skippedLazyCount: 0 };
  }

  const caseSensitive = Boolean(options.caseSensitive);
  const maxTotal = options.maxResultsTotal ?? 250;
  const maxPerFile = options.maxMatchesPerFile ?? 40;
  const needle = caseSensitive ? needleRaw : needleRaw.toLowerCase();

  const groups: NhomKetQuaTimKiem[] = [];
  let totalMatches = 0;
  let truncated = false;
  let skippedLazyCount = 0;

  for (const file of files) {
    if (file.lazy) {
      skippedLazyCount += 1;
      continue;
    }
    if (totalMatches >= maxTotal) {
      truncated = true;
      break;
    }

    const content = options.getContent ? options.getContent(file) : file.content;
    if (!content) continue;

    const lines = content.split(/\r?\n/);
    const fileMatches: DongKhopTimKiem[] = [];

    for (let i = 0; i < lines.length; i += 1) {
      const lineText = lines[i];
      const hay = caseSensitive ? lineText : lineText.toLowerCase();
      const idx = hay.indexOf(needle);
      if (idx === -1) continue;

      const trimStart = Math.max(0, idx - 28);
      const trimEnd = Math.min(lineText.length, idx + needleRaw.length + 52);
      const prefix = trimStart > 0 ? '…' : '';
      const suffix = trimEnd < lineText.length ? '…' : '';
      const snippet = `${prefix}${lineText.slice(trimStart, trimEnd)}${suffix}`;

      fileMatches.push({
        line: i + 1,
        column: idx + 1,
        matchLength: needleRaw.length,
        preview: snippet,
        previewStartOffset: idx - trimStart + prefix.length,
      });
      totalMatches += 1;

      if (fileMatches.length >= maxPerFile || totalMatches >= maxTotal) {
        if (totalMatches >= maxTotal) truncated = true;
        break;
      }
    }

    if (fileMatches.length > 0) {
      groups.push({
        file,
        path: duongDanTep(file),
        matches: fileMatches,
      });
    }
  }

  return { groups, totalMatches, truncated, skippedLazyCount };
}
