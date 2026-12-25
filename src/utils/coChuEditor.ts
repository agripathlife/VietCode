export const CO_CHU_MAC_DINH = 14;
export const CO_CHU_MIN = 10;
export const CO_CHU_MAX = 28;
export const BUOC_CO_CHU = 1;
export const KHOA_CO_CHU_STORAGE = 'vietcode_editor_font_size_v1';

/**
 * Chuẩn hóa cỡ chữ trình soạn thảo về số nguyên trong khoảng [10, 28].
 */
export function chuanHoaCoChu(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return CO_CHU_MAC_DINH;
  return Math.min(CO_CHU_MAX, Math.max(CO_CHU_MIN, Math.round(num)));
}

/**
 * Tính chiều cao dòng tương ứng theo tỷ lệ để dấu tiếng Việt không bị cắt ở mọi cỡ chữ.
 */
export function tinhCaoDong(fontSize: number): number {
  return Math.round(chuanHoaCoChu(fontSize) * 1.6);
}
