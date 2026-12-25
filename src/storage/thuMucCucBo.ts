import { chuyenVeMaGoc, nhanDienNgonNguTuTenFile } from '../transpiler/universal/universalEngine';
import type { CodeViewMode, ProjectFile, TargetLang } from '../types';

export const THU_MUC_BO_QUA_MAC_DINH = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  'target',
  '__pycache__',
  '.nuxt',
  '.svelte-kit',
  '.turbo',
  '.cache',
  'coverage',
  '__macosx',
]);

export const DUOI_NHI_PHAN_BO_QUA = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.ico', '.avif', '.tiff', '.psd',
  '.woff', '.woff2', '.ttf', '.otf', '.eot',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.mp3', '.wav', '.ogg', '.m4a', '.flac', '.mp4', '.mov', '.avi', '.mkv', '.webm',
  '.zip', '.gz', '.tgz', '.tar', '.7z', '.rar', '.bz2', '.xz',
  '.wasm', '.exe', '.dll', '.so', '.dylib', '.class', '.jar', '.pyc', '.pyo', '.o', '.a', '.obj', '.bin', '.db', '.sqlite', '.sqlite3',
]);

export const GIOI_HAN_BYTE_TEP_CUC_BO = 2 * 1024 * 1024; // 2 MB mỗi tệp văn bản
export const GIOI_HAN_SO_TEP_CUC_BO = 500; // Bảo vệ trình duyệt nếu người dùng chọn thư mục quá lớn

const DUOI_MA_NGUON_PHO_QUAT = new Set([
  '.js', '.jsx', '.mjs', '.cjs',
  '.ts', '.tsx',
  '.html', '.htm',
  '.css',
  '.py', '.pyw',
  '.rs',
  '.c', '.h',
  '.cpp', '.cc', '.cxx', '.hpp', '.hh', '.hxx',
  '.sql',
  '.go',
  '.sh', '.bash', '.zsh',
  '.kt', '.kts',
]);

// Các interface tối thiểu tương thích File System Access API (dễ giả lập trong unit test Node)
export interface TepCucBoQuyenOptions {
  mode?: 'read' | 'readwrite';
}

export interface TepCucBoWritable {
  write: (data: string | Uint8Array) => Promise<void>;
  close: () => Promise<void>;
}

export interface TepCucBoFileHandle {
  kind: 'file';
  name: string;
  getFile: () => Promise<{ size: number; arrayBuffer: () => Promise<ArrayBuffer>; lastModified?: number }>;
  createWritable: () => Promise<TepCucBoWritable>;
  queryPermission?: (opts?: TepCucBoQuyenOptions) => Promise<PermissionState>;
  requestPermission?: (opts?: TepCucBoQuyenOptions) => Promise<PermissionState>;
}

export interface TepCucBoDirHandle {
  kind: 'directory';
  name: string;
  values: () => AsyncIterable<TepCucBoHandle>;
  getDirectoryHandle?: (name: string, opts?: { create?: boolean }) => Promise<TepCucBoDirHandle>;
  getFileHandle?: (name: string, opts?: { create?: boolean }) => Promise<TepCucBoFileHandle>;
  queryPermission?: (opts?: TepCucBoQuyenOptions) => Promise<PermissionState>;
  requestPermission?: (opts?: TepCucBoQuyenOptions) => Promise<PermissionState>;
}

export type TepCucBoHandle = TepCucBoFileHandle | TepCucBoDirHandle;

export type MaLoiCucBo =
  | 'cancelled'
  | 'permission_denied'
  | 'not_found'
  | 'not_supported'
  | 'unknown';

export interface ThongTinLoiCucBo {
  code: MaLoiCucBo;
  message: string;
}

export interface KetQuaQuetThuMuc {
  folderName: string;
  files: ProjectFile[];
  handleMap: Map<string, TepCucBoFileHandle>;
  skippedDirs: number;
  skippedBinary: number;
  skippedTooLarge: number;
  skippedSystem: number;
  truncated: boolean;
  warnings: string[];
}

export interface BoLocTepResult {
  skip: boolean;
  reason?: 'system' | 'binary' | 'too_large';
}

/**
 * Kiểm tra trình duyệt hiện tại có hỗ trợ mở thư mục cục bộ (showDirectoryPicker) hay không.
 */
