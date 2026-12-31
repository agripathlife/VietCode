import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronUp,
  Code,
  Code2,
  Eye,
  FolderOpen,
  Maximize2,
  Search,
  TerminalSquare,
} from 'lucide-react';
import { AppModals, type PendingImportState } from './components/AppModals';
import { ActivityRail, type SidebarTab } from './components/ActivityRail';
import { CliRuntimeBanner } from './components/CliRuntimeBanner';
import { EditorPane, type EditorPaneHandle, type EditorSubTab } from './components/EditorPane';
import { ExplorerPanel } from './components/ExplorerPanel';
import { FileTabBar } from './components/FileTabBar';
import { GlobalSearchPanel } from './components/GlobalSearchPanel';
import { PreviewPane } from './components/PreviewPane';
import type { LoadSamplesOptions } from './components/SampleLibraryModal';
import { TerminalPanel } from './components/TerminalPanel';
import { TopBar } from './components/TopBar';
import { TuDienPanel } from './components/TuDienPanel';
import { chuanHoaKhoaTepMau } from './data/danhMucMau';
import { useGlobalShortcuts } from './hooks/useGlobalShortcuts';
import { useLocalWorkspace } from './hooks/useLocalWorkspace';
import { useProjectPersistence } from './hooks/useProjectPersistence';
import { useRuntimeRunner } from './hooks/useRuntimeRunner';
import { useSplitResize } from './hooks/useSplitResize';
import { useTerminalLog } from './hooks/useTerminalLog';
import { coPackTrucQuan, tachDanhSachPackTuMa } from './packs/packRegistry';
import { getPlatformAdapter } from './platform';
import { timTepHtmlChu } from './runtime/ghepDuAnWeb';
import {
  gopTepChongTrung,
  nhapTepTuThietBi,
  timTepTrungDuongDan,
  xoaSachDuAnTrongIndexedDB,
  xuatDuAnRaZip,
  type ChienLuocGopTep,
} from './storage/khoDuAn';
import { phanTichLoiQuyenTruyCap } from './storage/thuMucCucBo';
import { chuyenHtmlCssThongMinh } from './transpiler/htmlCssTranspiler';
import { suyLuanNgonNguTuTenFile, transpileVietnamese } from './transpiler/transpiler';
import {
  chuyenSangTiengViet,
  chuyenVeMaGoc,
  layProfileNgonNgu,
  nenBoQuaDichTuDong,
  nhanDienNgonNguTuTenFile,
} from './transpiler/universal/universalEngine';
import type { CodeViewMode, IdentifierMode, ProjectFile, TargetLang } from './types';
import { xacDinhNhomBoCuc, type CheDoTerminal } from './utils/boCuc';

type MobileView = 'files' | 'search' | 'dictionary' | 'editor' | 'preview' | 'code' | 'terminal';

