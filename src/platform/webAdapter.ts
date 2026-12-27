import {
  chonThuMucCucBo,
  doiTenTepTrenDia,
  ghiTepVaoDia,
  GIOI_HAN_BYTE_TEP_CUC_BO,
  hoTroMoThuMucCucBo,
  KhoHandleTep,
  laNoiDungNhiPhan,
  phanTichLoiQuyenTruyCap,
  quetThuMucCucBo,
  taoHoacLayHandleTep,
  xoaTepTrenDia,
  type TepCucBoDirHandle,
} from '../storage/thuMucCucBo';
import { chuanHoaDuongDanTep } from './detect';
import type {
  CurrentDirectoryInfo,
  OpenedDirectoryResult,
  PlatformAdapter,
  PtyEventHandlers,
  PtySession,
  PtySessionOptions,
  SyncedDirectoryResult,
} from './types';

const LOI_KHONG_HO_TRO_PTY =
  'Terminal cục bộ thật (PTY) chỉ khả dụng trên ứng dụng desktop VNCODE (Tauri v2). Bản web/PWA vẫn dùng đầy đủ bảng log, Live Preview và Pyodide.';

export interface WebAdapterState {
  dirHandle: TepCucBoDirHandle | null;
  folderName: string | null;
  handles: KhoHandleTep;
  lastPaths: Set<string>;
}

/**
 * Tạo adapter mặc định cho bản web tĩnh / PWA / GitHub Pages.
 * Giữ nguyên luồng File System Access API (showDirectoryPicker), IndexedDB, Bridge và Pyodide.
 */
