import { taoProjectFileTuTepCucBo } from '../storage/thuMucCucBo';
import type { ProjectFile } from '../types';
import {
  chuanHoaDuongDanTep,
  layTenThuMucTuDuongDan,
  phatHienRuntimeTauri,
  tachDuongDanCwd,
} from './detect';
import type {
  CurrentDirectoryInfo,
  OpenedDirectoryResult,
  PlatformAdapter,
  PtyEventHandlers,
  PtySession,
  PtySessionOptions,
  SyncedDirectoryResult,
  TauriFsScanResult,
  TauriInvokeFn,
  TauriListenFn,
  TauriPtyExitPayload,
  TauriPtyOpenResult,
  TauriPtyOutputPayload,
  TauriUnlistenFn,
} from './types';

export interface TauriAdapterDeps {
  invoke?: TauriInvokeFn;
  listen?: TauriListenFn;
  isTauriRuntime?: () => boolean;
}

async function napInvokeMacDinh(): Promise<TauriInvokeFn> {
  const core = await import('@tauri-apps/api/core');
  return core.invoke as TauriInvokeFn;
}

async function napListenMacDinh(): Promise<TauriListenFn> {
  const eventMod = await import('@tauri-apps/api/event');
  return eventMod.listen as TauriListenFn;
}

function chuyenKetQuaQuetSangProjectFiles(
  scan: TauriFsScanResult,
  existingIdsByPath?: ReadonlyMap<string, string>
): ProjectFile[] {
  return scan.entries
    .map((entry) => {
      const cleanPath = chuanHoaDuongDanTep(entry.relativePath);
      if (!cleanPath) return null;
      const file = taoProjectFileTuTepCucBo(
        cleanPath,
        entry.content ?? '',
        entry.lastModified ?? Date.now(),
        existingIdsByPath?.get(cleanPath)
      );
      if (entry.lazy) {
        file.lazy = true;
      }
      if (typeof entry.sizeBytes === 'number') {
        file.sizeBytes = entry.sizeBytes;
      }
      return file;
    })
    .filter((file): file is ProjectFile => file !== null)
    .sort((a, b) => (a.localPath ?? a.name).localeCompare(b.localPath ?? b.name, 'vi'));
}

/**
 * Tạo adapter desktop cho runtime Tauri v2.
 * Sử dụng import động cho @tauri-apps/api để tuyệt đối không làm lỗi bản web tĩnh / GitHub Pages.
 */
