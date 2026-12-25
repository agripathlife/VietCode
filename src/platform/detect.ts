import { chuanHoaDuongDanTuongDoi } from '../storage/thuMucCucBo';

/**
 * Kiểm tra runtime hiện tại có phải ứng dụng desktop Tauri v2 hay không.
 * Hỗ trợ truyền đối tượng window giả lập để viết unit test trong Node.
 */
export function phatHienRuntimeTauri(win?: unknown): boolean {
  const target =
    win !== undefined
      ? win
      : typeof window !== 'undefined'
        ? (window as unknown)
        : undefined;

  if (!target || typeof target !== 'object') return false;
  const record = target as Record<string, unknown>;
  if (record.__TAURI_INTERNALS__ && typeof record.__TAURI_INTERNALS__ === 'object') {
    return true;
  }
  if (record.__TAURI__ && typeof record.__TAURI__ === 'object') {
    return true;
  }
  return false;
}

/**
 * Chuẩn hóa đường dẫn tương đối trong thư mục dự án, chặn mọi nỗ lực vượt cấp ('..'),
 * đường dẫn tuyệt đối hoặc ký tự null.
 */
export function chuanHoaDuongDanTep(rawPath: string): string {
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed.includes('\0')) return '';
  if (trimmed.startsWith('/') || trimmed.startsWith('\\')) return '';
  if (/^[a-zA-Z]:/.test(trimmed)) return '';
  return chuanHoaDuongDanTuongDoi(trimmed);
}

/**
 * Kiểm tra chuỗi có phải đường dẫn thư mục tuyệt đối hợp lệ (POSIX hoặc Windows) không.
 */
export function laDuongDanTuyetDoiHopLe(rawPath: string): boolean {
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed.includes('\0')) return false;
  if (trimmed.startsWith('/')) return true;
  if (/^[a-zA-Z]:[\\/]/.test(trimmed)) return true;
  return false;
}

/**
 * Tách tên thư mục cuối cùng từ đường dẫn hệ điều hành (hỗ trợ cả '/' và '\').
 */
export function layTenThuMucTuDuongDan(dirPath: string): string {
  const cleaned = dirPath.trim().replace(/[\\/]+$/, '');
  if (!cleaned) return '';
  const parts = cleaned.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? cleaned;
}

/**
 * Ghép thư mục gốc hệ điều hành và đường dẫn tương đối an toàn (giữ nguyên dấu phân cách của rootDir).
 */
export function ghepDuongDanGocVaTuongDoi(rootDir: string, relativePath: string): string {
  const cleanRoot = rootDir.trim().replace(/[\\/]+$/, '');
  const cleanRel = chuanHoaDuongDanTep(relativePath);
  if (!cleanRoot || !cleanRel) return '';
  const sep = cleanRoot.includes('\\') && !cleanRoot.includes('/') ? '\\' : '/';
  const normalizedRel = sep === '\\' ? cleanRel.replace(/\//g, '\\') : cleanRel;
  return `${cleanRoot}${sep}${normalizedRel}`;
}

/**
 * Xác định thư mục làm việc mặc định (`cwd`) cho phiên PTY:
 * - Nếu đang mở thư mục cục bộ thật (`rootPath`), ưu tiên đúng `rootPath`.
 * - Nếu tệp đang mở nằm trong thư mục con của `rootPath` và caller muốn chạy ngay tại thư mục con,
 *   trả về đường dẫn con đã chuẩn hóa (không vượt ra ngoài `rootPath`).
 */
export function tachDuongDanCwd(
  rootPath: string | null | undefined,
  fileFolder?: string | null
): string | undefined {
  if (!rootPath || !laDuongDanTuyetDoiHopLe(rootPath)) return undefined;
  const cleanRoot = rootPath.trim().replace(/[\\/]+$/, '');
  if (!fileFolder) return cleanRoot;
  const cleanSub = chuanHoaDuongDanTep(fileFolder);
  if (!cleanSub) return cleanRoot;
  return ghepDuongDanGocVaTuongDoi(cleanRoot, cleanSub) || cleanRoot;
}
