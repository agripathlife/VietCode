import { del, get, set } from 'idb-keyval';
import JSZip from 'jszip';
import { taoDuAnMau } from '../data/mauDuAn';
import { suyLuanNgonNguTuTenFile } from '../transpiler/transpiler';
import type { ProjectFile } from '../types';

const KHOA_FILES_LEGACY = 'vietcode_pwa_files_v1';
const KHOA_FILE_IDS_V2 = 'vietcode_file_ids_v2';
const TIEN_TO_FILE_V2 = 'vietcode_file_v2:';
const KHOA_OPEN_IDS = 'vietcode_pwa_open_ids_v1';
const KHOA_ACTIVE_ID = 'vietcode_pwa_active_id_v1';

export interface WorkspaceSnapshot {
  files: ProjectFile[];
  openIds: string[];
  activeId: string;
}

export interface StorageDiff {
  toPut: ProjectFile[];
  toDelete: string[];
  nextIds: string[];
}

export interface StorageQuotaInfo {
  usageBytes?: number;
  quotaBytes?: number;
  persisted?: boolean;
  percentUsed?: number;
}

function khoaTep(id: string): string {
  return `${TIEN_TO_FILE_V2}${id}`;
}

/**
 * Băm nhanh chuỗi nội dung (FNV-1a 32-bit) để phát hiện thay đổi kể cả khi độ dài nội dung không đổi.
 */
function bamNoiDungNhe(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

function taoChuKyTep(file: ProjectFile): string {
  const gh = file.githubMeta
    ? `${file.githubMeta.owner}/${file.githubMeta.repo}@${file.githubMeta.branch}:${file.githubMeta.path}`
    : '';
  return [
    file.updatedAt,
    file.folder,
    file.name,
    file.targetLang,
    file.origin ?? '',
    file.universalLang ?? '',
    file.localPath ?? '',
    gh,
    file.lazy ? `lazy:${file.sizeBytes ?? 0}` : `${file.content.length}:${bamNoiDungNhe(file.content)}`,
  ].join('|');
}

/**
 * Tính phần chênh lệch tối thiểu để chỉ ghi xuống IndexedDB những tệp mới hoặc vừa sửa,
 * tránh ghi đè toàn bộ mảng tệp mỗi 300ms khi dự án có nhiều file.
 */
export function taoBangDongBoDuAn(
  prevSignatures: Map<string, string>,
  files: ProjectFile[]
): StorageDiff {
  const toPut: ProjectFile[] = [];
  const seen = new Set<string>();
  const nextIds: string[] = [];

  for (const file of files) {
    seen.add(file.id);
    nextIds.push(file.id);
    const sig = taoChuKyTep(file);
    if (prevSignatures.get(file.id) !== sig) {
      toPut.push(file);
    }
  }

  const toDelete: string[] = [];
  for (const oldId of prevSignatures.keys()) {
    if (!seen.has(oldId)) {
      toDelete.push(oldId);
    }
  }

  return { toPut, toDelete, nextIds };
}

export function taoBanDoChuKyTep(files: ProjectFile[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const file of files) {
    map.set(file.id, taoChuKyTep(file));
  }
  return map;
}

/**
 * Ước tính tổng dung lượng văn bản của các tệp trong dự án (theo byte UTF-8).
 */
export function tinhDungLuongByteDuAn(files: Pick<ProjectFile, 'content'>[]): number {
  const encoder = new TextEncoder();
  let total = 0;
  for (const f of files) {
    total += encoder.encode(f.content).byteLength;
  }
  return total;
}

/**
 * Yêu cầu trình duyệt giữ bền vững IndexedDB (không tự xóa khi ổ đĩa thấp) và trả về thông số dung lượng.
 */
export async function kiemTraVaBaoVeBoNho(): Promise<StorageQuotaInfo> {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return {};
  }
  let persisted: boolean | undefined;
  try {
    if (typeof navigator.storage.persisted === 'function') {
      persisted = await navigator.storage.persisted();
      if (!persisted && typeof navigator.storage.persist === 'function') {
        persisted = await navigator.storage.persist();
      }
    }
  } catch {
    // Một số trình duyệt hoặc iframe chặn persist(), bỏ qua an toàn
  }

  try {
    if (typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      const usageBytes = typeof est.usage === 'number' ? est.usage : undefined;
      const quotaBytes = typeof est.quota === 'number' ? est.quota : undefined;
      const percentUsed =
        usageBytes !== undefined && quotaBytes && quotaBytes > 0
          ? Math.round((usageBytes / quotaBytes) * 100)
          : undefined;
      return { usageBytes, quotaBytes, persisted, percentUsed };
    }
  } catch {
    // Bỏ qua nếu không đọc được estimate
  }

  return { persisted };
}

