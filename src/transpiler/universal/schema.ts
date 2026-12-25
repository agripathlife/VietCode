import type { UniversalLang } from '../../types';

export interface UniversalKeywordEntry {
  /** Từ khóa hoặc tên hàm chuẩn trong ngôn ngữ gốc (ví dụ: "function", "fn", "struct") */
  orig: string;
  /** Từ tiếng Việt có dấu duy nhất trong phạm vi ngôn ngữ này (đảm bảo ánh xạ 1-1 hai chiều) */
  vi: string;
  /** Nhóm ngữ nghĩa chung (Universal Core) */
  group: string;
  /** Ghi chú ngắn gọn */
  note: string;
}

export interface LanguageProfile {
  id: UniversalLang;
  label: string;
  shortLabel: string;
  extensions: string[];
  monacoLanguage: string;
  commentStyle: 'c' | 'python' | 'html' | 'sql';
  hasPreprocessor?: boolean;
  /** Có chạy trực tiếp client-side trong trình duyệt hay không */
  runtime: 'iframe-js' | 'iframe-html' | 'pyodide' | 'external';
  /** Gợi ý lệnh chạy cục bộ trung thực cho Rust / C / C++ */
  runCommandHint?: string;
  /** Từ khóa song ánh 1-1 (mỗi `orig` duy nhất và mỗi `vi` duy nhất) */
  keywords: UniversalKeywordEntry[];
}

export interface UniversalToken {
  type:
    | 'whitespace'
    | 'newline'
    | 'comment'
    | 'string'
    | 'char'
    | 'lifetime'
    | 'number'
    | 'preprocessor'
    | 'identifier'
    | 'punctuation'
    | 'operator';
  value: string;
  line: number;
}

export interface UniversalTransformResult {
  code: string;
  lang: UniversalLang;
  direction: 'to-vi' | 'to-orig';
  replacedCount: number;
  lineCount: number;
}
