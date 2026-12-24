/**
 * Chuyển đổi định danh tiếng Việt có dấu sang dạng không dấu an toàn (ASCII).
 * Lưu ý: Xử lý riêng ký tự 'đ' / 'Đ' vì chuẩn hóa Unicode NFD không tự tách được nét gạch ngang của chữ đ.
 */
export function chuanHoaTenTiengViet(ten: string): string {
  const daChuanHoa = ten
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');

  return daChuanHoa;
}

/**
 * Kiểm tra xem một định danh có chứa ký tự tiếng Việt có dấu (hoặc ký tự ngoài ASCII) hay không.
 */
export function coDauTiengViet(ten: string): boolean {
  return /[^\x00-\x7F]/.test(ten);
}