async function hoanTatSnapshot(savedFiles: ProjectFile[]): Promise<WorkspaceSnapshot> {
  const savedOpenIds = (await get<string[]>(KHOA_OPEN_IDS)) ?? [savedFiles[0].id];
  const validOpenIds = savedOpenIds.filter((id) => savedFiles.some((f) => f.id === id));
  const finalOpenIds = validOpenIds.length > 0 ? validOpenIds : [savedFiles[0].id];

  const savedActive = await get<string>(KHOA_ACTIVE_ID);
  const activeId =
    savedActive && savedFiles.some((f) => f.id === savedActive) ? savedActive : finalOpenIds[0];

  return { files: savedFiles, openIds: finalOpenIds, activeId };
}

/**
 * Nạp toàn bộ dự án từ IndexedDB (ưu tiên schema v2 lưu theo từng tệp;
 * tự động di trú mượt nếu gặp dữ liệu cũ v1). Nếu lần đầu mở app (rỗng) sẽ khởi tạo sẵn mẫu.
 */
export async function taiDuAnTuIndexedDB(): Promise<WorkspaceSnapshot> {
  try {
    const fileIds = await get<string[]>(KHOA_FILE_IDS_V2);
    if (Array.isArray(fileIds)) {
      if (fileIds.length === 0) {
        return { files: [], openIds: [], activeId: '' };
      }
      const loaded = await Promise.all(fileIds.map((id) => get<ProjectFile>(khoaTep(id))));
      const savedFiles = loaded.filter((f): f is ProjectFile => Boolean(f && f.id));
      if (savedFiles.length > 0) {
        return await hoanTatSnapshot(savedFiles);
      }
      return { files: [], openIds: [], activeId: '' };
    }

    // Di trú dữ liệu từ khóa mảng đơn cũ (v1) sang lưu riêng từng tệp (v2)
    const legacyFiles = await get<ProjectFile[]>(KHOA_FILES_LEGACY);
    if (Array.isArray(legacyFiles) && legacyFiles.length > 0) {
      const snapshot = await hoanTatSnapshot(legacyFiles);
      await luuDuAnVaoIndexedDB(snapshot.files, snapshot.openIds, snapshot.activeId);
      await del(KHOA_FILES_LEGACY).catch(() => undefined);
      return snapshot;
    }
  } catch (err) {
    console.warn('Không thể đọc IndexedDB, dùng dữ liệu mẫu:', err);
  }

  const mau = taoDuAnMau();
  await luuDuAnVaoIndexedDB(mau, [mau[0].id], mau[0].id);
  return {
    files: mau,
    openIds: [mau[0].id],
    activeId: mau[0].id,
  };
}

/**
 * Lưu tăng dần (incremental) từng tệp vào IndexedDB theo diff để không ghi đè toàn bộ dự án.
 * Nếu không truyền prevSignatures, sẽ lưu đầy đủ toàn bộ danh sách tệp.
 */
export async function luuDuAnVaoIndexedDB(
  files: ProjectFile[],
  openIds: string[],
  activeId: string,
  prevSignatures?: Map<string, string>
): Promise<Map<string, string>> {
  const nextSignatures = taoBanDoChuKyTep(files);
  try {
    if (prevSignatures) {
      const diff = taoBangDongBoDuAn(prevSignatures, files);
      const ops: Promise<unknown>[] = [
        set(KHOA_OPEN_IDS, openIds),
        set(KHOA_ACTIVE_ID, activeId),
      ];
      if (diff.toPut.length > 0 || diff.toDelete.length > 0 || prevSignatures.size !== files.length) {
        ops.push(set(KHOA_FILE_IDS_V2, diff.nextIds));
      }
      for (const file of diff.toPut) {
        ops.push(set(khoaTep(file.id), file));
      }
      for (const deletedId of diff.toDelete) {
        ops.push(del(khoaTep(deletedId)));
      }
      await Promise.all(ops);
    } else {
      await Promise.all([
        set(KHOA_FILE_IDS_V2, files.map((f) => f.id)),
        set(KHOA_OPEN_IDS, openIds),
        set(KHOA_ACTIVE_ID, activeId),
        ...files.map((f) => set(khoaTep(f.id), f)),
      ]);
    }
  } catch (err) {
    console.warn('Không thể lưu IndexedDB:', err);
  }
  return nextSignatures;
}

