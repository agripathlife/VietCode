import type { LogEntry, TargetLang, UniversalLang } from '../types';

export type NhomBoCuc = 'web' | 'cli';

export type CheDoTerminal = 'collapsed' | 'open' | 'maximized';

export interface BadgeLogChuaDoc {
  total: number;
  errors: number;
  warns: number;
}

export interface CauHinhBoCuc {
  sidebarWidth: number;
  webRightRatio: number;
  cliRightRatio: number;
  terminalHeight: number;
}

export const CAU_HINH_BO_CUC_MAC_DINH: CauHinhBoCuc = {
  sidebarWidth: 260,
  webRightRatio: 0.45,
  cliRightRatio: 0.42,
  terminalHeight: 200,
};

export const KHOA_BO_CUC_STORAGE = 'vietcode_ui_layout_v1';

/**
 * Xác định nhóm bố cục tự thích ứng theo ngôn ngữ đích hoặc ngôn ngữ phổ quát của tệp:
 * - 'web': HTML/CSS -> Editor bên trái + Live Preview bên phải + Terminal thu gọn dưới đáy
 * - 'cli': Python, JavaScript thuần, Rust, C, C++ -> Editor bên trái + Terminal song song bên phải
 */
export function xacDinhNhomBoCuc(
  targetLang: TargetLang,
  universalLang?: UniversalLang
): NhomBoCuc {
  if (universalLang === 'html' || universalLang === 'css') return 'web';
  if (
    universalLang === 'python' ||
    universalLang === 'javascript' ||
    universalLang === 'typescript' ||
    universalLang === 'rust' ||
    universalLang === 'c' ||
    universalLang === 'cpp' ||
    universalLang === 'sql' ||
    universalLang === 'go' ||
    universalLang === 'shell' ||
    universalLang === 'kotlin'
  ) {
    return 'cli';
  }
  return targetLang === 'html' ? 'web' : 'cli';
}

export function laSoTrongKhoang(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function chuanHoaCauHinhBoCuc(raw: Partial<CauHinhBoCuc> | null | undefined): CauHinhBoCuc {
  return {
    sidebarWidth: laSoTrongKhoang(raw?.sidebarWidth, 200, 440, CAU_HINH_BO_CUC_MAC_DINH.sidebarWidth),
    webRightRatio: laSoTrongKhoang(raw?.webRightRatio, 0.25, 0.7, CAU_HINH_BO_CUC_MAC_DINH.webRightRatio),
    cliRightRatio: laSoTrongKhoang(raw?.cliRightRatio, 0.28, 0.7, CAU_HINH_BO_CUC_MAC_DINH.cliRightRatio),
    terminalHeight: laSoTrongKhoang(raw?.terminalHeight, 110, 520, CAU_HINH_BO_CUC_MAC_DINH.terminalHeight),
  };
}

export function taoBadgeRong(): BadgeLogChuaDoc {
  return { total: 0, errors: 0, warns: 0 };
}

/**
 * Cộng dồn bộ đếm badge chưa đọc khi Terminal đang thu gọn (không tự bung ở chế độ HTML/JS).
 */
export function capNhatBadgeChuaDoc(
  hienTai: BadgeLogChuaDoc,
  level: LogEntry['level'],
  terminalDangHien: boolean
): BadgeLogChuaDoc {
  if (terminalDangHien) return hienTai;
  return {
    total: hienTai.total + 1,
    errors: hienTai.errors + (level === 'error' ? 1 : 0),
    warns: hienTai.warns + (level === 'warn' ? 1 : 0),
  };
}

export function chuoiNhanBadge(badge: BadgeLogChuaDoc): string {
  if (badge.errors > 0) {
    return `${badge.errors} lỗi`;
  }
  if (badge.warns > 0 && badge.total === badge.warns) {
    return `${badge.warns} cảnh báo`;
  }
  if (badge.total > 0) {
    return `${badge.total} log mới`;
  }
  return '';
}

export function dinhDangDungLuong(bytes: number | undefined): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) {
    return 'Không rõ';
  }
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