export function hoTroMoThuMucCucBo(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

/**
 * Chuẩn hóa đường dẫn tương đối an toàn (không chứa '..', không có dấu '/' thừa đầu/cuối).
 */
export function chuanHoaDuongDanTuongDoi(rawPath: string): string {
  const normalized = rawPath.replace(/\\/g, '/').trim();
  const segments = normalized
    .split('/')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s !== '.');

  if (segments.some((s) => s === '..')) {
    return '';
  }
  return segments.join('/');
}

/**
 * Tách đường dẫn tương đối thành thư mục cha (`folder`) và tên tệp (`name`).
 */
export function tachThuMucVaTenTep(relativePath: string): { folder: string; name: string } {
  const clean = chuanHoaDuongDanTuongDoi(relativePath);
  if (!clean) return { folder: '', name: '' };
  const lastSlash = clean.lastIndexOf('/');
  if (lastSlash < 0) return { folder: '', name: clean };
  return {
    folder: clean.slice(0, lastSlash),
    name: clean.slice(lastSlash + 1),
  };
}

/**
 * Ghép `folder` và `name` thành đường dẫn tương đối chuẩn hóa.
 */
export function ghepDuongDanTuongDoi(folder: string, name: string): string {
  return chuanHoaDuongDanTuongDoi(folder ? `${folder}/${name}` : name);
}

/**
 * Xác định một thư mục có nên bỏ qua khi quét đệ quy dự án hay không.
 */
export function nenBoQuaThuMucCucBo(dirName: string): boolean {
  const clean = dirName.trim().toLowerCase();
  if (!clean) return true;
  return THU_MUC_BO_QUA_MAC_DINH.has(clean);
}

function layDuoiTep(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot).toLowerCase() : '';
}

/**
 * Xác định một tệp có nên bỏ qua (rác hệ thống, nhị phân/ảnh hoặc quá dung lượng cho phép) hay không.
 */
export function nenBoQuaTepCucBo(
  fileName: string,
  sizeBytes = 0,
  maxBytes = GIOI_HAN_BYTE_TEP_CUC_BO
): BoLocTepResult {
  const lower = fileName.trim().toLowerCase();
  if (!lower || lower === '.ds_store' || lower === 'thumbs.db' || lower === 'desktop.ini') {
    return { skip: true, reason: 'system' };
  }
  const ext = layDuoiTep(lower);
  if (DUOI_NHI_PHAN_BO_QUA.has(ext)) {
    return { skip: true, reason: 'binary' };
  }
  if (sizeBytes > maxBytes) {
    return { skip: true, reason: 'too_large' };
  }
  return { skip: false };
}

/**
 * Phát hiện nhanh tệp nhị phân bằng cách tìm byte null trong 4KB đầu tiên.
 */
export function laNoiDungNhiPhan(bytes: Uint8Array): boolean {
  const len = Math.min(bytes.length, 4096);
  for (let i = 0; i < len; i += 1) {
    if (bytes[i] === 0) return true;
  }
  return false;
}

/**
 * Băm nhẹ FNV-1a 32-bit để phát hiện tệp chưa lưu ra ổ đĩa nhanh và chính xác.
 */