export function taoTauriAdapter(deps: TauriAdapterDeps = {}): PlatformAdapter {
  let invokeFn: TauriInvokeFn | null = deps.invoke ?? null;
  let listenFn: TauriListenFn | null = deps.listen ?? null;
  let rootPath: string | null = null;
  let folderName: string | null = null;
  let lastPaths = new Set<string>();
  const unlistenersBySession = new Map<string, TauriUnlistenFn[]>();

  const checkDesktop = deps.isTauriRuntime ?? (() => phatHienRuntimeTauri());

  const getInvoke = async (): Promise<TauriInvokeFn> => {
    if (!invokeFn) invokeFn = await napInvokeMacDinh();
    return invokeFn;
  };

  const getListen = async (): Promise<TauriListenFn> => {
    if (!listenFn) listenFn = await napListenMacDinh();
    return listenFn;
  };

  const cleanupSessionListeners = (sessionId: string) => {
    const list = unlistenersBySession.get(sessionId);
    if (!list) return;
    unlistenersBySession.delete(sessionId);
    for (const unlisten of list) {
      try {
        unlisten();
      } catch {
        // Bỏ qua lỗi hủy đăng ký listener khi cửa sổ đang đóng
      }
    }
  };

  const adapter: PlatformAdapter = {
    kind: 'tauri',

    isDesktop(): boolean {
      return checkDesktop();
    },

    getCurrentDirectory(): CurrentDirectoryInfo | null {
      if (!folderName) return null;
      return { folderName, rootPath };
    },

    disconnectDirectory(): void {
      rootPath = null;
      folderName = null;
      lastPaths.clear();
    },

    async openDirectory(): Promise<OpenedDirectoryResult | null> {
      const invoke = await getInvoke();
      const picked = await invoke<string | null>('fs_open_directory');
      if (!picked) return null;

      const scan = await invoke<TauriFsScanResult>('fs_scan_directory', {
        rootPath: picked,
        lazy: true,
      });
      const files = chuyenKetQuaQuetSangProjectFiles(scan);
      const resolvedName = scan.folderName || layTenThuMucTuDuongDan(scan.rootPath);

      rootPath = scan.rootPath;
      folderName = resolvedName;
      lastPaths = new Set(files.map((f) => f.localPath ?? f.name));

      return {
        folderName: resolvedName,
        rootPath: scan.rootPath,
        files,
        skippedDirs: scan.skippedDirs,
        skippedBinary: scan.skippedBinary,
        skippedTooLarge: scan.skippedTooLarge,
        skippedSystem: scan.skippedSystem,
        truncated: scan.truncated,
        warnings: scan.warnings,
      };
    },

    async readFile(relativePath: string): Promise<string> {
      if (!rootPath) {
        throw new Error('Chưa mở thư mục dự án trên máy tính.');
      }
      const cleanPath = chuanHoaDuongDanTep(relativePath);
      if (!cleanPath) {
        throw new Error('Đường dẫn tệp không hợp lệ.');
      }
      const invoke = await getInvoke();
      return invoke<string>('fs_read_file', {
        rootPath,
        relativePath: cleanPath,
      });
    },

    async writeFile(relativePath: string, content: string): Promise<void> {
      if (!rootPath) {
        throw new Error('Chưa mở thư mục dự án trên máy tính.');
      }
      const cleanPath = chuanHoaDuongDanTep(relativePath);
      if (!cleanPath) {
        throw new Error('Đường dẫn tệp không hợp lệ.');
      }
      const invoke = await getInvoke();
      await invoke<void>('fs_write_file', {
        rootPath,
        relativePath: cleanPath,
        content,
      });
    },

    async deleteFile(relativePath: string): Promise<void> {
      if (!rootPath) {
        throw new Error('Chưa mở thư mục dự án trên máy tính.');
      }
      const cleanPath = chuanHoaDuongDanTep(relativePath);
      if (!cleanPath) {
        throw new Error('Đường dẫn tệp không hợp lệ.');
      }
      const invoke = await getInvoke();
      await invoke<void>('fs_delete_file', {
        rootPath,
        relativePath: cleanPath,
      });
      lastPaths.delete(cleanPath);
    },

    async renameFile(oldRelativePath: string, newRelativePath: string): Promise<void> {
      if (!rootPath) {
        throw new Error('Chưa mở thư mục dự án trên máy tính.');
      }
      const oldClean = chuanHoaDuongDanTep(oldRelativePath);
      const newClean = chuanHoaDuongDanTep(newRelativePath);
      if (!oldClean || !newClean) {
        throw new Error('Đường dẫn tệp cũ hoặc mới không hợp lệ.');
      }
      if (oldClean === newClean) return;
      const invoke = await getInvoke();
      await invoke<void>('fs_rename_file', {
        rootPath,
        oldRelativePath: oldClean,
        newRelativePath: newClean,
      });
      lastPaths.delete(oldClean);
      lastPaths.add(newClean);
    },

    async syncDirectory(
      existingIdsByPath?: ReadonlyMap<string, string>
    ): Promise<SyncedDirectoryResult | null> {
      if (!rootPath) return null;
      const invoke = await getInvoke();
      const scan = await invoke<TauriFsScanResult>('fs_scan_directory', {
        rootPath,
        lazy: true,
      });
      const files = chuyenKetQuaQuetSangProjectFiles(scan, existingIdsByPath);
      const resolvedName = scan.folderName || layTenThuMucTuDuongDan(scan.rootPath);

      const prevPaths = new Set(lastPaths);
      const nextPaths = new Set(files.map((f) => f.localPath ?? f.name));
      rootPath = scan.rootPath;
      folderName = resolvedName;
      lastPaths = nextPaths;

      const addedCount = files.filter((f) => !prevPaths.has(f.localPath ?? f.name)).length;
      let removedCount = 0;
      for (const p of prevPaths) {
        if (!nextPaths.has(p)) removedCount += 1;
      }

      return {
        folderName: resolvedName,
        rootPath: scan.rootPath,
        files,
        skippedDirs: scan.skippedDirs,
        skippedBinary: scan.skippedBinary,
        skippedTooLarge: scan.skippedTooLarge,
        skippedSystem: scan.skippedSystem,
        truncated: scan.truncated,
        warnings: scan.warnings,
        addedCount,
        removedCount,
      };
    },

    supportsPty(): boolean {
      return checkDesktop();
    },

    async spawnPty(
      options: PtySessionOptions = {},
      handlers: PtyEventHandlers = {}
    ): Promise<PtySession> {
      const invoke = await getInvoke();
      const listen = await getListen();

      const cols = Math.max(20, Math.floor(options.cols ?? 80));
      const rows = Math.max(5, Math.floor(options.rows ?? 24));
      const cwd = options.cwd ?? tachDuongDanCwd(rootPath) ?? null;

      const opened = await invoke<TauriPtyOpenResult>('pty_open', {
        cwd,
        cols,
        rows,
      });

      const sessionListeners: TauriUnlistenFn[] = [];
      unlistenersBySession.set(opened.sessionId, sessionListeners);

      const unlistenOutput = await listen<TauriPtyOutputPayload>('pty-output', (event) => {
        if (event.payload?.session_id !== opened.sessionId) return;
        handlers.onOutput?.(event.payload.data);
      });
      sessionListeners.push(unlistenOutput);

      const unlistenExit = await listen<TauriPtyExitPayload>('pty-exit', (event) => {
        if (event.payload?.session_id !== opened.sessionId) return;
        handlers.onExit?.(event.payload.exit_code ?? null);
        cleanupSessionListeners(opened.sessionId);
      });
      sessionListeners.push(unlistenExit);

      return {
        sessionId: opened.sessionId,
        cwd: opened.cwd,
        shell: opened.shell,
        write: (data: string) => adapter.writePty(opened.sessionId, data),
        resize: (nextCols: number, nextRows: number) =>
          adapter.resizePty(opened.sessionId, nextCols, nextRows),
        close: () => adapter.closePty(opened.sessionId),
      };
    },

    async writePty(sessionId: string, data: string): Promise<void> {
      const invoke = await getInvoke();
      await invoke<void>('pty_write', { sessionId, data });
    },

    async resizePty(sessionId: string, cols: number, rows: number): Promise<void> {
      const invoke = await getInvoke();
      await invoke<void>('pty_resize', {
        sessionId,
        cols: Math.max(20, Math.floor(cols)),
        rows: Math.max(5, Math.floor(rows)),
      });
    },

    async closePty(sessionId: string): Promise<void> {
      cleanupSessionListeners(sessionId);
      const invoke = await getInvoke();
      await invoke<void>('pty_close', { sessionId });
    },
  };

  return adapter;
}

export const tauriAdapter: PlatformAdapter = taoTauriAdapter();