/**
 * Xóa sạch toàn bộ tệp của dự án trong IndexedDB và ghi nhận mảng rỗng `[]`
 * để khi tải lại trang không bị tự động khôi phục các tệp mẫu cũ.
 */
export async function xoaSachDuAnTrongIndexedDB(
  prevSignatures?: Map<string, string>
): Promise<Map<string, string>> {
  try {
    const storedIds = await get<string[]>(KHOA_FILE_IDS_V2).catch(() => undefined);
    const idsToDelete = new Set<string>();
    if (prevSignatures) {
      for (const id of prevSignatures.keys()) idsToDelete.add(id);
    }
    if (Array.isArray(storedIds)) {
      for (const id of storedIds) idsToDelete.add(id);
    }

    const ops: Promise<unknown>[] = [
      set(KHOA_FILE_IDS_V2, []),
      set(KHOA_OPEN_IDS, []),
      set(KHOA_ACTIVE_ID, ''),
      del(KHOA_FILES_LEGACY),
    ];
    for (const id of idsToDelete) {
      ops.push(del(khoaTep(id)));
    }
    await Promise.all(ops);
  } catch (err) {
    console.warn('Không thể dọn sạch IndexedDB:', err);
  }
  return new Map();
}

/**
 * Trả về đường dẫn đầy đủ trong cây thư mục ảo.
 */
export function layDuongDanFile(file: Pick<ProjectFile, 'folder' | 'name'>): string {
  const folder = file.folder.trim().replace(/^\/+|\/+$/g, '');
  return folder ? `${folder}/${file.name}` : file.name;
}

export type ChienLuocGopTep = 'overwrite' | 'copy' | 'skip';

export interface KetQuaGopTep {
  nextFiles: ProjectFile[];
  addedCount: number;
  overwrittenCount: number;
  skippedCount: number;
  copiedCount: number;
  firstFocusId: string | null;
}

/**
 * Tìm danh sách đường dẫn đã tồn tại trong dự án khi chuẩn bị nhập thêm tệp.
 */
export function timTepTrungDuongDan(
  existing: Pick<ProjectFile, 'folder' | 'name'>[],
  incoming: Pick<ProjectFile, 'folder' | 'name'>[]
): string[] {
  const existingKeys = new Set(existing.map((f) => layDuongDanFile(f).toLowerCase()));
  const duplicates: string[] = [];
  const seen = new Set<string>();
  for (const file of incoming) {
    const full = layDuongDanFile(file);
    const key = full.toLowerCase();
    if (existingKeys.has(key) && !seen.has(key)) {
      seen.add(key);
      duplicates.push(full);
    }
  }
  return duplicates;
}

function taoTenBanSao(name: string, folder: string, usedKeys: Set<string>): string {
  const dot = name.lastIndexOf('.');
  const hasExt = dot > 0;
  const stem = hasExt ? name.slice(0, dot) : name;
  const ext = hasExt ? name.slice(dot) : '';
  let idx = 1;
  while (idx < 1000) {
    const candidate = `${stem} (${idx})${ext}`;
    const key = layDuongDanFile({ folder, name: candidate }).toLowerCase();
    if (!usedKeys.has(key)) {
      usedKeys.add(key);
      return candidate;
    }
    idx += 1;
  }
  return `${stem}-${Date.now()}${ext}`;
}

/**
 * Gộp danh sách tệp mới vào dự án theo chiến lược chống trùng đường dẫn.
 */