export function bamNoiDungCucBo(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${text.length}:${(hash >>> 0).toString(36)}`;
}

/**
 * Tìm danh sách ID tệp đang có nội dung khác với bản đã lưu/đồng bộ gần nhất trên đĩa.
 */
export function tinhTapTepChuaLuu(
  files: ProjectFile[],
  diskSignatures: ReadonlyMap<string, string>
): Set<string> {
  const dirty = new Set<string>();
  for (const file of files) {
    if (!file.localPath && !diskSignatures.has(file.id)) continue;
    const diskSig = diskSignatures.get(file.id);
    if (diskSig === undefined || diskSig !== bamNoiDungCucBo(file.content)) {
      dirty.add(file.id);
    }
  }
  return dirty;
}

/**
 * Kho ánh xạ đường dẫn tương đối -> FileSystemFileHandle (tách riêng để dễ kiểm thử).
 */
export class KhoHandleTep {
  private readonly handles = new Map<string, TepCucBoFileHandle>();

  constructor(initial?: Iterable<[string, TepCucBoFileHandle]>) {
    if (initial) {
      for (const [rawPath, handle] of initial) {
        this.set(rawPath, handle);
      }
    }
  }

  set(rawPath: string, handle: TepCucBoFileHandle): boolean {
    const key = chuanHoaDuongDanTuongDoi(rawPath);
    if (!key) return false;
    this.handles.set(key, handle);
    return true;
  }

  get(rawPath: string): TepCucBoFileHandle | undefined {
    const key = chuanHoaDuongDanTuongDoi(rawPath);
    return key ? this.handles.get(key) : undefined;
  }

  has(rawPath: string): boolean {
    const key = chuanHoaDuongDanTuongDoi(rawPath);
    return key ? this.handles.has(key) : false;
  }

  delete(rawPath: string): boolean {
    const key = chuanHoaDuongDanTuongDoi(rawPath);
    return key ? this.handles.delete(key) : false;
  }

  renamePath(oldRawPath: string, newRawPath: string): boolean {
    const oldKey = chuanHoaDuongDanTuongDoi(oldRawPath);
    const newKey = chuanHoaDuongDanTuongDoi(newRawPath);
    if (!oldKey || !newKey) return false;
    const existing = this.handles.get(oldKey);
    if (!existing) return false;
    this.handles.delete(oldKey);
    this.handles.set(newKey, existing);
    return true;
  }

  replaceAll(nextMap: ReadonlyMap<string, TepCucBoFileHandle>): void {
    this.handles.clear();
    for (const [rawPath, handle] of nextMap.entries()) {
      this.set(rawPath, handle);
    }
  }

  clear(): void {
    this.handles.clear();
  }

  get size(): number {
    return this.handles.size;
  }

  paths(): string[] {
    return Array.from(this.handles.keys());
  }
}

function suyLuanTargetLang(fileName: string): TargetLang {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.py.vn') || lower.endsWith('.py') || lower.endsWith('.pyw')) return 'python';
  if (lower.endsWith('.html.vn') || lower.endsWith('.html') || lower.endsWith('.htm') || lower.endsWith('.css')) {
    return 'html';
  }
  if (lower.endsWith('.rs.vn')) return 'rust';
  if (lower.endsWith('.cpp.vn')) return 'cpp';
  if (lower.endsWith('.c.vn')) return 'c';
  return 'javascript';
}

/**
 * Tạo đối tượng ProjectFile từ tệp trong thư mục cục bộ.
 * - Tệp .vn giữ origin = 'vn'
 * - Tệp mã nguồn chuẩn (JS/TS/HTML/CSS/Python/Rust/C/C++/SQL/Go/Shell/Kotlin) dùng origin = 'universal'
 * - Tệp văn bản khác (.md, .json, .txt...) giữ origin = 'universal' không gắn universalLang để không dịch nhầm.
 */
export function taoProjectFileTuTepCucBo(
  relativePath: string,
  content: string,
  updatedAt = Date.now(),
  existingId?: string
): ProjectFile {
  const cleanPath = chuanHoaDuongDanTuongDoi(relativePath);
  const { folder, name } = tachThuMucVaTenTep(cleanPath);
  const lower = name.toLowerCase();
  const isVnFile = lower.endsWith('.vn');
  const ext = layDuoiTep(lower);
  const hasUniversalProfile = !isVnFile && DUOI_MA_NGUON_PHO_QUAT.has(ext);
  const stableId = existingId || `local-${cleanPath}`;

  if (isVnFile) {
    return {
      id: stableId,
      name,
      folder,
      content,
      targetLang: suyLuanTargetLang(name),
      origin: 'vn',
      localPath: cleanPath,
      updatedAt,
    };
  }

  return {
    id: stableId,
    name,
    folder,
    content,
    targetLang: suyLuanTargetLang(name),
    universalLang: hasUniversalProfile ? nhanDienNgonNguTuTenFile(name) : undefined,
    origin: 'universal',
    localPath: cleanPath,
    updatedAt,
  };
}

/**
 * Chuẩn bị đúng mã gốc chuẩn để ghi xuống ổ đĩa:
 * - Nếu đang truyền trực tiếp nội dung từ trình soạn thảo ở chế độ Tiếng Việt cho tệp song ánh,
 *   sẽ tự động chuyển ngược về mã gốc qua `chuyenVeMaGoc`.
 */
export function chuyenDoiDeLuuRaDia(
  file: Pick<ProjectFile, 'content' | 'origin' | 'universalLang'>,
  editorValue?: string,
  viewMode: CodeViewMode = 'goc'
): string {
  const source = editorValue ?? file.content;
  if (file.origin === 'universal' && file.universalLang && viewMode === 'vi') {
    return chuyenVeMaGoc(source, file.universalLang).code;
  }
  return source;
}

/**
 * Phân tích lỗi File System Access API thành thông báo tiếng Việt rõ ràng, trung thực.
 */
export function phanTichLoiQuyenTruyCap(err: unknown): ThongTinLoiCucBo {
  const name = err instanceof Error ? err.name : typeof err === 'object' && err && 'name' in err ? String((err as { name: unknown }).name) : '';
  const rawMsg =
    typeof err === 'string'
      ? err
      : err instanceof Error
        ? err.message
        : '';

  if (name === 'AbortError') {
    return {
      code: 'cancelled',
      message: 'Đã hủy chọn thư mục cục bộ.',
    };
  }
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return {
      code: 'permission_denied',
      message:
        'Trình duyệt chưa cấp quyền truy cập thư mục/tệp này. Hãy chấp nhận hộp thoại quyền hoặc thử mở lại thư mục.',
    };
  }
  if (name === 'NotFoundError') {
    return {
      code: 'not_found',
      message: 'Không tìm thấy tệp hoặc thư mục trên ổ đĩa (có thể đã bị di chuyển hoặc xóa bên ngoài).',
    };
  }
  if (name === 'TypeError' && rawMsg.toLowerCase().includes('showdirectorypicker')) {
    return {
      code: 'not_supported',
      message:
        'Trình duyệt hiện tại không hỗ trợ mở thư mục trực tiếp (File System Access API). Hãy dùng Chrome/Edge trên máy tính hoặc nạp bằng nút Tải tệp / ZIP.',
    };
  }
  return {
    code: 'unknown',
    message: rawMsg || 'Không thể thao tác với thư mục cục bộ.',
  };
}

/**
 * Kiểm tra và xin quyền đọc/ghi nếu trình duyệt hỗ trợ API permission trên handle.
 */
export async function damBaoQuyenTruyCap(
  handle: Pick<TepCucBoFileHandle | TepCucBoDirHandle, 'queryPermission' | 'requestPermission'>,
  mode: 'read' | 'readwrite'
): Promise<boolean> {
  if (typeof handle.queryPermission === 'function') {
    const state = await handle.queryPermission({ mode });
    if (state === 'granted') return true;
  } else {
    return true;
  }
  if (typeof handle.requestPermission === 'function') {
    const nextState = await handle.requestPermission({ mode });
    return nextState === 'granted';
  }
  return false;
}

/**
 * Mở hộp thoại chọn thư mục gốc của trình duyệt (File System Access API).
 */
export async function chonThuMucCucBo(): Promise<TepCucBoDirHandle> {
  if (!hoTroMoThuMucCucBo()) {
    const err = new Error('Trình duyệt không hỗ trợ showDirectoryPicker');
    err.name = 'TypeError';
    throw err;
  }
  const picker = (
    window as unknown as {
      showDirectoryPicker: (options?: { mode?: 'read' | 'readwrite' }) => Promise<TepCucBoDirHandle>;
    }
  ).showDirectoryPicker;
  return picker({ mode: 'readwrite' });
}

/**
 * Quét đệ quy thư mục cục bộ, tự bỏ qua các thư mục nặng (node_modules, .git, dist, build, .next, target, __pycache__...)
 * và tệp nhị phân / ảnh lớn để giữ trình soạn thảo mượt và nhẹ.
 */
export async function quetThuMucCucBo(
  rootHandle: TepCucBoDirHandle,
  options: {
    maxBytes?: number;
    maxFiles?: number;
    existingIdsByPath?: ReadonlyMap<string, string>;
  } = {}
): Promise<KetQuaQuetThuMuc> {
  const maxBytes = options.maxBytes ?? GIOI_HAN_BYTE_TEP_CUC_BO;
  const maxFiles = options.maxFiles ?? GIOI_HAN_SO_TEP_CUC_BO;
  const existingIdsByPath = options.existingIdsByPath;

  const files: ProjectFile[] = [];
  const handleMap = new Map<string, TepCucBoFileHandle>();
  const warnings: string[] = [];
  let skippedDirs = 0;
  let skippedBinary = 0;
  let skippedTooLarge = 0;
  let skippedSystem = 0;
  let truncated = false;

  const decoder = new TextDecoder('utf-8', { fatal: false });

  const walk = async (dir: TepCucBoDirHandle, prefix: string): Promise<void> => {
    for await (const entry of dir.values()) {
      if (files.length >= maxFiles) {
        truncated = true;
        return;
      }

      if (entry.kind === 'directory') {
        if (nenBoQuaThuMucCucBo(entry.name)) {
          skippedDirs += 1;
          continue;
        }
        const nextPrefix = ghepDuongDanTuongDoi(prefix, entry.name);
        if (!nextPrefix) continue;
        await walk(entry, nextPrefix);
        if (truncated) return;
        continue;
      }

      const relPath = ghepDuongDanTuongDoi(prefix, entry.name);
      if (!relPath) continue;

      const preCheck = nenBoQuaTepCucBo(entry.name, 0, maxBytes);
      if (preCheck.skip) {
        if (preCheck.reason === 'system') skippedSystem += 1;
        else if (preCheck.reason === 'binary') skippedBinary += 1;
        continue;
      }

      try {
        const blob = await entry.getFile();
        const sizeCheck = nenBoQuaTepCucBo(entry.name, blob.size, maxBytes);
        if (sizeCheck.skip) {
          if (sizeCheck.reason === 'too_large') skippedTooLarge += 1;
          else if (sizeCheck.reason === 'binary') skippedBinary += 1;
          continue;
        }

        const buffer = await blob.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        if (laNoiDungNhiPhan(bytes)) {
          skippedBinary += 1;
          continue;
        }

        const content = decoder.decode(bytes);
        const existingId = existingIdsByPath?.get(relPath);
        const projectFile = taoProjectFileTuTepCucBo(
          relPath,
          content,
          blob.lastModified ?? Date.now(),
          existingId
        );
        files.push(projectFile);
        handleMap.set(relPath, entry);
      } catch (err) {
        const info = phanTichLoiQuyenTruyCap(err);
        warnings.push(`Bỏ qua ${relPath}: ${info.message}`);
      }
    }
  };

  await walk(rootHandle, '');

  if (truncated) {
    warnings.push(
      `Thư mục có quá nhiều tệp nên tạm dừng ở ${maxFiles} tệp đầu tiên để giữ ứng dụng mượt.`
    );
  }

  files.sort((a, b) => (a.localPath ?? a.name).localeCompare(b.localPath ?? b.name, 'vi'));

  return {
    folderName: rootHandle.name,
    files,
    handleMap,
    skippedDirs,
    skippedBinary,
    skippedTooLarge,
    skippedSystem,
    truncated,
    warnings,
  };
}

/**
 * Ghi nội dung văn bản trực tiếp vào FileSystemFileHandle (tự xin quyền readwrite nếu cần).
 */
export async function ghiTepVaoDia(
  handle: TepCucBoFileHandle,
  content: string
): Promise<void> {
  const granted = await damBaoQuyenTruyCap(handle, 'readwrite');
  if (!granted) {
    const err = new Error('Không được cấp quyền ghi tệp');
    err.name = 'NotAllowedError';
    throw err;
  }
  const writable = await handle.createWritable();
  await writable.write(content);
  await writable.close();
}

/**
 * Tạo (hoặc lấy lại) tệp mới theo đường dẫn tương đối dưới thư mục gốc đang kết nối.
 */
export async function taoHoacLayHandleTep(
  rootHandle: TepCucBoDirHandle,
  relativePath: string
): Promise<TepCucBoFileHandle> {
  const clean = chuanHoaDuongDanTuongDoi(relativePath);
  if (!clean) {
    throw new Error('Đường dẫn tệp không hợp lệ.');
  }
  const parts = clean.split('/');
  const fileName = parts.pop()!;

  let currentDir = rootHandle;
  for (const part of parts) {
    if (typeof currentDir.getDirectoryHandle !== 'function') {
      throw new Error('Thư mục cục bộ hiện tại không hỗ trợ tạo thư mục con.');
    }
    currentDir = await currentDir.getDirectoryHandle(part, { create: true });
  }

  if (typeof currentDir.getFileHandle !== 'function') {
    throw new Error('Thư mục cục bộ hiện tại không hỗ trợ tạo tệp mới.');
  }
  return currentDir.getFileHandle(fileName, { create: true });
}