export default function App() {
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [activeId, setActiveId] = useState<string>('');

  const [identifierMode, setIdentifierMode] = useState<IdentifierMode>('khong_dau');
  const [codeViewMode, setCodeViewMode] = useState<CodeViewMode>('vi');

  // Thanh icon trái (desktop): mặc định thu gọn theo lựa chọn của người dùng
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('explorer');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchFocusTrigger, setSearchFocusTrigger] = useState(0);

  // Tab phụ bên trong khung Soạn thảo trên desktop: Soạn thảo | Mã đích
  const [editorSubTab, setEditorSubTab] = useState<EditorSubTab>('edit');

  // Trạng thái Terminal tách riêng theo chế độ Web (mặc định thu gọn) và CLI (mặc định mở song song)
  const [webTerminalState, setWebTerminalState] = useState<CheDoTerminal>('collapsed');
  const [cliTerminalState, setCliTerminalState] = useState<CheDoTerminal>('open');

  // Mobile view & modals
  const [mobileView, setMobileView] = useState<MobileView>('editor');
  const [githubModalOpen, setGithubModalOpen] = useState(false);
  const [sampleLibraryOpen, setSampleLibraryOpen] = useState(false);
  const [urlModalOpen, setUrlModalOpen] = useState(false);
  const [quickOpenOpen, setQuickOpenOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<PendingImportState | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ProjectFile | null>(null);
  const [clearProjectConfirmOpen, setClearProjectConfirmOpen] = useState(false);

  // Lớp nền tảng: tự nhận diện Web/PWA (mặc định) hoặc Tauri v2 Desktop (PTY thật)
  const platform = useMemo(() => getPlatformAdapter(), []);
  const isTauriDesktop = platform.isDesktop();
  const supportsPty = platform.supportsPty();

  const clearPreviewRef = useRef<() => void>(() => {});
  const editorRef = useRef<EditorPaneHandle>(null);
  const mainRowRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);

  const activeFile = useMemo(
    () => files.find((f) => f.id === activeId) ?? null,
    [files, activeId]
  );

  const isUniversalFile = Boolean(activeFile?.origin === 'universal' && activeFile.universalLang);
  const targetLang: TargetLang = activeFile?.targetLang ?? 'javascript';
  const activePackIds = useMemo(
    () => (activeFile && !activeFile.lazy ? tachDanhSachPackTuMa(activeFile.content) : []),
    [activeFile]
  );
  const isVisualPackMode = coPackTrucQuan(activePackIds);
  const linkedHostHtml = useMemo(
    () => (activeFile && !activeFile.lazy ? timTepHtmlChu(activeFile, files) : undefined),
    [activeFile, files]
  );
  const layoutMode = xacDinhNhomBoCuc(targetLang, activeFile?.universalLang);
  const isWebMode = layoutMode === 'web' || isVisualPackMode || Boolean(linkedHostHtml);
  const currentTerminalState = isWebMode ? webTerminalState : cliTerminalState;
  const setCurrentTerminalState = isWebMode ? setWebTerminalState : setCliTerminalState;

  const {
    layoutSizes,
    setLayoutSizes,
    startResizeSidebar,
    startResizeRightPane,
    startResizeTerminal,
  } = useSplitResize({ isWebMode, sidebarOpen, mainRowRef, workspaceRef });

  const isExternalRuntime =
    isUniversalFile && activeFile?.universalLang
      ? layProfileNgonNgu(activeFile.universalLang).runtime === 'external'
      : targetLang === 'rust' || targetLang === 'c' || targetLang === 'cpp';

  // Theo dõi breakpoint desktop (>= 1024px) để chỉ mount đúng 1 khung Preview/Sandbox duy nhất
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const isTerminalVisible = isDesktop
    ? currentTerminalState !== 'collapsed'
    : mobileView === 'terminal';
  const {
    logs,
    unreadBadge,
    badgePulseKey,
    badgeText,
    themLog,
    resetLogsWithSystemMessage,
    clearLogs,
  } = useTerminalLog(isTerminalVisible);

  const handleAfterOpenLocalFile = useCallback(() => {
    setCodeViewMode('vi');
    setEditorSubTab('edit');
    setMobileView('editor');
  }, []);

  const handleAfterClearPreview = useCallback(() => {
    clearPreviewRef.current();
  }, []);

  const handleOpenTerminalPane = useCallback(() => {
    setWebTerminalState('open');
    setCliTerminalState('open');
  }, []);

  const {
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
  } = useLocalWorkspace({
    platform,
    files,
    activeFile,
    setFiles,
    setOpenIds,
    setActiveId,
    onAfterOpenFile: handleAfterOpenLocalFile,
    onAfterClearPreview: handleAfterClearPreview,
    onOpenTerminal: handleOpenTerminalPane,
    themLog,
  });

  const {
    storageInfo,
    loadingFileId,
    loadFileErrors,
    savedSignaturesRef,
    retryLoadFile,
    refreshStorageInfo,
  } = useProjectPersistence({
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
  });

  const rawActiveContent = activeFile?.content ?? '';
  const [debouncedPreviewContent, setDebouncedPreviewContent] = useState(rawActiveContent);

  // Tệp nhỏ (< 1500 ký tự) chuyển mã tức thì; tệp lớn debounce 180ms để gõ mượt
  useEffect(() => {
    if (rawActiveContent.length <= 1500) {
      setDebouncedPreviewContent(rawActiveContent);
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedPreviewContent(rawActiveContent);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [rawActiveContent]);

  const previewSourceContent =
    rawActiveContent.length <= 1500 ? rawActiveContent : debouncedPreviewContent;

  const translateGuard = useMemo(() => {
    if (!activeFile || activeFile.lazy) return { skip: false as const };
    return nenBoQuaDichTuDong(activeFile.content);
  }, [activeFile]);

  const skipTranslateNotice = useMemo(() => {
    if (!activeFile || !translateGuard.skip) return null;
    const sizeKb = Math.max(1, Math.round((activeFile.sizeBytes ?? activeFile.content.length) / 1024));
    if (translateGuard.reason === 'minified_line') {
      return `Tệp có dòng rất dài/mã nén (~${sizeKb} KB) — tự động hiển thị mã gốc và tắt word-wrap/lint để tránh đơ trình duyệt.`;
    }
    if (translateGuard.reason === 'too_many_lines') {
      return `Tệp có hơn 3.000 dòng (~${sizeKb} KB) — tự động hiển thị mã gốc và tắt dịch 2 chiều để giữ trình soạn thảo mượt.`;
    }
    return `Tệp lớn (~${sizeKb} KB) — tự động hiển thị mã gốc và tắt dịch 2 chiều để tránh đơ trình duyệt.`;
  }, [activeFile, translateGuard]);

  const universalVi = useMemo(() => {
    if (!isUniversalFile || !activeFile?.universalLang || activeFile.lazy || translateGuard.skip) {
      return null;
    }
    return chuyenSangTiengViet(activeFile.content, activeFile.universalLang);
  }, [
    isUniversalFile,
    activeFile?.content,
    activeFile?.universalLang,
    activeFile?.lazy,
    translateGuard.skip,
  ]);

  const editorDisplayValue = useMemo(() => {
    if (!activeFile || activeFile.lazy) return '';
    if (isUniversalFile && codeViewMode === 'vi' && universalVi) {
      return universalVi.code;
    }
    return activeFile.content;
  }, [activeFile, isUniversalFile, codeViewMode, universalVi]);

  const companionCode = useMemo(() => {
    if (!activeFile || !isUniversalFile || activeFile.lazy) return '';
    return codeViewMode === 'vi' ? activeFile.content : universalVi?.code ?? activeFile.content;
  }, [activeFile, isUniversalFile, codeViewMode, universalVi]);

  const transpiled = useMemo(
    () =>
      isUniversalFile || translateGuard.skip || activeFile?.lazy
        ? {
            code: activeFile?.content ?? '',
            targetLang,
            identifierMode,
            lineMap: [],
            replacedKeywords: universalVi?.replacedCount ?? 0,
            normalizedIdentifiers: 0,
            warnings: [],
          }
        : transpileVietnamese(previewSourceContent, targetLang, identifierMode),
    [
      isUniversalFile,
      translateGuard.skip,
      activeFile?.lazy,
      activeFile?.content,
      previewSourceContent,
      targetLang,
      identifierMode,
      universalVi,
    ]
  );

  const {
    srcDoc,
    iframeKey,
    hasRunOnce,
    isRunning,
    isRunningPython,
    pyodideReady,
    pythonVisual,
    inspectHover,
    outlineAll,
    hoveredLine,
    previewIframeRef,
    handleRun,
    handleStop,
    handleToggleInspectHover,
    handleToggleOutlineAll,
    clearPreviewState,
    clearPythonVisual,
    scheduleAutoRunFile,
    resetRuntimeState,
  } = useRuntimeRunner({
    files,
    activeFile,
    targetLang,
    identifierMode,
    isUniversalFile,
    isExternalRuntime,
    isWebMode,
    isVisualPackMode,
    activePackIds,
    linkedHostHtml,
    transpiled,
    cliTerminalState,
    setCliTerminalState,
    setEditorSubTab,
    onMobileViewChange: setMobileView,
    editorRef,
    themLog,
  });

  useEffect(() => {
    clearPreviewRef.current = clearPreviewState;
  }, [clearPreviewState]);

  // Hàm lấy nội dung hiển thị cho Tìm kiếm toàn dự án (hỗ trợ cả góc nhìn tiếng Việt của tệp phổ quát, bỏ qua tệp lớn/nén)
  const getSearchContent = useCallback(
    (file: ProjectFile) => {
      if (file.lazy) return '';
      if (
        file.origin === 'universal' &&
        file.universalLang &&
        codeViewMode === 'vi' &&
        !nenBoQuaDichTuDong(file.content).skip
      ) {
        return chuyenSangTiengViet(file.content, file.universalLang).code;
      }
      return file.content;
    },
    [codeViewMode]
  );

  const handleSelectFile = useCallback(
    (id: string) => {
      const found = files.find((f) => f.id === id);
      if (!found) return;
      if (id !== activeId) {
        clearPreviewState();
        setEditorSubTab('edit');
      }
      setActiveId(id);
      setOpenIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      setMobileView('editor');
    },
    [files, activeId, clearPreviewState]
  );

  const handleJumpToSearchResult = useCallback(
    (fileId: string, line: number) => {
      const found = files.find((f) => f.id === fileId);
      if (!found) return;
      if (fileId !== activeId) {
        clearPreviewState();
      }
      setActiveId(fileId);
      setOpenIds((prev) => (prev.includes(fileId) ? prev : [...prev, fileId]));
      setEditorSubTab('edit');
      setMobileView('editor');
      editorRef.current?.revealLine(line);
    },
    [files, activeId, clearPreviewState]
  );

  const handleCloseTab = useCallback(
    (id: string) => {
      setOpenIds((prev) => {
        const next = prev.filter((item) => item !== id);
        if (activeId === id) {
          setActiveId(next[next.length - 1] ?? '');
        }
        return next;
      });
    },
    [activeId]
  );

  const handleChangeContent = useCallback(
    (id: string, value: string) => {
      setFiles((prev) =>
        prev.map((f) => {
          if (f.id !== id) return f;
          if (f.lazy) return f;
          const skipConvert = nenBoQuaDichTuDong(value).skip;
          if (f.origin === 'universal' && f.universalLang && codeViewMode === 'vi' && !skipConvert) {
            const restored = chuyenVeMaGoc(value, f.universalLang).code;
            return { ...f, content: restored, updatedAt: Date.now() };
          }
          return { ...f, content: value, updatedAt: Date.now() };
        })
      );
    },
    [codeViewMode]
  );

  const handleTargetLangChange = useCallback(
    (lang: TargetLang) => {
      if (!activeFile) return;
      clearPreviewState();
      setFiles((prev) =>
        prev.map((f) =>
          f.id === activeFile.id ? { ...f, targetLang: lang, updatedAt: Date.now() } : f
        )
      );
      const label =
        lang === 'html'
          ? 'HTML/JS'
          : lang === 'javascript'
            ? 'JavaScript'
            : lang === 'typescript'
              ? 'TypeScript'
              : lang === 'python'
                ? 'Python'
                : lang === 'rust'
                  ? 'Rust'
                  : lang === 'cpp'
                    ? 'C++'
                    : 'C';
      themLog(
        'system',
        `Đã chuyển đầu ra của ${activeFile.name} sang ${label}. Xem mã tương ứng ở tab phụ Mã đích.`
      );
    },
    [activeFile, themLog]
  );

  const handleCreateFile = useCallback(
    (rawName: string, folder: string) => {
      const hasExt = rawName.includes('.');
      const finalName = hasExt ? rawName : `${rawName}.vn`;
      const isVnFile = finalName.toLowerCase().endsWith('.vn');

      if (!isVnFile) {
        const universalLang = nhanDienNgonNguTuTenFile(finalName);
        const mappedTarget: TargetLang =
          universalLang === 'python'
            ? 'python'
            : universalLang === 'typescript'
              ? 'typescript'
              : universalLang === 'html'
                ? 'html'
                : 'javascript';
        const starter =
          universalLang === 'rust'
            ? `fn main() {\n    println!("Xin chào từ Rust!");\n}\n`
            : universalLang === 'c'
              ? `#include <stdio.h>\n\nint main(void) {\n    printf("Xin chào từ C!\\n");\n    return 0;\n}\n`
              : universalLang === 'cpp'
                ? `#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Xin chào từ C++!" << endl;\n    return 0;\n}\n`
                : universalLang === 'python'
                  ? `def main():\n    print("Xin chào từ Python!")\n\nmain()\n`
                  : universalLang === 'typescript'
                    ? `interface LoiChao {\n  readonly nguoiNhan: string;\n}\n\nfunction chao(data: LoiChao): string {\n  return \`Xin chào \${data.nguoiNhan} từ TypeScript!\`;\n}\n\nconsole.log(chao({ nguoiNhan: "VNCODE" }));\n`
                    : universalLang === 'css'
                      ? `body {\n  box-sizing: border-box;\n  margin: 0;\n  padding: 24px;\n  background: #0f172a;\n  color: #f8fafc;\n}\n`
                      : `function main() {\n  console.log("Xin chào từ ${finalName}!");\n}\nmain();\n`;

        const newFile: ProjectFile = {
          id: `uni-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: finalName,
          folder: folder.trim().replace(/^\/+|\/+$/g, ''),
          content: starter,
          targetLang: mappedTarget,
          universalLang,
          origin: 'universal',
          updatedAt: Date.now(),
        };
        setFiles((prev) => [...prev, newFile]);
        setOpenIds((prev) => [...prev, newFile.id]);
        setActiveId(newFile.id);
        setCodeViewMode('vi');
        setEditorSubTab('edit');
        setMobileView('editor');
        themLog('system', `Đã tạo tệp phổ quát ${finalName} (bảo toàn 1-1 Tiếng Việt ↔ Mã gốc).`);
        return;
      }

      const lang = suyLuanNgonNguTuTenFile(finalName);
      const defaultContent =
        lang === 'python'
          ? `# Tệp Python mới: ${finalName}\nin_ra("Xin chào từ Python tiếng Việt!")\n`
          : lang === 'typescript'
            ? `// Tệp TypeScript tiếng Việt: ${finalName}\ngiao_diện HocVien {\n  chỉ_đọc id: kiểu_số;\n  tên: kiểu_chuỗi;\n}\n\nliệt_kê VaiTro {\n  HocVien = "hoc_vien",\n  QuanTri = "quan_tri",\n}\n\nhằng hv: HocVien = {\n  id: 1,\n  tên: "Minh",\n} thỏa_mãn HocVien;\n\nhàm chao_hoi(nguoi: HocVien): kiểu_chuỗi {\n  trả_về \`Xin chào \${nguoi.tên} (#\${nguoi.id}) - \${VaiTro.HocVien}\`;\n}\n\nin_ra(chao_hoi(hv));\n`
            : lang === 'html'
              ? `<!tài_liệu trang_web>\n<trang_web ngôn_ngữ="vi">\n<đầu_trang>\n  <siêu_dữ_liệu bảng_mã="UTF-8" />\n  <tiêu_đề>${finalName}</tiêu_đề>\n  <định_dạng>\n    nội_dung_web {\n      cách_tính_khung: tính_cả_viền;\n      phông_chữ: system-ui, sans-serif;\n      đệm_trong: 24px;\n      nền: #0f172a;\n      màu_chữ: #f8fafc;\n    }\n  </định_dạng>\n</đầu_trang>\n<nội_dung_web>\n  <tiêu_đề_2>Xin chào từ ${finalName}</tiêu_đề_2>\n  <đoạn_văn>Tệp web tiếng Việt mới đã sẵn sàng để chỉnh sửa!</đoạn_văn>\n  <mã_lệnh>\n    in_ra("HTML/CSS/JS tiếng Việt đã chạy!");\n  </mã_lệnh>\n</nội_dung_web>\n</trang_web>\n`
              : `// Tệp tiếng Việt phổ quát: ${finalName}\nhằng lời_chào = "Xin chào VNCODE!";\nin_ra(lời_chào);\n`;

      const newFile: ProjectFile = {
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: finalName,
        folder: folder.trim().replace(/^\/+|\/+$/g, ''),
        content: defaultContent,
        targetLang: lang,
        origin: 'vn',
        updatedAt: Date.now(),
      };

      setFiles((prev) => [...prev, newFile]);
      setOpenIds((prev) => [...prev, newFile.id]);
      setActiveId(newFile.id);
      setEditorSubTab('edit');
      setMobileView('editor');
      themLog('system', `Đã tạo tệp ${newFile.folder ? `${newFile.folder}/` : ''}${newFile.name}`);
    },
    [themLog]
  );

  const handleRenameFile = useCallback(
    async (id: string, newName: string) => {
      const target = files.find((f) => f.id === id);
      if (!target) return;

      let nextLocalPath = target.localPath;
      if (localFolderName && target.localPath) {
        try {
          nextLocalPath = await syncRenameOnDisk(target, newName);
        } catch (err) {
          const info = phanTichLoiQuyenTruyCap(err);
          themLog('error', `Không đổi tên được "${target.name}" trên ổ đĩa: ${info.message}`);
          handleOpenTerminalPane();
          return;
        }
      }

      const isVnFile = newName.toLowerCase().endsWith('.vn');
      const universalLang = isVnFile ? undefined : nhanDienNgonNguTuTenFile(newName);
      const lang = isVnFile
        ? suyLuanNgonNguTuTenFile(newName)
        : universalLang === 'python'
          ? 'python'
          : universalLang === 'typescript'
            ? 'typescript'
            : universalLang === 'html'
              ? 'html'
              : universalLang === 'cpp'
                ? 'cpp'
                : universalLang === 'c'
                  ? 'c'
                  : universalLang === 'rust'
                    ? 'rust'
                    : 'javascript';
      setFiles((prev) =>
        prev.map((f) =>
          f.id === id
            ? {
                ...f,
                name: newName,
                targetLang: lang,
                origin: isVnFile ? 'vn' : 'universal',
                universalLang,
                localPath: nextLocalPath,
                updatedAt: Date.now(),
              }
            : f
        )
      );
      themLog(
        'system',
        localFolderName && target.localPath
          ? `Đã đổi tên thành ${newName} (đã đồng bộ xuống ổ đĩa).`
          : `Đã đổi tên thành ${newName}`
      );
    },
    [files, handleOpenTerminalPane, localFolderName, syncRenameOnDisk, themLog]
  );

  const handleConfirmDeleteFile = useCallback(async () => {
    if (!deleteTarget) return;
    const deletedId = deleteTarget.id;
    const deletedName = deleteTarget.name;
    let deletedOnDisk = false;

    if (localFolderName && deleteTarget.localPath) {
      try {
        deletedOnDisk = await syncDeleteOnDisk(deleteTarget);
      } catch (err) {
        const info = phanTichLoiQuyenTruyCap(err);
        themLog('error', `Không xóa được "${deletedName}" trên ổ đĩa: ${info.message}`);
        setDeleteTarget(null);
        handleOpenTerminalPane();
        return;
      }
    }

    setFiles((prev) => prev.filter((f) => f.id !== deletedId));
    setOpenIds((prev) => {
      const next = prev.filter((id) => id !== deletedId);
      if (activeId === deletedId) {
        setActiveId(next[next.length - 1] ?? '');
      }
      return next;
    });
    setDeleteTarget(null);
    themLog(
      'system',
      deletedOnDisk ? `Đã xóa tệp ${deletedName} trên ổ đĩa.` : `Đã xóa tệp ${deletedName}`
    );
  }, [deleteTarget, activeId, handleOpenTerminalPane, localFolderName, syncDeleteOnDisk, themLog]);

  const handleConfirmClearProject = useCallback(() => {
    const count = files.length;
    const prevSigs = savedSignaturesRef.current;

    resetRuntimeState();
    setDeleteTarget(null);
    setPendingImport(null);
    setClearProjectConfirmOpen(false);
    resetLocalWorkspaceState();

    savedSignaturesRef.current = new Map();
    setFiles([]);
    setOpenIds([]);
    setActiveId('');
    resetLogsWithSystemMessage(
      `Đã dọn sạch ${count} tệp khỏi dự án. Sẵn sàng tải dự án mới từ URL, GitHub hoặc ZIP!`
    );

    void xoaSachDuAnTrongIndexedDB(prevSigs).then((emptySigs) => {
      savedSignaturesRef.current = emptySigs;
      refreshStorageInfo();
    });
  }, [
    files.length,
    refreshStorageInfo,
    resetLocalWorkspaceState,
    resetLogsWithSystemMessage,
    resetRuntimeState,
    savedSignaturesRef,
  ]);

  const handleRestoreSamples = useCallback(() => {
    setSampleLibraryOpen(true);
  }, []);

  const apDungNhapTep = useCallback(
    (
      incoming: ProjectFile[],
      summary: string,
      strategy: ChienLuocGopTep,
      switchToVi: boolean,
      autoRunPreview = false
    ) => {
      const merged = gopTepChongTrung(files, incoming, strategy);
      setFiles(merged.nextFiles);
      if (merged.firstFocusId) {
        if (merged.firstFocusId !== activeId) {
          clearPreviewState();
        }
        if (autoRunPreview) {
          scheduleAutoRunFile(merged.firstFocusId);
        }
        setOpenIds((prev) =>
          prev.includes(merged.firstFocusId!) ? prev : [...prev, merged.firstFocusId!]
        );
        setActiveId(merged.firstFocusId);
        if (switchToVi) setCodeViewMode('vi');
        setEditorSubTab('edit');
        setMobileView('editor');
      }
      const details: string[] = [];
      if (merged.overwrittenCount > 0) details.push(`ghi đè ${merged.overwrittenCount}`);
      if (merged.copiedCount > 0) details.push(`tạo bản sao ${merged.copiedCount}`);
      if (merged.skippedCount > 0) details.push(`bỏ qua ${merged.skippedCount} tệp trùng`);
      const extra = details.length > 0 ? ` [${details.join(', ')}]` : '';
      themLog('system', `${summary}${extra}`);
    },
    [activeId, files, themLog]
  );

  const xuLyNhapCoKiemTraTrung = useCallback(
    (
      incoming: ProjectFile[],
      summary: string,
      sourceLabel: string,
      switchToVi: boolean,
      autoRunPreview = false
    ) => {
      if (incoming.length === 0) return;
      const duplicatePaths = timTepTrungDuongDan(files, incoming);
      if (duplicatePaths.length > 0) {
        setPendingImport({
          files: incoming,
          summary,
          sourceLabel,
          duplicatePaths,
          switchToVi,
          autoRunPreview,
        });
        return;
      }
      apDungNhapTep(incoming, summary, 'overwrite', switchToVi, autoRunPreview);
    },
    [files, apDungNhapTep]
  );

  const handleImportUniversalFiles = useCallback(
    (imported: ProjectFile[], summary: string) => {
      if (imported.length === 0) return;
      const firstFolder = imported[0]?.folder?.split('/')[0] || 'GitHub';
      xuLyNhapCoKiemTraTrung(imported, summary, firstFolder, true);
    },
    [xuLyNhapCoKiemTraTrung]
  );

  const handleImportUrlFiles = useCallback(
    (imported: ProjectFile[], summary: string, sourceLabel: string, autoRunPreview: boolean) => {
      if (imported.length === 0) return;
      xuLyNhapCoKiemTraTrung(imported, summary, sourceLabel || 'URL', true, autoRunPreview);
    },
    [xuLyNhapCoKiemTraTrung]
  );

  const handleLoadSamples = useCallback(
    (samples: ProjectFile[], options?: LoadSamplesOptions) => {
      if (samples.length === 0) return;
      const overwrite = options?.overwrite ?? false;
      const openFirst = options?.openFirst ?? true;
      const now = Date.now();

      const nextFiles = [...files];
      const indexByKey = new Map<string, number>();
      nextFiles.forEach((f, idx) => {
        indexByKey.set(chuanHoaKhoaTepMau(f), idx);
      });

      let addedCount = 0;
      let updatedCount = 0;
      let firstTargetId: string | null = null;

      for (const sample of samples) {
        const key = chuanHoaKhoaTepMau(sample);
        const existingIdx = indexByKey.get(key);
        if (existingIdx !== undefined) {
          const existing = nextFiles[existingIdx];
          if (overwrite && existing.content !== sample.content) {
            nextFiles[existingIdx] = {
              ...existing,
              content: sample.content,
              targetLang: sample.targetLang,
              universalLang: sample.universalLang,
              origin: sample.origin,
              lazy: false,
              updatedAt: now,
            };
            updatedCount += 1;
          }
          if (!firstTargetId) firstTargetId = existing.id;
        } else {
          const cloned: ProjectFile = {
            ...sample,
            id: `${sample.id}-${now}-${addedCount}`,
            updatedAt: now,
          };
          indexByKey.set(key, nextFiles.length);
          nextFiles.push(cloned);
          addedCount += 1;
          if (!firstTargetId) firstTargetId = cloned.id;
        }
      }

      if (addedCount > 0 || updatedCount > 0) {
        setFiles(nextFiles);
      }

      if (openFirst && firstTargetId) {
        if (firstTargetId !== activeId) {
          clearPreviewState();
        }
        setOpenIds((prev) => (prev.includes(firstTargetId!) ? prev : [...prev, firstTargetId!]));
        setActiveId(firstTargetId);
        setCodeViewMode('vi');
        setEditorSubTab('edit');
        setMobileView('editor');
      }

      const parts: string[] = [];
      if (addedCount > 0) parts.push(`thêm mới ${addedCount} tệp`);
      if (updatedCount > 0) parts.push(`cập nhật ${updatedCount} tệp`);
      const label = options?.label ? ` (${options.label})` : '';
      if (parts.length > 0) {
        themLog('system', `Kho mẫu: đã ${parts.join(', ')}${label}.`);
      } else {
        themLog('info', `Kho mẫu: các tệp${label} đã có sẵn trong dự án.`);
      }
    },
    [activeId, files, themLog]
  );

  const handleLoadOfflineSamples = useCallback(() => {
    setSampleLibraryOpen(true);
  }, []);

  const handleExportZip = useCallback(async () => {
    if (files.length === 0) {
      themLog('warn', 'Không có tệp nào để xuất ZIP.');
      return;
    }
    const loadedFiles = files.filter((f) => !f.lazy);
    const lazyCount = files.length - loadedFiles.length;
    if (loadedFiles.length === 0) {
      themLog(
        'warn',
        `Chưa có tệp nào được nạp nội dung (${lazyCount} tệp đang ở chế độ mở theo yêu cầu). Hãy mở tệp cần xuất trước khi xuất ZIP.`
      );
      return;
    }
    try {
      await xuatDuAnRaZip(loadedFiles, 'vncode-du-an.zip');
      const lazyNote =
        lazyCount > 0 ? ` (đã bỏ qua ${lazyCount} tệp chưa mở để tránh xuất tệp rỗng)` : '';
      themLog(
        'system',
        `Đã đóng gói và tải xuống ${loadedFiles.length} tệp (giữ nguyên mã gốc cho các tệp GitHub/đa ngôn ngữ)${lazyNote}.`
      );
    } catch (err) {
      themLog('error', `Lỗi khi xuất ZIP: ${err instanceof Error ? err.message : String(err)}`);
    }
  }, [files, themLog]);

  const handleImportDeviceFiles = useCallback(
    async (selectedFiles: File[]) => {
      if (selectedFiles.length === 0) return;
      try {
        const result = await nhapTepTuThietBi(selectedFiles);
        for (const warn of result.warnings) {
          themLog('warn', warn);
        }

        if (result.files.length === 0) {
          const reasons: string[] = [];
          if (result.skippedBinary > 0) reasons.push(`${result.skippedBinary} tệp nhị phân/ảnh`);
          if (result.skippedTooLarge > 0) reasons.push(`${result.skippedTooLarge} tệp > 2MB`);
          const detail = reasons.length > 0 ? ` (đã bỏ qua ${reasons.join(', ')})` : '';
          themLog('warn', `Không có tệp văn bản/mã nguồn hợp lệ nào được nạp${detail}.`);
          return;
        }

        const normalized = result.files.map((f) => {
          if (f.name.toLowerCase().endsWith('.vn')) return { ...f, origin: 'vn' as const };
          const universalLang = nhanDienNgonNguTuTenFile(f.name);
          const mappedTarget: TargetLang =
            universalLang === 'python'
              ? 'python'
              : universalLang === 'typescript'
                ? 'typescript'
                : universalLang === 'html' || universalLang === 'css'
                  ? 'html'
                  : 'javascript';
          return { ...f, origin: 'universal' as const, universalLang, targetLang: mappedTarget };
        });

        setFiles((prev) => [...prev, ...normalized]);
        setOpenIds((prev) => [...prev, normalized[0].id]);
        setActiveId(normalized[0].id);
        setEditorSubTab('edit');
        setMobileView('editor');
        if (normalized[0].origin === 'universal') {
          setCodeViewMode('vi');
        }

        const extras: string[] = [];
        if (result.skippedBinary > 0) extras.push(`bỏ qua ${result.skippedBinary} tệp nhị phân`);
        if (result.skippedTooLarge > 0) extras.push(`bỏ qua ${result.skippedTooLarge} tệp > 2MB`);
        if (result.skippedSystem > 0) extras.push(`bỏ qua ${result.skippedSystem} tệp hệ thống`);
        const suffix = extras.length > 0 ? ` (${extras.join(', ')})` : '';
        xuLyNhapCoKiemTraTrung(
          normalized,
          `Đã tải lên ${normalized.length} tệp từ thiết bị${suffix}.`,
          selectedFiles.length === 1 ? selectedFiles[0].name : `${selectedFiles.length} tệp tải lên`,
          normalized[0].origin === 'universal'
        );
      } catch (err) {
        themLog('error', `Lỗi khi tải tệp: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [themLog, xuLyNhapCoKiemTraTrung]
  );

  const handleConvertWebToVi = useCallback(() => {
    if (!activeFile) return;
    if (isUniversalFile) {
      setCodeViewMode('vi');
      themLog(
        'system',
        `Đã chuyển góc nhìn ${activeFile.name} sang tiếng Việt có dấu (mã gốc vẫn giữ nguyên 100%).`
      );
      return;
    }
    const res = chuyenHtmlCssThongMinh(activeFile.content, activeFile.name, 'to-vi');
    if (res.replacedCount === 0 || res.code === activeFile.content) {
      themLog(
        'info',
        `Không tìm thấy thẻ hoặc thuộc tính HTML/CSS tiếng Anh nào cần đổi trong ${activeFile.name}.`
      );
      return;
    }
    setFiles((prev) =>
      prev.map((f) =>
        f.id === activeFile.id ? { ...f, content: res.code, updatedAt: Date.now() } : f
      )
    );
    themLog(
      'system',
      `Đã đổi ${res.replacedCount} thẻ/thuộc tính HTML & CSS trong ${activeFile.name} sang tiếng Việt có dấu.`
    );
  }, [activeFile, isUniversalFile, themLog]);

  const handleConvertWebToOrig = useCallback(() => {
    if (!activeFile) return;
    if (isUniversalFile) {
      setCodeViewMode('goc');
      themLog('system', `Đã chuyển góc nhìn ${activeFile.name} về mã gốc chuẩn trình duyệt.`);
      return;
    }
    const res = chuyenHtmlCssThongMinh(activeFile.content, activeFile.name, 'to-orig');
    if (res.replacedCount === 0 || res.code === activeFile.content) {
      themLog('info', `${activeFile.name} đã ở dạng HTML/CSS chuẩn trình duyệt.`);
      return;
    }
    setFiles((prev) =>
      prev.map((f) =>
        f.id === activeFile.id ? { ...f, content: res.code, updatedAt: Date.now() } : f
      )
    );
    themLog(
      'system',
      `Đã chuyển ${res.replacedCount} thẻ/thuộc tính trong ${activeFile.name} về HTML/CSS chuẩn.`
    );
  }, [activeFile, isUniversalFile, themLog]);



  const openGlobalSearch = useCallback(() => {
    setSearchFocusTrigger((n) => n + 1);
    if (window.innerWidth >= 1024) {
      setSidebarTab('search');
      setSidebarOpen(true);
    } else {
      setMobileView('search');
    }
  }, []);

  const handleRailSelect = useCallback(
    (tab: SidebarTab) => {
      if (sidebarOpen && sidebarTab === tab) {
        setSidebarOpen(false);
        return;
      }
      setSidebarTab(tab);
      setSidebarOpen(true);
      if (tab === 'search') {
        setSearchFocusTrigger((n) => n + 1);
      }
    },
    [sidebarOpen, sidebarTab]
  );

  useGlobalShortcuts({
    onRun: handleRun,
    onQuickOpen: () => setQuickOpenOpen(true),
    onGlobalSearch: openGlobalSearch,
    onSave: localFolderName ? handleSaveActiveToDisk : undefined,
  });

  const activeRightRatio = isWebMode ? layoutSizes.webRightRatio : layoutSizes.cliRightRatio;

  const sidebarTitle =
    sidebarTab === 'explorer' ? 'Tệp dự án' : sidebarTab === 'search' ? 'Tìm toàn dự án' : 'Từ điển';

  const cliBanner =
    !isWebMode && (targetLang === 'python' || isExternalRuntime) ? (
      <CliRuntimeBanner
        targetLang={targetLang}
        isUniversalFile={isUniversalFile}
        universalLang={activeFile?.universalLang}
        activeFileName={activeFile?.name ?? ''}
        pyodideReady={pyodideReady}
        isRunningPython={isRunningPython}
        onOpenCodeTab={() => setEditorSubTab('code')}
      />
    ) : null;

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#14151a] text-gray-100 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      {/* TẦNG 1: Logo + Ngôn ngữ đích + Chạy/Dừng + Menu ⋯ */}
      <TopBar
        isUniversalFile={isUniversalFile}
        universalLang={activeFile?.universalLang}
        targetLang={targetLang}
        isRunningPython={isRunningPython}
        isRunning={isRunning}
        storageInfo={storageInfo}
        fileCount={files.length}
        onTargetLangChange={handleTargetLangChange}
        onRun={handleRun}
        onStop={handleStop}
        onExportZip={handleExportZip}
        onOpenQuickOpen={() => setQuickOpenOpen(true)}
        onOpenGlobalSearch={openGlobalSearch}
        onOpenGitHub={() => setGithubModalOpen(true)}
        onRequestClearProject={() => setClearProjectConfirmOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      {/* TẦNG 2: Thanh tab tệp + Cụm chuyển đổi chế độ tiếng Việt gom gần nhau */}
      <FileTabBar
        files={files}
        openFileIds={openIds}
        activeFile={activeFile}
        isUniversalFile={isUniversalFile}
        codeViewMode={codeViewMode}
        identifierMode={identifierMode}
        isLocalLinked={Boolean(localFolderName)}
        dirtyFileIds={dirtyFileIds}
        isSavingLocal={isSavingLocal}
        onSaveActiveToDisk={handleSaveActiveToDisk}
        onSelectFile={handleSelectFile}
        onCloseTab={handleCloseTab}
        onIdentifierModeChange={setIdentifierMode}
        onCodeViewModeChange={setCodeViewMode}
        onConvertWebVi={handleConvertWebToVi}
        onConvertWebOrig={handleConvertWebToOrig}
      />

      {/* Thanh chuyển khung trên Mobile / Tablet (< 1024px) */}
      <nav
        aria-label="Chuyển đổi khung làm việc trên di động"
        className="flex h-10 shrink-0 items-center justify-between border-b border-[#2a2e39] bg-[#1a1c23] px-1 lg:hidden"
      >
        {/* Nhóm biểu tượng phụ: Tệp / Tìm / Từ điển */}
        <div className="flex shrink-0 items-center gap-0.5 pr-1 border-r border-[#2a2e39]">
          {(
            [
              { id: 'files', label: 'Tệp', icon: FolderOpen },
              { id: 'search', label: 'Tìm kiếm', icon: Search },
              { id: 'dictionary', label: 'Từ điển', icon: BookOpen },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = mobileView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileView(item.id);
                  if (item.id === 'search') setSearchFocusTrigger((n) => n + 1);
                }}
                aria-label={item.label}
                aria-pressed={active}
                className={`flex h-8 w-8 items-center justify-center rounded transition-colors ${
                  active ? 'bg-[#2a3142] text-blue-300' : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </button>
            );
          })}
        </div>

        {/* 4 tab chính trên mobile: Soạn / Xem / Mã đích / Terminal (+ badge) */}
        <div className="flex min-w-0 flex-1 items-center">
          {(
            [
              { id: 'editor', label: 'Soạn', icon: Code2 },
              { id: 'preview', label: 'Xem', icon: Eye },
              { id: 'code', label: 'Mã đích', icon: Code },
              { id: 'terminal', label: 'Terminal', icon: TerminalSquare },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mobileView === tab.id;
            const showBadge = tab.id === 'terminal' && unreadBadge.total > 0 && !active;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobileView(tab.id)}
                className={`relative flex h-10 flex-1 items-center justify-center gap-1 whitespace-nowrap px-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-b-2 border-b-blue-500 text-blue-300'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {showBadge && (
                  <span
                    key={badgePulseKey}
                    data-testid="mobile-terminal-badge"
                    className={`ml-0.5 rounded px-1 text-[9px] font-bold leading-4 tabular-nums vc-badge-pulse ${
                      unreadBadge.errors > 0
                        ? 'bg-rose-600/80 text-white'
                        : 'bg-sky-600/80 text-white'
                    }`}
                  >
                    {unreadBadge.errors > 0 ? unreadBadge.errors : unreadBadge.total}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Vùng làm việc chính */}
      <div ref={workspaceRef} className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref={mainRowRef}
          className={`flex min-h-0 flex-1 overflow-hidden ${
            isWebMode && webTerminalState === 'maximized' ? 'lg:hidden' : ''
          }`}
        >
          {/* Thanh icon hẹp bên trái (Desktop >= 1024px) */}
          <ActivityRail
            activeTab={sidebarTab}
            isOpen={sidebarOpen}
            onSelectTab={handleRailSelect}
            onOpenQuickOpen={() => setQuickOpenOpen(true)}
          />

          {/* Ngăn bên trái bung ra (Desktop khi bấm icon / Mobile khi chọn Tệp, Tìm, Từ điển) */}
          <aside
            aria-label="Thanh bên dự án, tìm kiếm và từ điển"
            data-testid="sidebar-panel"
            className={`${
              mobileView === 'files' || mobileView === 'search' || mobileView === 'dictionary'
                ? 'flex w-full lg:w-auto'
                : 'hidden'
            } ${sidebarOpen ? 'lg:flex' : 'lg:hidden'} min-h-0 shrink-0 flex-col border-r border-[#2a2e39] bg-[#1a1c23]`}
          >
            {/* Desktop drawer */}
            <div
              className="hidden h-full flex-col lg:flex"
              style={{ width: `${layoutSizes.sidebarWidth}px` }}
            >
              <div className="flex h-8 shrink-0 items-center justify-between border-b border-[#262a35] px-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-300">
                  {sidebarTitle}
                </span>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Thu gọn ngăn trái"
                  className="rounded p-1 text-gray-400 hover:bg-[#262a35] hover:text-gray-100"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="min-h-0 flex-1">
                {sidebarTab === 'explorer' && (
                  <ExplorerPanel
                    files={files}
                    activeFileId={activeId}
                    identifierMode={identifierMode}
                    localFolderName={localFolderName}
                    dirtyFileIds={dirtyFileIds}
                    isSyncingLocal={isSyncingLocal}
                    isSavingLocal={isSavingLocal}
                    onOpenLocalFolder={handleOpenLocalFolder}
                    onSaveAllLocal={handleSaveAllLocal}
                    onSyncLocalFolder={handleRequestSyncLocalFolder}
                    onDisconnectLocalFolder={handleDisconnectLocalFolder}
                    onSelectFile={handleSelectFile}
                    onCreateFile={handleCreateFile}
                    onRenameFile={handleRenameFile}
                    onRequestDeleteFile={setDeleteTarget}
                    onImportFiles={handleImportDeviceFiles}
                    onOpenGitHub={() => setGithubModalOpen(true)}
                    onOpenUrlImport={() => setUrlModalOpen(true)}
                    onOpenSampleLibrary={() => setSampleLibraryOpen(true)}
                    onRequestClearProject={() => setClearProjectConfirmOpen(true)}
                    onRestoreSamples={handleRestoreSamples}
                    onIdentifierModeChange={setIdentifierMode}
                  />
                )}
                {sidebarTab === 'search' && (
                  <GlobalSearchPanel
                    files={files}
                    getDisplayContent={getSearchContent}
                    focusTrigger={searchFocusTrigger}
                    onJumpToResult={handleJumpToSearchResult}
                  />
                )}
                {sidebarTab === 'dictionary' && (
                  <TuDienPanel
                    targetLang={targetLang}
                    universalLang={activeFile?.universalLang}
                    onInsertKeyword={(kw) => {
                      editorRef.current?.insertText(kw);
                      setEditorSubTab('edit');
                      setMobileView('editor');
                    }}
                  />
                )}
              </div>
            </div>

            {/* Mobile drawer */}
            <div className="flex h-full w-full flex-col lg:hidden">
              {mobileView === 'dictionary' ? (
                <TuDienPanel
                  targetLang={targetLang}
                  universalLang={activeFile?.universalLang}
                  onInsertKeyword={(kw) => {
                    editorRef.current?.insertText(kw);
                    setMobileView('editor');
                  }}
                />
              ) : mobileView === 'search' ? (
                <GlobalSearchPanel
                  files={files}
                  getDisplayContent={getSearchContent}
                  focusTrigger={searchFocusTrigger}
                  onJumpToResult={handleJumpToSearchResult}
                />
              ) : (
                <ExplorerPanel
                  files={files}
                  activeFileId={activeId}
                  identifierMode={identifierMode}
                  localFolderName={localFolderName}
                  dirtyFileIds={dirtyFileIds}
                  isSyncingLocal={isSyncingLocal}
                  isSavingLocal={isSavingLocal}
                  onOpenLocalFolder={handleOpenLocalFolder}
                  onSaveAllLocal={handleSaveAllLocal}
                  onSyncLocalFolder={handleRequestSyncLocalFolder}
                  onDisconnectLocalFolder={handleDisconnectLocalFolder}
                  onSelectFile={handleSelectFile}
                  onCreateFile={handleCreateFile}
                  onRenameFile={handleRenameFile}
                  onRequestDeleteFile={setDeleteTarget}
                  onImportFiles={handleImportDeviceFiles}
                  onOpenGitHub={() => setGithubModalOpen(true)}
                  onOpenUrlImport={() => setUrlModalOpen(true)}
                  onOpenSampleLibrary={() => setSampleLibraryOpen(true)}
                  onRequestClearProject={() => setClearProjectConfirmOpen(true)}
                  onRestoreSamples={handleRestoreSamples}
                  onIdentifierModeChange={setIdentifierMode}
                />
              )}
            </div>
          </aside>

          {/* Thanh kéo Sidebar trên desktop */}
          {sidebarOpen && (
            <div
              role="separator"
              tabIndex={0}
              aria-orientation="vertical"
              aria-label="Kéo thay đổi độ rộng thanh bên"
              aria-valuemin={200}
              aria-valuemax={440}
              aria-valuenow={Math.round(layoutSizes.sidebarWidth)}
              onPointerDown={startResizeSidebar}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  setLayoutSizes((p) => ({ ...p, sidebarWidth: Math.max(200, p.sidebarWidth - 16) }));
                }
                if (e.key === 'ArrowRight') {
                  setLayoutSizes((p) => ({ ...p, sidebarWidth: Math.min(440, p.sidebarWidth + 16) }));
                }
              }}
              className="hidden w-1 shrink-0 cursor-col-resize touch-none bg-transparent transition-colors hover:bg-blue-500/60 focus-visible:bg-blue-500 lg:block"
            />
          )}

          {/* Khung Editor (ẩn tạm khi Terminal phóng to trên desktop) */}
          <main
            className={`${mobileView === 'editor' ? 'flex' : 'hidden'} ${
              currentTerminalState === 'maximized' ? 'lg:hidden' : 'lg:flex'
            } min-h-0 min-w-0 flex-1 flex-col`}
          >
            <EditorPane
              ref={editorRef}
              activeFile={activeFile}
              displayValue={editorDisplayValue}
              viewMode={codeViewMode}
              identifierMode={identifierMode}
              subTab={editorSubTab}
              transpiled={transpiled}
              companionCode={companionCode}
              companionReplacedCount={universalVi?.replacedCount ?? 0}
              hoveredLine={hoveredLine}
              isLoadingFile={Boolean(activeFile && loadingFileId === activeFile.id)}
              loadError={activeFile ? loadFileErrors.get(activeFile.id) ?? null : null}
              skipTranslateNotice={skipTranslateNotice}
              onRetryLoad={activeFile ? () => retryLoadFile(activeFile.id) : undefined}
              onSubTabChange={setEditorSubTab}
              onChangeContent={handleChangeContent}
              onRunShortcut={handleRun}
              onQuickOpenShortcut={() => setQuickOpenOpen(true)}
              onGlobalSearchShortcut={openGlobalSearch}
              onSaveShortcut={localFolderName ? handleSaveActiveToDisk : undefined}
            />
          </main>

          {/* Thanh kéo giữa trái và phải trên desktop (ẩn khi Terminal phóng to hoặc CLI đang thu gọn) */}
          {currentTerminalState !== 'maximized' && (isWebMode || cliTerminalState !== 'collapsed') && (
            <div
              role="separator"
              tabIndex={0}
              aria-orientation="vertical"
              aria-label={
                isWebMode ? 'Kéo thay đổi độ rộng khung xem trước' : 'Kéo thay đổi độ rộng Terminal'
              }
              aria-valuemin={isWebMode ? 25 : 28}
              aria-valuemax={70}
              aria-valuenow={Math.round(activeRightRatio * 100)}
              onPointerDown={startResizeRightPane}
              onKeyDown={(e) => {
                const key = isWebMode ? 'webRightRatio' : 'cliRightRatio';
                if (e.key === 'ArrowLeft') {
                  setLayoutSizes((p) => ({ ...p, [key]: Math.min(0.7, p[key] + 0.03) }));
                }
                if (e.key === 'ArrowRight') {
                  setLayoutSizes((p) => ({
                    ...p,
                    [key]: Math.max(isWebMode ? 0.25 : 0.28, p[key] - 0.03),
                  }));
                }
              }}
              className="hidden w-1 shrink-0 cursor-col-resize touch-none bg-[#2a2e39] transition-colors hover:bg-blue-500/60 focus-visible:bg-blue-500 lg:block"
            />
          )}

          {/* CỘT PHẢI:
              - Web desktop: Live Preview
              - CLI desktop: Terminal song song (rộng rãi cho traceback/output dài)
              - Mobile: tab Xem / Mã đích / Terminal */}
          <div
            data-testid="right-workspace-pane"
            className={`${
              mobileView === 'preview' || mobileView === 'code' || mobileView === 'terminal'
                ? 'flex w-full'
                : 'hidden'
            } ${
              isWebMode
                ? webTerminalState === 'maximized'
                  ? 'lg:hidden'
                  : 'lg:flex lg:w-auto lg:shrink-0 lg:basis-[var(--right-basis)]'
                : cliTerminalState === 'maximized'
                  ? 'lg:flex lg:flex-1 lg:w-full'
                  : cliTerminalState === 'collapsed'
                    ? 'lg:hidden'
                    : 'lg:flex lg:w-auto lg:shrink-0 lg:basis-[var(--right-basis)]'
            } min-h-0 min-w-0 flex-col`}
            style={{ ['--right-basis' as string]: `${Math.round(activeRightRatio * 100)}%` }}
          >
            {/* Desktop Web: Live Preview (chỉ mount trên desktop) */}
            {isDesktop && isWebMode && (
              <div className="flex h-full min-h-0 w-full flex-col">
                <PreviewPane
                  mode="preview"
                  targetLang={targetLang}
                  identifierMode={identifierMode}
                  isUniversalFile={isUniversalFile}
                  universalLang={activeFile?.universalLang}
                  codeViewMode={codeViewMode}
                  activeFileName={activeFile?.name ?? ''}
                  transpiled={transpiled}
                  companionCode={companionCode}
                  companionReplacedCount={universalVi?.replacedCount ?? 0}
                  srcDoc={srcDoc}
                  iframeKey={iframeKey}
                  hasRunOnce={hasRunOnce}
                  isRunningPython={isRunningPython}
                  pyodideReady={pyodideReady}
                  pythonVisual={pythonVisual}
                  inspectHover={inspectHover}
                  outlineAll={outlineAll}
                  hoveredLine={hoveredLine}
                  isLinkedHtmlPreview={Boolean(linkedHostHtml)}
                  iframeRef={previewIframeRef}
                  onToggleInspectHover={handleToggleInspectHover}
                  onToggleOutlineAll={handleToggleOutlineAll}
                  onClearPythonVisual={clearPythonVisual}
                  onRun={handleRun}
                  onStop={handleStop}
                  onOpenCodeView={() => setEditorSubTab('code')}
                />
              </div>
            )}

            {/* Desktop CLI: Terminal song song bên phải (chỉ mount trên desktop) */}
            {isDesktop && !isWebMode && (
              <div className="flex h-full min-h-0 w-full flex-col">
                <TerminalPanel
                  logs={logs}
                  isRunning={isRunning}
                  isMaximized={cliTerminalState === 'maximized'}
                  runtimeBanner={cliBanner}
                  supportsPty={supportsPty}
                  ptyCwd={localFolderRoot}
                  ptyFolderName={localFolderName}
                  onNotify={themLog}
                  onStop={handleStop}
                  onClear={clearLogs}
                  onJumpToLine={(line) => {
                    setEditorSubTab('edit');
                    editorRef.current?.revealLine(line);
                  }}
                  onCollapse={() => setCliTerminalState('collapsed')}
                  onToggleMaximize={() =>
                    setCliTerminalState((s) => (s === 'maximized' ? 'open' : 'maximized'))
                  }
                />
              </div>
            )}

            {/* Mobile: Xem / Mã đích / Terminal (chỉ mount dưới 1024px để tránh trùng iframe sandbox) */}
            {!isDesktop && (
              <div className="flex h-full min-h-0 w-full flex-col">
                {mobileView === 'terminal' ? (
                  <TerminalPanel
                    logs={logs}
                    isRunning={isRunning}
                    runtimeBanner={cliBanner}
                    supportsPty={supportsPty}
                    ptyCwd={localFolderRoot}
                    ptyFolderName={localFolderName}
                    onNotify={themLog}
                    onStop={handleStop}
                    onClear={clearLogs}
                    onJumpToLine={(line) => {
                      editorRef.current?.revealLine(line);
                      setMobileView('editor');
                    }}
                  />
                ) : (
                  <PreviewPane
                    mode={mobileView === 'code' ? 'code' : 'preview'}
                    targetLang={targetLang}
                    identifierMode={identifierMode}
                    isUniversalFile={isUniversalFile}
                    universalLang={activeFile?.universalLang}
                    codeViewMode={codeViewMode}
                    activeFileName={activeFile?.name ?? ''}
                    transpiled={transpiled}
                    companionCode={companionCode}
                    companionReplacedCount={universalVi?.replacedCount ?? 0}
                    srcDoc={srcDoc}
                    iframeKey={iframeKey}
                    hasRunOnce={hasRunOnce}
                    isRunningPython={isRunningPython}
                    pyodideReady={pyodideReady}
                    pythonVisual={pythonVisual}
                    inspectHover={inspectHover}
                    outlineAll={outlineAll}
                    hoveredLine={hoveredLine}
                    isLinkedHtmlPreview={Boolean(linkedHostHtml)}
                    iframeRef={previewIframeRef}
                    onToggleInspectHover={handleToggleInspectHover}
                    onToggleOutlineAll={handleToggleOutlineAll}
                    onClearPythonVisual={clearPythonVisual}
                    onRun={handleRun}
                    onStop={handleStop}
                    onOpenCodeView={() => setMobileView('code')}
                  />
                )}
              </div>
            )}
          </div>

          {/* Thanh dọc mỏng khi người dùng thu gọn Terminal ở chế độ CLI trên desktop */}
          {isDesktop && !isWebMode && cliTerminalState === 'collapsed' && (
            <button
              type="button"
              onClick={() => setCliTerminalState('open')}
              aria-label="Mở lại khung Terminal"
              data-testid="cli-terminal-collapsed-rail"
              className="flex w-9 shrink-0 flex-col items-center justify-center gap-3 border-l border-[#2a2e39] bg-[#171920] text-gray-400 transition-colors hover:bg-[#222631] hover:text-gray-100"
            >
              <TerminalSquare className="h-4 w-4" aria-hidden="true" />
              {unreadBadge.total > 0 && (
                <span
                  key={badgePulseKey}
                  className={`rounded px-1 text-[10px] font-bold tabular-nums vc-badge-pulse ${
                    unreadBadge.errors > 0
                      ? 'bg-rose-600/80 text-white'
                      : 'bg-sky-600/80 text-white'
                  }`}
                >
                  {unreadBadge.errors > 0 ? unreadBadge.errors : unreadBadge.total}
                </span>
              )}
              <span className="text-[11px] font-medium [writing-mode:vertical-rl]">Terminal</span>
            </button>
          )}
        </div>

        {/* Sandbox ẩn dành cho JavaScript / TypeScript thuần trên desktop (chỉ 1 iframe duy nhất) */}
        {isDesktop &&
          !isWebMode &&
          !isExternalRuntime &&
          (targetLang === 'javascript' || targetLang === 'typescript') &&
          hasRunOnce && (
            <iframe
              key={iframeKey}
              title={targetLang === 'typescript' ? 'TypeScript Sandbox VNCODE' : 'JavaScript Sandbox VNCODE'}
              sandbox="allow-scripts"
              allow="autoplay"
              srcDoc={srcDoc}
              data-testid="js-hidden-sandbox"
              className="hidden"
            />
          )}

        {/* Chế độ Web (HTML/JS) trên desktop: Terminal mỏng dưới đáy (mặc định thu gọn, KHÔNG tự bung) */}
        {isWebMode && (
          <div
            className={`hidden flex-col lg:flex ${
              webTerminalState === 'maximized' ? 'min-h-0 flex-1' : 'shrink-0'
            }`}
          >
            {webTerminalState === 'collapsed' ? (
              <div
                data-testid="web-terminal-collapsed-bar"
                className="flex h-8 shrink-0 items-center justify-between border-t border-[#2a2e39] bg-[#171920] px-3"
              >
                <button
                  type="button"
                  onClick={() => setWebTerminalState('open')}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs text-gray-300 hover:text-white"
                >
                  <TerminalSquare className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
                  <span className="font-medium">Terminal</span>
                  <span className="text-[11px] tabular-nums text-gray-500">{logs.length}</span>
                  {badgeText && (
                    <span
                      key={badgePulseKey}
                      data-testid="web-terminal-badge"
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums vc-badge-pulse ${
                        unreadBadge.errors > 0
                          ? 'bg-rose-600/25 text-rose-300 border border-rose-500/40'
                          : unreadBadge.warns > 0
                            ? 'bg-amber-600/25 text-amber-300 border border-amber-500/40'
                            : 'bg-sky-600/25 text-sky-300 border border-sky-500/40'
                      }`}
                    >
                      {badgeText}
                    </span>
                  )}
                </button>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setWebTerminalState('open')}
                    aria-label="Mở rộng Terminal"
                    title="Mở rộng Terminal"
                    className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-gray-400 hover:bg-[#262a35] hover:text-gray-100"
                  >
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mở rộng</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWebTerminalState('maximized')}
                    aria-label="Phóng to Terminal"
                    title="Phóng to Terminal"
                    className="rounded p-1 text-gray-400 hover:bg-[#262a35] hover:text-gray-100"
                  >
                    <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <>
                {webTerminalState === 'open' && (
                  <div
                    role="separator"
                    tabIndex={0}
                    aria-orientation="horizontal"
                    aria-label="Kéo thay đổi chiều cao Terminal"
                    aria-valuemin={110}
                    aria-valuemax={520}
                    aria-valuenow={Math.round(layoutSizes.terminalHeight)}
                    onPointerDown={startResizeTerminal}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowUp') {
                        setLayoutSizes((p) => ({
                          ...p,
                          terminalHeight: Math.min(520, p.terminalHeight + 16),
                        }));
                      }
                      if (e.key === 'ArrowDown') {
                        setLayoutSizes((p) => ({
                          ...p,
                          terminalHeight: Math.max(110, p.terminalHeight - 16),
                        }));
                      }
                    }}
                    className="h-1 shrink-0 cursor-row-resize touch-none bg-[#2a2e39] transition-colors hover:bg-blue-500/60 focus-visible:bg-blue-500"
                  />
                )}
                <div
                  className={
                    webTerminalState === 'maximized'
                      ? 'flex min-h-0 flex-1 flex-col border-t border-[#2a2e39]'
                      : 'shrink-0 border-t border-[#2a2e39]'
                  }
                  style={
                    webTerminalState === 'maximized'
                      ? undefined
                      : { height: `${layoutSizes.terminalHeight}px` }
                  }
                >
                  <TerminalPanel
                    logs={logs}
                    isRunning={isRunning}
                    isMaximized={webTerminalState === 'maximized'}
                    supportsPty={supportsPty}
                    ptyCwd={localFolderRoot}
                    ptyFolderName={localFolderName}
                    onNotify={themLog}
                    onStop={handleStop}
                    onClear={clearLogs}
                    onJumpToLine={(line) => {
                      setEditorSubTab('edit');
                      editorRef.current?.revealLine(line);
                    }}
                    onCollapse={() => setWebTerminalState('collapsed')}
                    onToggleMaximize={() =>
                      setWebTerminalState((s) => (s === 'maximized' ? 'open' : 'maximized'))
                    }
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <AppModals
        files={files}
        activeId={activeId}
        localFolderName={localFolderName}
        dirtyFileCount={dirtyFileIds.size}
        quickOpenOpen={quickOpenOpen}
        shortcutsOpen={shortcutsOpen}
        githubModalOpen={githubModalOpen}
        sampleLibraryOpen={sampleLibraryOpen}
        urlModalOpen={urlModalOpen}
        pendingImport={pendingImport}
        deleteTarget={deleteTarget}
        syncConfirmOpen={syncConfirmOpen}
        clearProjectConfirmOpen={clearProjectConfirmOpen}
        onCloseQuickOpen={() => setQuickOpenOpen(false)}
        onCloseShortcuts={() => setShortcutsOpen(false)}
        onCloseGitHub={() => setGithubModalOpen(false)}
        onCloseSampleLibrary={() => setSampleLibraryOpen(false)}
        onCloseUrl={() => setUrlModalOpen(false)}
        onSelectFile={handleSelectFile}
        onOpenExistingSampleFile={(fileId) => {
          handleSelectFile(fileId);
          setEditorSubTab('edit');
          setMobileView('editor');
        }}
        onImportUniversalFiles={handleImportUniversalFiles}
        onImportUrlFiles={handleImportUrlFiles}
        onLoadOfflineSamples={handleLoadOfflineSamples}
        onLoadSamples={handleLoadSamples}
        onResolveImport={(strategy) => {
          if (!pendingImport) return;
          apDungNhapTep(
            pendingImport.files,
            pendingImport.summary,
            strategy,
            pendingImport.switchToVi,
            pendingImport.autoRunPreview
          );
          setPendingImport(null);
        }}
        onCancelImport={() => {
          setPendingImport(null);
          themLog('system', 'Đã hủy nhập tệp vì trùng đường dẫn.');
        }}
        onConfirmDeleteFile={() => void handleConfirmDeleteFile()}
        onCancelDeleteFile={() => setDeleteTarget(null)}
        onConfirmSyncLocal={() => void performSyncLocalFolder()}
        onCancelSyncLocal={() => setSyncConfirmOpen(false)}
        onConfirmClearProject={handleConfirmClearProject}
        onCancelClearProject={() => setClearProjectConfirmOpen(false)}
      />
    </div>
  );
}