export function gopTepChongTrung(
  existing: ProjectFile[],
  incoming: ProjectFile[],
  strategy: ChienLuocGopTep
): KetQuaGopTep {
  const nextFiles = [...existing];
  const indexByPath = new Map<string, number>();
  const usedKeys = new Set<string>();
  for (let i = 0; i < nextFiles.length; i += 1) {
    const key = layDuongDanFile(nextFiles[i]).toLowerCase();
    indexByPath.set(key, i);
    usedKeys.add(key);
  }

  let addedCount = 0;
  let overwrittenCount = 0;
  let skippedCount = 0;
  let copiedCount = 0;
  let firstFocusId: string | null = null;

  for (const file of incoming) {
    const key = layDuongDanFile(file).toLowerCase();
    const matchIndex = indexByPath.get(key);

    if (matchIndex === undefined) {
      nextFiles.push(file);
      indexByPath.set(key, nextFiles.length - 1);
      usedKeys.add(key);
      addedCount += 1;
      if (!firstFocusId) firstFocusId = file.id;
      continue;
    }

    if (strategy === 'skip') {
      skippedCount += 1;
      continue;
    }

    if (strategy === 'overwrite') {
      const old = nextFiles[matchIndex];
      nextFiles[matchIndex] = { ...file, id: old.id };
      overwrittenCount += 1;
      if (!firstFocusId) firstFocusId = old.id;
      continue;
    }

    // strategy === 'copy'
    const newName = taoTenBanSao(file.name, file.folder, usedKeys);
    const copied: ProjectFile = { ...file, name: newName };
    nextFiles.push(copied);
    indexByPath.set(layDuongDanFile(copied).toLowerCase(), nextFiles.length - 1);
    copiedCount += 1;
    if (!firstFocusId) firstFocusId = copied.id;
  }

  return {
    nextFiles,
    addedCount,
    overwrittenCount,
    skippedCount,
    copiedCount,
    firstFocusId,
  };
}

/**
 * Đóng gói toàn bộ file dự án thành file .zip và tải xuống máy người dùng.
 */
export async function xuatDuAnRaZip(
  files: ProjectFile[],
  tenFileZip = 'vncode-du-an.zip'
): Promise<void> {
  const zip = new JSZip();
  for (const file of files) {
    zip.file(layDuongDanFile(file), file.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = tenFileZip;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const DUOI_NHI_PHAN = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.ico', '.avif',
  '.woff', '.woff2', '.ttf', '.otf', '.eot',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.mp3', '.wav', '.ogg', '.m4a', '.mp4', '.mov', '.avi', '.mkv', '.webm',
  '.zip', '.gz', '.tgz', '.tar', '.7z', '.rar', '.bz2', '.xz',
  '.wasm', '.exe', '.dll', '.so', '.dylib', '.class', '.jar', '.pyc', '.o', '.a', '.obj', '.bin', '.db', '.sqlite',
]);

const GIOI_HAN_BYTE_TEP = 2 * 1024 * 1024; // 2MB mỗi tệp văn bản để bảo vệ IndexedDB

export interface ImportResult {
  files: ProjectFile[];
  skippedBinary: number;
  skippedTooLarge: number;
  skippedSystem: number;
  warnings: string[];
}

function layDuoiFile(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot).toLowerCase() : '';
}

function laDuongDanRac(rawPath: string): boolean {
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const parts = normalized.split('/').filter(Boolean);
  if (parts.length === 0) return true;
  if (parts.some((p) => p === '__MACOSX' || p === '.git' || p === 'node_modules')) return true;
  const base = parts[parts.length - 1];
  return base === '.DS_Store' || base.toLowerCase() === 'thumbs.db';
}

function coByteNull(bytes: Uint8Array): boolean {
  const len = Math.min(bytes.length, 4096);
  for (let i = 0; i < len; i += 1) {
    if (bytes[i] === 0) return true;
  }
  return false;
}

/**
 * Kiểm tra 4 byte đầu có đúng chữ ký tệp ZIP (PK\x03\x04, PK\x05\x06, PK\x07\x08).
 */
export function coChuKyZip(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return false;
  return (
    (bytes[2] === 0x03 && bytes[3] === 0x04) ||
    (bytes[2] === 0x05 && bytes[3] === 0x06) ||
    (bytes[2] === 0x07 && bytes[3] === 0x08)
  );
}

function giaiMaUtf8(bytes: Uint8Array): string {
  const decoder = new TextDecoder('utf-8', { fatal: false });
  return decoder.decode(bytes).replace(/^\uFEFF/, '');
}

/**
 * Giải nén tệp ZIP từ ArrayBuffer/Uint8Array (ổn định trên cả Android Chrome, WebView và Node.js).
 * Tự bỏ qua tệp nhị phân, thư mục hệ thống (__MACOSX, .git, node_modules) và tệp quá 2MB.
 */
