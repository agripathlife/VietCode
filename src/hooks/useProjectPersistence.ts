import { useCallback, useEffect, useRef, useState } from 'react';
import type { ThongTinBoNho } from '../components/OverflowMenu';
import { taiMotFileGitHub } from '../github/githubLoader';
import type { PlatformAdapter } from '../platform/types';
import {
  kiemTraVaBaoVeBoNho,
  luuDuAnVaoIndexedDB,
  taiDuAnTuIndexedDB,
  taoBanDoChuKyTep,
} from '../storage/khoDuAn';
import { phanTichLoiQuyenTruyCap } from '../storage/thuMucCucBo';
import type { LogEntry, ProjectFile } from '../types';

interface UseProjectPersistenceParams {
  platform: PlatformAdapter;
  files: ProjectFile[];
  openIds: string[];
  activeId: string;
  activeFile: ProjectFile | null;
  setFiles: React.Dispatch<React.SetStateAction<ProjectFile[]>>;
  setOpenIds: React.Dispatch<React.SetStateAction<string[]>>;
  setActiveId: React.Dispatch<React.SetStateAction<string>>;
  markLocalFileLoaded: (fileId: string, content: string) => void;
  resetLogsWithSystemMessage: (message: string) => void;
  themLog: (level: LogEntry['level'], message: string, vnLine?: number, sourceFile?: string) => void;
}

/**
 * Quản lý khôi phục & tự lưu dự án tăng dần xuống IndexedDB v2, kiểm tra hạn mức bộ nhớ
 * và nạp nội dung tệp lazy theo yêu cầu (cục bộ hoặc GitHub).
 */
export function useProjectPersistence({
  platform,
  files,
  openIds,
  activeId,
  activeFile,
  setFiles,
  setOpenIds,
  setActiveId,
  markLocalFileLoaded,
  resetLogsWithSystemMessage,
  themLog,
}: UseProjectPersistenceParams) {
  const [hydrated, setHydrated] = useState(false);
  const [storageInfo, setStorageInfo] = useState<ThongTinBoNho>({});
  const [loadingFileId, setLoadingFileId] = useState<string | null>(null);
  const [loadFileErrors, setLoadFileErrors] = useState<Map<string, string>>(() => new Map());
  const [retryLoadTick, setRetryLoadTick] = useState(0);
  const savedSignaturesRef = useRef<Map<string, string>>(new Map());

  // Khôi phục dự án từ IndexedDB v2 và kiểm tra hạn mức bộ nhớ bền vững
  useEffect(() => {
    let active = true;
    taiDuAnTuIndexedDB().then((snapshot) => {
      if (!active) return;
      savedSignaturesRef.current = taoBanDoChuKyTep(snapshot.files);
      setFiles(snapshot.files);
      setOpenIds(snapshot.openIds);
      setActiveId(snapshot.activeId);
      setHydrated(true);
      resetLogsWithSystemMessage(
        'VNCODE đã sẵn sàng. Ctrl+Enter / F5 để chạy, Ctrl+P mở nhanh tệp, Ctrl+Shift+F tìm toàn dự án.'
      );
      kiemTraVaBaoVeBoNho().then((quota) => {
        if (!active) return;
        setStorageInfo(quota);
        if (typeof quota.percentUsed === 'number' && quota.percentUsed >= 80) {
          themLog(
            'warn',
            `Bộ nhớ trình duyệt đang dùng khoảng ${quota.percentUsed}% hạn mức. Hãy xuất ZIP sao lưu dự án sớm.`
          );
        }
      });
    });
    return () => {
      active = false;
    };
  }, [resetLogsWithSystemMessage, setActiveId, setFiles, setOpenIds, themLog]);

  // Tự lưu tăng dần xuống IndexedDB v2 (debounce 300ms)
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      luuDuAnVaoIndexedDB(files, openIds, activeId, savedSignaturesRef.current).then((nextSigs) => {
        savedSignaturesRef.current = nextSigs;
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [files, openIds, activeId, hydrated]);

  // Nạp nội dung tệp theo yêu cầu (on-demand) khi người dùng mở 1 tệp lazy (cục bộ hoặc GitHub)
  useEffect(() => {
    if (!activeFile || !activeFile.lazy) {
      setLoadingFileId((prev) => (prev === activeId ? null : prev));
      return;
    }
    if (loadFileErrors.has(activeFile.id)) return;

    const fileId = activeFile.id;
    const localPath = activeFile.localPath;
    const githubMeta = activeFile.githubMeta;
    if (!localPath && !githubMeta) return;

    let cancelled = false;
    const controller = new AbortController();
    setLoadingFileId(fileId);

    const loadPromise = localPath
      ? platform.readFile(localPath)
      : taiMotFileGitHub(githubMeta!, controller.signal);

    loadPromise
      .then((content) => {
        if (cancelled) return;
        setFiles((prev) =>
          prev.map((f) =>
            f.id === fileId
              ? {
                  ...f,
                  content,
                  lazy: false,
                  sizeBytes: f.sizeBytes ?? content.length,
                }
              : f
          )
        );
        if (localPath) {
          markLocalFileLoaded(fileId, content);
        }
        setLoadFileErrors((prev) => {
          if (!prev.has(fileId)) return prev;
          const next = new Map(prev);
          next.delete(fileId);
          return next;
        });
      })
      .catch((err) => {
        if (cancelled || (err instanceof Error && err.name === 'AbortError')) return;
        const msg = localPath
          ? phanTichLoiQuyenTruyCap(err).message
          : err instanceof Error
            ? err.message
            : 'Không tải được nội dung tệp.';
        setLoadFileErrors((prev) => {
          const next = new Map(prev);
          next.set(fileId, msg);
          return next;
        });
        themLog('error', `Không mở được "${activeFile.name}": ${msg}`);
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingFileId((prev) => (prev === fileId ? null : prev));
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeFile, activeId, loadFileErrors, markLocalFileLoaded, platform, retryLoadTick, setFiles, themLog]);

  const retryLoadFile = useCallback((fileId: string) => {
    setLoadFileErrors((prev) => {
      if (!prev.has(fileId)) return prev;
      const next = new Map(prev);
      next.delete(fileId);
      return next;
    });
    setRetryLoadTick((n) => n + 1);
  }, []);

  const refreshStorageInfo = useCallback(() => {
    void kiemTraVaBaoVeBoNho().then((quota) => setStorageInfo(quota));
  }, []);

  return {
    hydrated,
    storageInfo,
    loadingFileId,
    loadFileErrors,
    setLoadFileErrors,
    savedSignaturesRef,
    retryLoadFile,
    refreshStorageInfo,
  };
}
