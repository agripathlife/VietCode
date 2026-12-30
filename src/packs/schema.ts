export type LearningPackId = 'canvas_audio' | 'p5' | 'tone' | 'chart' | 'kaplay' | 'three';

export interface PackKeywordEntry {
  /** Tên hàm / hằng gốc tiếng Anh (giữ nguyên trong Mã gốc) */
  orig: string;
  /** Tên tiếng Việt có dấu duy nhất trong phạm vi gói (song ánh 1-1) */
  vi: string;
  /** Nhóm chức năng */
  group: string;
  /** Giải thích ngắn gọn tiếng Việt cho tooltip và bảng từ điển */
  note: string;
  /** Ví dụ hiển thị trong tooltip khi đang xem Mã gốc */
  exampleOrig?: string;
  /** Ví dụ hiển thị trong tooltip khi đang xem Tiếng Việt */
  exampleVi?: string;
  /** true nếu từ khóa thường đứng sau dấu chấm (method/property/class thuộc namespace) — giữ nguyên trong mã theo Hướng A nhưng vẫn hiện tooltip tiếng Việt */
  dottedOnly?: boolean;
}

export interface LearningPackDictionary {
  id: LearningPackId;
  label: string;
  shortLabel: string;
  description: string;
  /** true nếu gói hiển thị đồ họa / giao diện tương tác trực tiếp trong khung Preview */
  isVisual: boolean;
  /** true nếu thư viện phải tải lazy từ public/libs/ (Chặng 2–4) */
  isLazyLib: boolean;
  /** Đường dẫn tệp thư viện cục bộ trong public/libs/ khi isLazyLib = true */
  libPath?: string;
  keywords: PackKeywordEntry[];
}