export function taoWebAdapter(initialState?: Partial<WebAdapterState>): PlatformAdapter {
  const state: WebAdapterState = {
    dirHandle: initialState?.dirHandle ?? null,
    folderName: initialState?.folderName ?? null,
    handles: initialState?.handles ?? new KhoHandleTep(),
    lastPaths: initialState?.lastPaths ?? new Set<string>(),
  };

  return {
    kind: 'web',

    isDesktop(): boolean {
      return false;
    },

    getCurrentDirectory(): CurrentDirectoryInfo | null {
      if (!state.folderName) return null;
      return { folderName: state.folderName, rootPath: null };
    },

    disconnectDirectory(): void {
      state.dirHandle = null;
      state.folderName = null;
      state.handles.clear();
      state.lastPaths.clear();
    },

    async openDirectory(): Promise<OpenedDirectoryResult | null> {
      if (!hoTroMoThuMucCucBo()) {
        const err = new Error('Trình duyệt không hỗ trợ showDirectoryPicker');
        err.name = 'TypeError';
        throw err;
      }

      try {
        const dirHandle = await chonThuMucCucBo();
        const scanned = await quetThuMucCucBo(dirHandle, { lazy: true });
        state.dirHandle = dirHandle;
        state.folderName = scanned.folderName;
        state.handles.replaceAll(scanned.handleMap);
        state.lastPaths = new Set(scanned.files.map((f) => f.localPath ?? f.name));

        return {
          folderName: scanned.folderName,
          rootPath: null,
          files: scanned.files,
          skippedDirs: scanned.skippedDirs,
          skippedBinary: scanned.skippedBinary,
          skippedTooLarge: scanned.skippedTooLarge,
          skippedSystem: scanned.skippedSystem,
          truncated: scanned.truncated,
          warnings: scanned.warnings,
        };
      } catch (err) {
        const info = phanTichLoiQuyenTruyCap(err);
        if (info.code === 'cancelled') return null;
        throw err;
      }
    },

    async readFile(relativePath: string): Promise<string> {
      const cleanPath = chuanHoaDuongDanTep(relativePath);
      if (!cleanPath) {
        throw new Error('Đường dẫn tệp không hợp lệ.');
      }
      const handle = state.handles.get(cleanPath);
      if (!handle) {
        const err = new Error(`Không tìm thấy tệp "${cleanPath}" trong thư mục đang mở.`);
        err.name = 'NotFoundError';
        throw err;
      }
      const file = await handle.getFile();
      if (file.size > GIOI_HAN_BYTE_TEP_CUC_BO) {
        throw new Error(
          `Tệp "${cleanPath}" lớn hơn 2 MB (${Math.round(file.size / 1024)} KB) nên tạm từ chối mở để tránh đơ trình duyệt.`
        );
      }
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      if (laNoiDungNhiPhan(bytes)) {
        throw new Error(`Tệp "${cleanPath}" là tệp nhị phân, không thể mở dưới dạng văn bản.`);
      }
      return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    },

    async writeFile(relativePath: string, content: string): Promise<void> {
      if (!state.dirHandle) {
        throw new Error('Chưa gắn thư mục cục bộ nào để ghi tệp.');
      }
      const cleanPath = chuanHoaDuongDanTep(relativePath);
      if (!cleanPath) {
        throw new Error('Đường dẫn tệp không hợp lệ.');
      }
      let handle = state.handles.get(cleanPath);
      if (!handle) {
        handle = await taoHoacLayHandleTep(state.dirHandle, cleanPath);
        state.handles.set(cleanPath, handle);
      }
      await ghiTepVaoDia(handle, content);
    },

    async deleteFile(relativePath: string): Promise<void> {
      if (!state.dirHandle) {
        throw new Error('Chưa gắn thư mục cục bộ nào để xóa tệp.');
      }
      const cleanPath = chuanHoaDuongDanTep(relativePath);
      if (!cleanPath) {
        throw new Error('Đường dẫn tệp không hợp lệ.');
      }
      await xoaTepTrenDia(state.dirHandle, cleanPath);
      state.handles.delete(cleanPath);
      state.lastPaths.delete(cleanPath);
    },

    async renameFile(oldRelativePath: string, newRelativePath: string): Promise<void> {
      if (!state.dirHandle) {
        throw new Error('Chưa gắn thư mục cục bộ nào để đổi tên tệp.');
      }
      const oldClean = chuanHoaDuongDanTep(oldRelativePath);
      const newClean = chuanHoaDuongDanTep(newRelativePath);
      if (!oldClean || !newClean) {
        throw new Error('Đường dẫn tệp cũ hoặc mới không hợp lệ.');
      }
      if (oldClean === newClean) return;
      const nextHandle = await doiTenTepTrenDia(
        state.dirHandle,
        oldClean,
        newClean,
        state.handles.get(oldClean)
      );
      state.handles.delete(oldClean);
      state.handles.set(newClean, nextHandle);
      state.lastPaths.delete(oldClean);
      state.lastPaths.add(newClean);
    },

    async syncDirectory(
      existingIdsByPath?: ReadonlyMap<string, string>
    ): Promise<SyncedDirectoryResult | null> {
      if (!state.dirHandle) return null;
      const scanned = await quetThuMucCucBo(state.dirHandle, { existingIdsByPath, lazy: true });
      const prevPaths = new Set(state.lastPaths);
      const nextPaths = new Set(scanned.files.map((f) => f.localPath ?? f.name));

      state.folderName = scanned.folderName;
      state.handles.replaceAll(scanned.handleMap);
      state.lastPaths = nextPaths;

      const addedCount = scanned.files.filter((f) => !prevPaths.has(f.localPath ?? f.name)).length;
      let removedCount = 0;
      for (const p of prevPaths) {
        if (!nextPaths.has(p)) removedCount += 1;
      }

      return {
        folderName: scanned.folderName,
        rootPath: null,
        files: scanned.files,
        skippedDirs: scanned.skippedDirs,
        skippedBinary: scanned.skippedBinary,
        skippedTooLarge: scanned.skippedTooLarge,
        skippedSystem: scanned.skippedSystem,
        truncated: scanned.truncated,
        warnings: scanned.warnings,
        addedCount,
        removedCount,
      };
    },

    supportsPty(): boolean {
      return false;
    },

    async spawnPty(_options?: PtySessionOptions, _handlers?: PtyEventHandlers): Promise<PtySession> {
      throw new Error(LOI_KHONG_HO_TRO_PTY);
    },

    async writePty(_sessionId: string, _data: string): Promise<void> {
      throw new Error(LOI_KHONG_HO_TRO_PTY);
    },

    async resizePty(_sessionId: string, _cols: number, _rows: number): Promise<void> {
      throw new Error(LOI_KHONG_HO_TRO_PTY);
    },

    async closePty(_sessionId: string): Promise<void> {
      throw new Error(LOI_KHONG_HO_TRO_PTY);
    },
  };
}

export const webAdapter: PlatformAdapter = taoWebAdapter();