export async function nhapDuAnTuZipBuffer(
  buffer: ArrayBuffer | Uint8Array
): Promise<ImportResult> {
  const rawBytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (rawBytes.length === 0) {
    throw new Error('File ZIP bị rỗng (0 byte).');
  }
  if (!coChuKyZip(rawBytes)) {
    throw new Error('Tệp này không phải định dạng ZIP hợp lệ (có thể là RAR/7Z hoặc file bị hỏng).');
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(rawBytes);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Không thể giải nén ZIP (file hỏng hoặc có mật khẩu): ${msg}`);
  }

  const files: ProjectFile[] = [];
  const warnings: string[] = [];
  let skippedBinary = 0;
  let skippedTooLarge = 0;
  let skippedSystem = 0;
  const now = Date.now();

  const entries = Object.values(zip.files);
  for (const entry of entries) {
    if (entry.dir) continue;
    const rawPath = entry.name.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!rawPath || laDuongDanRac(rawPath)) {
      skippedSystem += 1;
      continue;
    }

    const parts = rawPath.split('/').filter(Boolean);
    const name = parts.pop();
    if (!name) continue;
    const folder = parts.join('/');

    if (DUOI_NHI_PHAN.has(layDuoiFile(name))) {
      skippedBinary += 1;
      continue;
    }

    try {
      const bytes = await entry.async('uint8array');
      if (bytes.length > GIOI_HAN_BYTE_TEP) {
        skippedTooLarge += 1;
        continue;
      }
      if (coByteNull(bytes)) {
        skippedBinary += 1;
        continue;
      }

      files.push({
        id: `imp-${now}-${Math.random().toString(36).slice(2, 8)}`,
        name,
        folder,
        content: giaiMaUtf8(bytes),
        targetLang: suyLuanNgonNguTuTenFile(name),
        updatedAt: now,
      });
    } catch (err) {
      warnings.push(`Bỏ qua "${rawPath}": ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return { files, skippedBinary, skippedTooLarge, skippedSystem, warnings };
}

/**
 * Nhập dự án từ đối tượng File (.zip) thông qua ArrayBuffer để tránh lỗi FileReader trên di động.
 */
export async function nhapDuAnTuZip(zipFile: File): Promise<ProjectFile[]> {
  const buf = await zipFile.arrayBuffer();
  const res = await nhapDuAnTuZipBuffer(buf);
  return res.files;
}

/**
 * Nhập linh hoạt một hoặc nhiều tệp từ điện thoại/máy tính:
 * - Nếu là file .zip (theo đuôi hoặc chữ ký PK): giải nén an toàn.
 * - Nếu là tệp văn bản/mã nguồn lẻ (.html, .css, .js, .py, .rs, .c, .cpp, .vn...): đọc trực tiếp UTF-8.
 */
export async function nhapTepTuThietBi(fileList: File[]): Promise<ImportResult> {
  const files: ProjectFile[] = [];
  const warnings: string[] = [];
  let skippedBinary = 0;
  let skippedTooLarge = 0;
  let skippedSystem = 0;
  const now = Date.now();

  for (const file of fileList) {
    const ext = layDuoiFile(file.name);
    let buffer: ArrayBuffer;
    try {
      buffer = await file.arrayBuffer();
    } catch (err) {
      warnings.push(
        `Không đọc được "${file.name}": ${err instanceof Error ? err.message : String(err)}`
      );
      continue;
    }

    const bytes = new Uint8Array(buffer);
    const isZip = ext === '.zip' || coChuKyZip(bytes);

    if (isZip) {
      try {
        const zipRes = await nhapDuAnTuZipBuffer(bytes);
        files.push(...zipRes.files);
        skippedBinary += zipRes.skippedBinary;
        skippedTooLarge += zipRes.skippedTooLarge;
        skippedSystem += zipRes.skippedSystem;
        warnings.push(...zipRes.warnings);
      } catch (err) {
        warnings.push(
          `${file.name}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
      continue;
    }

    if (DUOI_NHI_PHAN.has(ext) || coByteNull(bytes)) {
      skippedBinary += 1;
      continue;
    }
    if (bytes.length > GIOI_HAN_BYTE_TEP) {
      skippedTooLarge += 1;
      continue;
    }

    files.push({
      id: `up-${now}-${Math.random().toString(36).slice(2, 8)}`,
      name: file.name,
      folder: '',
      content: giaiMaUtf8(bytes),
      targetLang: suyLuanNgonNguTuTenFile(file.name),
      updatedAt: now,
    });
  }

  return { files, skippedBinary, skippedTooLarge, skippedSystem, warnings };
}
