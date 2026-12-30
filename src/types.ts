export type TargetLang = 'html' | 'javascript' | 'typescript' | 'python' | 'rust' | 'c' | 'cpp';

export type UniversalLang =
  | 'javascript'
  | 'typescript'
  | 'html'
  | 'css'
  | 'python'
  | 'rust'
  | 'c'
  | 'cpp'
  | 'sql'
  | 'go'
  | 'shell'
  | 'kotlin';

export type IdentifierMode = 'khong_dau' | 'giu_unicode';

export type CodeViewMode = 'vi' | 'goc';

export interface GitHubMeta {
  owner: string;
  repo: string;
  branch: string;
  path: string;
}

export interface ProjectFile {
  id: string;
  name: string;
  folder: string; // Ví dụ: "" (gốc) hoặc "thu_muc"
  content: string;
  targetLang: TargetLang;
  /** Ngôn ngữ gốc thật sự khi mở tệp phổ quát (GitHub / Rust / C / C++ / TS...) */
  universalLang?: UniversalLang;
  /**
   * 'vn': file tiếng Việt gốc (.vn) — biên dịch sang JS/HTML/Python khi chạy.
   * 'universal': file gốc bất kỳ (GitHub hoặc mẫu Rust/C/C++/TS) — content luôn giữ mã gốc,
   *              hiển thị 2 chiều Gốc ↔ Tiếng Việt, bấm Chạy luôn chạy mã gốc.
   */
  origin?: 'vn' | 'universal';
  githubMeta?: GitHubMeta;
  /** Đường dẫn tương đối chuẩn hóa trong thư mục cục bộ đang gắn qua File System Access API */
  localPath?: string;
  /** true khi tệp mới chỉ lập chỉ mục metadata, chưa đọc/tải nội dung để tránh đơ khi mở repo lớn */
  lazy?: boolean;
  /** Kích thước tệp gốc tính theo byte (dùng để cảnh báo trước khi mở / dịch tự động) */
  sizeBytes?: number;
  updatedAt: number;
}

export interface LogEntry {
  id: string;
  level: 'log' | 'warn' | 'error' | 'info' | 'system';
  message: string;
  timestamp: string;
  vnLine?: number;
  sourceFile?: string;
}

export interface KeywordMapping {
  vi: string;
  target: string;
  group: string;
  note: string;
}

export interface DictionarySection {
  keywords: Record<string, { target: string; group: string; note: string }>;
}

export interface VietnameseDictionary {
  meta: {
    name: string;
    version: string;
    description: string;
  };
  javascript: DictionarySection;
  python: DictionarySection;
}
