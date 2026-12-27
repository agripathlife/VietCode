import { useCallback, useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import type { PlatformAdapter } from '../platform';
import {
  bamNoiDungCucBo,
  chuyenDoiDeLuuRaDia,
  ghepDuongDanTuongDoi,
  hoTroMoThuMucCucBo,
  phanTichLoiQuyenTruyCap,
  tinhTapTepChuaLuu,
} from '../storage/thuMucCucBo';
import type { LogEntry, ProjectFile } from '../types';

interface UseLocalWorkspaceOptions {
  platform: PlatformAdapter;
  files: ProjectFile[];
  activeFile: ProjectFile | null;
  setFiles: Dispatch<SetStateAction<ProjectFile[]>>;
  setOpenIds: Dispatch<SetStateAction<string[]>>;
  setActiveId: Dispatch<SetStateAction<string>>;
  onAfterOpenFile: () => void;
  onAfterClearPreview: () => void;
  onOpenTerminal: () => void;
  themLog: (level: LogEntry['level'], message: string) => void;
}

/**
 * Gom toàn bộ logic làm việc với thư mục cục bộ (mở, lưu, đồng bộ lại, đổi tên/xóa trên đĩa
 * và ngắt kết nối về IndexedDB) cho cả bản Web (File System Access API) lẫn Tauri v2 desktop.
 */
export function useLocalWorkspace({
  platform,
  files,
  activeFile,
  setFiles,
  setOpenIds,
  setActiveId,
  onAfterOpenFile,
  onAfterClearPreview,
  onOpenTerminal,
  themLog,
}: UseLocalWorkspaceOptions) {
  const isTauriDesktop = platform.isDesktop();

  const [localFolderName, setLocalFolderName] = useState<string | null>(null);
  const [localFolderRoot, setLocalFolderRoot] = useState<string | null>(null);
  const [localDiskSignatures, setLocalDiskSignatures] = useState<Map<string, string>>(
    () => new Map()
  );
  const [isSyncingLocal, setIsSyncingLocal] = useState(false);
  const [isSavingLocal, setIsSavingLocal] = useState(false);
  const [syncConfirmOpen, setSyncConfirmOpen] = useState(false);

  const dirtyFileIds = useMemo(() => {
    if (!localFolderName) return new Set<string>();
    return tinhTapTepChuaLuu(files, localDiskSignatures);
  }, [files, localDiskSignatures, localFolderName]);

  const resetLocalWorkspaceState = useCallback(() => {
    platform.disconnectDirectory();
    setLocalFolderName(null);
    setLocalFolderRoot(null);
    setLocalDiskSignatures(new Map());
    setSyncConfirmOpen(false);
  }, [platform]);

  const handleOpenLocalFolder = useCallback(async () => {
    if (!isTauriDesktop && !hoTroMoThuMucCucBo()) {
      themLog(
        'warn',
        'Trình duyệt hiện tại không hỗ trợ mở thư mục trực tiếp (File System Access API). Hãy dùng Chrome/Edge trên máy tính hoặc nạp bằng nút Tải tệp / ZIP.'
      );
      onOpenTerminal();
      return;
    }

    try {
      setIsSyncingLocal(true);
      const scanned = await platform.openDirectory();
      if (!scanned) return;

      const nextSigs = new Map<string, string>();
      for (const f of scanned.files) {
        if (!f.lazy) {
          nextSigs.set(f.id, bamNoiDungCucBo(f.content));
        }
      }

      setLocalFolderName(scanned.folderName);
      setLocalFolderRoot(scanned.rootPath);
      setLocalDiskSignatures(nextSigs);
      setFiles(scanned.files);

      const firstFile =
        scanned.files.find((f) => f.name.toLowerCase() === 'index.html') ??
        scanned.files.find((f) => f.origin === 'universal' && f.universalLang) ??
        scanned.files[0];

      if (firstFile) {
        setOpenIds([firstFile.id]);
        setActiveId(firstFile.id);
        onAfterOpenFile();
      } else {
        setOpenIds([]);
        setActiveId('');
      }
      onAfterClearPreview();

      const skippedParts: string[] = [];
      if (scanned.skippedDirs > 0) skippedParts.push(`${scanned.skippedDirs} thư mục bỏ qua`);
      if (scanned.skippedBinary > 0) skippedParts.push(`${scanned.skippedBinary} tệp nhị phân/ảnh`);
      if (scanned.skippedTooLarge > 0) skippedParts.push(`${scanned.skippedTooLarge} tệp >2MB`);
      if (scanned.skippedSystem > 0) skippedParts.push(`${scanned.skippedSystem} tệp hệ thống/.gitignore`);
      const skippedNote = skippedParts.length > 0 ? ` (đã bỏ qua ${skippedParts.join(', ')})` : '';
      const modeHint = isTauriDesktop
        ? 'Mở tệp nào sẽ đọc tệp đó để tránh đơ máy. Terminal thật (PTY) đã sẵn sàng — Ctrl+S tự chuyển mã gốc và ghi xuống đĩa.'
        : 'Mở tệp nào sẽ đọc tệp đó để tránh đơ máy. Nhấn Ctrl+S để ghi trực tiếp ra ổ đĩa.';
      themLog(
        'system',
        `Đã gắn thư mục cục bộ "${scanned.folderName}" với ${scanned.files.length} tệp${skippedNote}. ${modeHint}`
      );
      for (const w of scanned.warnings) {
        themLog('warn', w);
      }
    } catch (err) {
      const info = phanTichLoiQuyenTruyCap(err);
      if (info.code === 'cancelled') return;
      themLog('error', info.message);
      onOpenTerminal();
    } finally {
      setIsSyncingLocal(false);
    }
  }, [
    isTauriDesktop,
    onAfterClearPreview,
    onAfterOpenFile,
    onOpenTerminal,
    platform,
    setActiveId,
    setFiles,
    setOpenIds,
    themLog,
  ]);

  const ghiMotTepRaDia = useCallback(
    async (file: ProjectFile): Promise<{ saved: boolean; path: string; sig?: string }> => {
      if (!platform.getCurrentDirectory()) return { saved: false, path: '' };

      const relPath = file.localPath || ghepDuongDanTuongDoi(file.folder, file.name);
      if (!relPath) return { saved: false, path: '' };

      // Luôn chuyển mã về mã gốc chuẩn (tiếng Anh) trước khi ghi đè ra ổ đĩa
      // để terminal cục bộ (cargo run, rustc, python, node, go run, ./gradlew) chạy đúng.
      const contentToWrite = chuyenDoiDeLuuRaDia(file);
      await platform.writeFile(relPath, contentToWrite);
      return { saved: true, path: relPath, sig: bamNoiDungCucBo(contentToWrite) };
    },
    [platform]
  );

  const handleSaveActiveToDisk = useCallback(async () => {
    if (!platform.getCurrentDirectory() || !activeFile) return;
    if (activeFile.lazy) {
      themLog('warn', `Tệp "${activeFile.name}" chưa đọc nội dung từ đĩa nên bỏ qua thao tác lưu.`);
      return;
    }
    setIsSavingLocal(true);
    try {
      const result = await ghiMotTepRaDia(activeFile);
      if (!result.saved || !result.sig) return;

      if (!activeFile.localPath) {
        setFiles((prev) =>
          prev.map((f) => (f.id === activeFile.id ? { ...f, localPath: result.path } : f))
        );
      }
      setLocalDiskSignatures((prev) => {
        const next = new Map(prev);
        next.set(activeFile.id, result.sig!);
        return next;
      });
      themLog('system', `Đã lưu "${result.path}" ra thư mục cục bộ.`);
    } catch (err) {
      const info = phanTichLoiQuyenTruyCap(err);
      themLog('error', `Không lưu được "${activeFile.name}": ${info.message}`);
      onOpenTerminal();
    } finally {
      setIsSavingLocal(false);
    }
  }, [activeFile, ghiMotTepRaDia, onOpenTerminal, platform, setFiles, themLog]);

  const handleSaveAllLocal = useCallback(async () => {
    if (!platform.getCurrentDirectory()) return;
    const targets = files.filter((f) => !f.lazy && dirtyFileIds.has(f.id));
    if (targets.length === 0) return;

    setIsSavingLocal(true);
    const updatedSigs = new Map(localDiskSignatures);
    const addedPaths = new Map<string, string>();
    let okCount = 0;
    let failCount = 0;

    try {
      for (const file of targets) {
        try {
          const result = await ghiMotTepRaDia(file);
          if (result.saved && result.sig) {
            updatedSigs.set(file.id, result.sig);
            if (!file.localPath) addedPaths.set(file.id, result.path);
            okCount += 1;
          }
        } catch (err) {
          failCount += 1;
          const info = phanTichLoiQuyenTruyCap(err);
          themLog('error', `Lỗi lưu "${file.name}": ${info.message}`);
        }
      }
      setLocalDiskSignatures(updatedSigs);
      if (addedPaths.size > 0) {
        setFiles((prev) =>
          prev.map((f) =>
            addedPaths.has(f.id) ? { ...f, localPath: addedPaths.get(f.id) } : f
          )
        );
      }
      themLog(
        failCount > 0 ? 'warn' : 'system',
        `Đã lưu ${okCount}/${targets.length} tệp ra thư mục cục bộ${failCount > 0 ? ` (${failCount} lỗi)` : ''}.`
      );
    } finally {
      setIsSavingLocal(false);
    }
  }, [dirtyFileIds, files, ghiMotTepRaDia, localDiskSignatures, platform, setFiles, themLog]);

  const performSyncLocalFolder = useCallback(async () => {
    if (!platform.getCurrentDirectory()) return;
    setSyncConfirmOpen(false);
    setIsSyncingLocal(true);
    try {
      const existingIdsByPath = new Map<string, string>();
      for (const f of files) {
        if (f.localPath) existingIdsByPath.set(f.localPath, f.id);
      }
      const scanned = await platform.syncDirectory(existingIdsByPath);
      if (!scanned) return;

      const nextSigs = new Map<string, string>();
      for (const f of scanned.files) {
        if (!f.lazy) {
          nextSigs.set(f.id, bamNoiDungCucBo(f.content));
        }
      }

      const nextIds = new Set(scanned.files.map((f) => f.id));

      setLocalFolderRoot(scanned.rootPath);
      setLocalDiskSignatures(nextSigs);
      setFiles(scanned.files);
      setOpenIds((prev) => prev.filter((id) => nextIds.has(id)));
      setActiveId((prev) => (nextIds.has(prev) ? prev : scanned.files[0]?.id ?? ''));
      onAfterClearPreview();

      themLog(
        'system',
        `Đã đồng bộ lại "${scanned.folderName}": ${scanned.files.length} tệp (+${scanned.addedCount} mới, -${scanned.removedCount} đã xóa).`
      );
      for (const w of scanned.warnings) {
        themLog('warn', w);
      }
    } catch (err) {
      const info = phanTichLoiQuyenTruyCap(err);
      themLog('error', `Không đồng bộ được thư mục: ${info.message}`);
      onOpenTerminal();
    } finally {
      setIsSyncingLocal(false);
    }
  }, [files, onAfterClearPreview, onOpenTerminal, platform, setActiveId, setFiles, setOpenIds, themLog]);

  const handleRequestSyncLocalFolder = useCallback(() => {
    if (!platform.getCurrentDirectory()) return;
    if (dirtyFileIds.size > 0) {
      setSyncConfirmOpen(true);
      return;
    }
    void performSyncLocalFolder();
  }, [dirtyFileIds.size, performSyncLocalFolder, platform]);

  const handleDisconnectLocalFolder = useCallback(() => {
    const oldName = localFolderName;
    resetLocalWorkspaceState();
    setFiles((prev) => prev.map((f) => (f.localPath ? { ...f, localPath: undefined } : f)));
    themLog(
      'system',
      `Đã ngắt kết nối thư mục "${oldName ?? ''}". Các tệp hiện tại vẫn an toàn trong IndexedDB.`
    );
  }, [localFolderName, resetLocalWorkspaceState, setFiles, themLog]);

  const syncRenameOnDisk = useCallback(
    async (file: ProjectFile, newName: string): Promise<string | undefined> => {
      if (!platform.getCurrentDirectory() || !file.localPath) return undefined;
      const nextRelPath = ghepDuongDanTuongDoi(file.folder, newName);
      if (!nextRelPath || nextRelPath === file.localPath) return file.localPath;
      await platform.renameFile(file.localPath, nextRelPath);
      return nextRelPath;
    },
    [platform]
  );

  const syncDeleteOnDisk = useCallback(
    async (file: ProjectFile): Promise<boolean> => {
      if (!platform.getCurrentDirectory() || !file.localPath) return false;
      await platform.deleteFile(file.localPath);
      setLocalDiskSignatures((prev) => {
        if (!prev.has(file.id)) return prev;
        const next = new Map(prev);
        next.delete(file.id);
        return next;
      });
      return true;
    },
    [platform]
  );

  const markLocalFileLoaded = useCallback((fileId: string, content: string) => {
    setLocalDiskSignatures((prev) => {
      const next = new Map(prev);
      next.set(fileId, bamNoiDungCucBo(content));
      return next;
    });
  }, []);

  return {
    localFolderName,
    localFolderRoot,
    dirtyFileIds,
    isSyncingLocal,
    isSavingLocal,
    syncConfirmOpen,
    setSyncConfirmOpen,
    resetLocalWorkspaceState,
    markLocalFileLoaded,
    handleOpenLocalFolder,
    handleSaveActiveToDisk,
    handleSaveAllLocal,
    performSyncLocalFolder,
    handleRequestSyncLocalFolder,
    handleDisconnectLocalFolder,
    syncRenameOnDisk,
    syncDeleteOnDisk,
  };
}
