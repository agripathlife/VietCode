import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Code2, Eye, FolderOpen, TerminalSquare } from 'lucide-react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { EditorPane, type EditorPaneHandle } from './components/EditorPane';
import { ExplorerPanel } from './components/ExplorerPanel';
import { GitHubImportModal } from './components/GitHubImportModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PreviewPane, type RightTab } from './components/PreviewPane';
import { PWAUpdatePrompt } from './components/PWAUpdatePrompt';
import { TerminalPanel } from './components/TerminalPanel';
import { TopBar } from './components/TopBar';
import { TuDienPanel } from './components/TuDienPanel';
import { taoMauDaNgonNgu } from './data/mauDaNgonNgu';
import { ghepTepWebCucBo } from './runtime/ghepDuAnWeb';
import { chayCodePython, daNapPyodide } from './runtime/pyodideRunner';
import {
  taoSrcDocHtml,
  taoSrcDocJavaScript,
  type RuntimeBridgeMessage,
} from './runtime/taoSrcDoc';
import {
  kiemTraVaBaoVeBoNho,
  luuDuAnVaoIndexedDB,
  nhapTepTuThietBi,
  taiDuAnTuIndexedDB,
  taoBanDoChuKyTep,
  xuatDuAnRaZip,
} from './storage/khoDuAn';
import { chuyenHtmlCssThongMinh } from './transpiler/htmlCssTranspiler';
import { suyLuanNgonNguTuTenFile, transpileVietnamese } from './transpiler/transpiler';
import {
  chuyenSangTiengViet,
  chuyenVeMaGoc,
  layProfileNgonNgu,
  nhanDienNgonNguTuTenFile,
} from './transpiler/universal/universalEngine';
import type { CodeViewMode, IdentifierMode, LogEntry, ProjectFile, TargetLang } from './types';

type SidebarTab = 'explorer' | 'dictionary';
type MobileView = 'files' | 'editor' | 'preview' | 'dictionary';

function taoThoiGian(): string {
  return new Date().toLocaleTimeString('vi-VN', { hour12: false });
}

function taoLogId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [hydrated, setHydrated] = useState(false);

  const [identifierMode, setIdentifierMode] = useState<IdentifierMode>('khong_dau');
  const [codeViewMode, setCodeViewMode] = useState<CodeViewMode>('vi');
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('explorer');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [rightTab, setRightTab] = useState<RightTab>('code');
  const [terminalOpen, setTerminalOpen] = useState(true);
  const [mobileView, setMobileView] = useState<MobileView>('editor');
  const [githubModalOpen, setGithubModalOpen] = useState(false);

  // Kích thước các khung chia (desktop)
  const [sidebarWidth, setSidebarWidth] = useState(250);
  const [rightPaneRatio, setRightPaneRatio] = useState(0.42);
  const [terminalHeight, setTerminalHeight] = useState(185);

  // Runtime & Log
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [srcDoc, setSrcDoc] = useState('');
  const [iframeKey, setIframeKey] = useState(0);
  const [hasRunOnce, setHasRunOnce] = useState(false);
  const [isRunningPython, setIsRunningPython] = useState(false);
  const [pyodideReady, setPyodideReady] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectFile | null>(null);

  const activeRunIdRef = useRef<string>('');
  const runLogCountRef = useRef<number>(0);
  const runLogCappedRef = useRef<boolean>(false);
  const savedSignaturesRef = useRef<Map<string, string>>(new Map());
  const editorRef = useRef<EditorPaneHandle>(null);
  const mainRowRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);

  const themLog = useCallback(
    (level: LogEntry['level'], message: string, vnLine?: number, sourceFile?: string) => {
      setLogs((prev) => [
        ...prev.slice(-299),
        {
          id: taoLogId(),
          level,
          message,
          timestamp: taoThoiGian(),
          vnLine,
          sourceFile,
        },
      ]);
    },
    []
  );

  // Khôi phục dự án từ IndexedDB (tự di trú từ v1 sang lưu riêng từng tệp v2) và bảo vệ bộ nhớ bền vững
  useEffect(() => {
    let active = true;
    taiDuAnTuIndexedDB().then((snapshot) => {
      if (!active) return;
      savedSignaturesRef.current = taoBanDoChuKyTep(snapshot.files);
      setFiles(snapshot.files);
      setOpenIds(snapshot.openIds);
      setActiveId(snapshot.activeId);
      setHydrated(true);
      const first = snapshot.files.find((f) => f.id === snapshot.activeId);
      if (first && first.targetLang === 'html') {
        setRightTab('preview');
      }
      themLog(
        'system',
        'VietCode PWA đã sẵn sàng. Bấm Ctrl+Enter (hoặc F5) để chạy mã, hoặc nhấn biểu tượng nhánh Git để mở repo GitHub bất kỳ.'
      );
      kiemTraVaBaoVeBoNho().then((quota) => {
        if (!active) return;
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
  }, [themLog]);

  // Tự lưu tăng dần xuống IndexedDB (chỉ ghi những tệp vừa sửa hoặc mới, debounce 300ms)
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      luuDuAnVaoIndexedDB(files, openIds, activeId, savedSignaturesRef.current).then((nextSigs) => {
        savedSignaturesRef.current = nextSigs;
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [files, openIds, activeId, hydrated]);

  // Nhận log từ iframe sandbox thông qua postMessage (kèm chặn tràn log ở phía trang chính)
  useEffect(() => {
    const MAX_PARENT_LOGS = 260;
    const handleMessage = (event: MessageEvent<RuntimeBridgeMessage>) => {
      const data = event.data;
      if (!data || data.source !== 'vietcode-sandbox') return;
      if (!activeRunIdRef.current || data.runId !== activeRunIdRef.current) return;
      if (runLogCountRef.current >= MAX_PARENT_LOGS) {
        if (!runLogCappedRef.current) {
          runLogCappedRef.current = true;
          themLog('warn', 'Đã tạm ngừng nhận thêm log từ sandbox để bảo vệ giao diện. Bấm Dừng để ngắt mã.');
        }
        return;
      }
      runLogCountRef.current += 1;
      themLog(data.level, data.message, data.vnLine);
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [themLog]);

  const activeFile = useMemo(
    () => files.find((f) => f.id === activeId) ?? null,
    [files, activeId]
  );

  const isUniversalFile = Boolean(activeFile?.origin === 'universal' && activeFile.universalLang);
  const targetLang: TargetLang = activeFile?.targetLang ?? 'javascript';
  const isExternalRuntime =
    isUniversalFile && activeFile?.universalLang
      ? layProfileNgonNgu(activeFile.universalLang).runtime === 'external'
      : targetLang === 'rust' || targetLang === 'c' || targetLang === 'cpp';
  const isRunning = isRunningPython || (hasRunOnce && targetLang !== 'python' && !isExternalRuntime);

  const rawActiveContent = activeFile?.content ?? '';
  const [debouncedPreviewContent, setDebouncedPreviewContent] = useState(rawActiveContent);

  // Tệp nhỏ (< 1500 ký tự) chuyển mã tức thì; tệp lớn debounce 180ms để gõ không giật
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

  // Với file phổ quát (GitHub / Rust / C / C++ / TS):
  // file.content LUÔN giữ mã gốc hợp lệ. Khi xem ở chế độ 'vi', ta hiển thị bản ánh xạ 1-1 tiếng Việt.
  const universalVi = useMemo(() => {
    if (!isUniversalFile || !activeFile?.universalLang) return null;
    return chuyenSangTiengViet(activeFile.content, activeFile.universalLang);
  }, [isUniversalFile, activeFile?.content, activeFile?.universalLang]);

  const editorDisplayValue = useMemo(() => {
    if (!activeFile) return '';
    if (isUniversalFile && codeViewMode === 'vi' && universalVi) {
      return universalVi.code;
    }
    return activeFile.content;
  }, [activeFile, isUniversalFile, codeViewMode, universalVi]);

  const companionCode = useMemo(() => {
    if (!activeFile || !isUniversalFile) return '';
    return codeViewMode === 'vi' ? activeFile.content : universalVi?.code ?? activeFile.content;
  }, [activeFile, isUniversalFile, codeViewMode, universalVi]);

  // Chuyển mã real-time (debounce với tệp lớn) cho tab Mã đích của file .vn
  const transpiled = useMemo(
    () =>
      isUniversalFile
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
    [isUniversalFile, activeFile?.content, previewSourceContent, targetLang, identifierMode, universalVi]
  );

  const handleSelectFile = useCallback(
    (id: string) => {
      const found = files.find((f) => f.id === id);
      if (!found) return;
      if (id !== activeId) {
        setHasRunOnce(false);
        setSrcDoc('');
      }
      setActiveId(id);
      setOpenIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      if (found.origin === 'universal') {
        setRightTab('code');
      } else if (found.targetLang === 'html') {
        setRightTab('preview');
      } else if (
        found.targetLang === 'python' ||
        found.targetLang === 'rust' ||
        found.targetLang === 'c' ||
        found.targetLang === 'cpp'
      ) {
        setRightTab('code');
      }
      setMobileView('editor');
    },
    [files, activeId]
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
          // Nếu đang sửa file phổ quát ở chế độ Tiếng Việt -> quy đổi ngược 1-1 về mã gốc để lưu
          if (f.origin === 'universal' && f.universalLang && codeViewMode === 'vi') {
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
      setHasRunOnce(false);
      setSrcDoc('');
      setFiles((prev) =>
        prev.map((f) =>
          f.id === activeFile.id ? { ...f, targetLang: lang, updatedAt: Date.now() } : f
        )
      );
      if (lang === 'html') {
        setRightTab('preview');
      } else {
        setRightTab('code');
      }
      const label =
        lang === 'html'
          ? 'HTML/JS'
          : lang === 'javascript'
            ? 'JavaScript'
            : lang === 'python'
              ? 'Python'
              : lang === 'rust'
                ? 'Rust'
                : lang === 'cpp'
                  ? 'C++'
                  : 'C';
      themLog('system', `Đã chuyển đầu ra của ${activeFile.name} sang ${label}. Xem mã tương ứng ở tab Mã đích.`);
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
          universalLang === 'python' ? 'python' : universalLang === 'html' ? 'html' : 'javascript';
        const starter =
          universalLang === 'rust'
            ? `fn main() {\n    println!("Xin chào từ Rust!");\n}\n`
            : universalLang === 'c'
              ? `#include <stdio.h>\n\nint main(void) {\n    printf("Xin chào từ C!\\n");\n    return 0;\n}\n`
              : universalLang === 'cpp'
                ? `#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Xin chào từ C++!" << endl;\n    return 0;\n}\n`
                : universalLang === 'python'
                  ? `def main():\n    print("Xin chào từ Python!")\n\nmain()\n`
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
        setRightTab('code');
        setMobileView('editor');
        themLog('system', `Đã tạo tệp phổ quát ${finalName} (tự bật chế độ Tiếng Việt ↔ Mã gốc).`);
        return;
      }

      const lang = suyLuanNgonNguTuTenFile(finalName);
      const defaultContent =
        lang === 'python'
          ? `# Tệp Python mới: ${finalName}\nin_ra("Xin chào từ Python tiếng Việt!")\n`
          : lang === 'html'
            ? `<!tài_liệu trang_web>\n<trang_web ngôn_ngữ="vi">\n<đầu_trang>\n  <siêu_dữ_liệu bảng_mã="UTF-8" />\n  <tiêu_đề>${finalName}</tiêu_đề>\n  <định_dạng>\n    nội_dung_web {\n      cách_tính_khung: tính_cả_viền;\n      phông_chữ: system-ui, sans-serif;\n      đệm_trong: 24px;\n      nền: #0f172a;\n      màu_chữ: #f8fafc;\n    }\n  </định_dạng>\n</đầu_trang>\n<nội_dung_web>\n  <tiêu_đề_2>Xin chào từ ${finalName}</tiêu_đề_2>\n  <đoạn_văn>Tệp web tiếng Việt mới đã sẵn sàng để chỉnh sửa!</đoạn_văn>\n  <mã_lệnh>\n    in_ra("HTML/CSS/JS tiếng Việt đã chạy!");\n  </mã_lệnh>\n</nội_dung_web>\n</trang_web>\n`
            : `// Tệp tiếng Việt phổ quát: ${finalName}\nhằng lời_chào = "Xin chào VietCode!";\nin_ra(lời_chào);\n`;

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
      setMobileView('editor');
      themLog('system', `Đã tạo tệp ${newFile.folder ? `${newFile.folder}/` : ''}${newFile.name}`);
    },
    [themLog]
  );

  const handleRenameFile = useCallback(
    (id: string, newName: string) => {
      const isVnFile = newName.toLowerCase().endsWith('.vn');
      const universalLang = isVnFile ? undefined : nhanDienNgonNguTuTenFile(newName);
      const lang = isVnFile
        ? suyLuanNgonNguTuTenFile(newName)
        : universalLang === 'python'
          ? 'python'
          : universalLang === 'html'
            ? 'html'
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
                updatedAt: Date.now(),
              }
            : f
        )
      );
      themLog('system', `Đã đổi tên thành ${newName}`);
    },
    [themLog]
  );

  const handleConfirmDeleteFile = useCallback(() => {
    if (!deleteTarget) return;
    const deletedId = deleteTarget.id;
    const deletedName = deleteTarget.name;

    setFiles((prev) => prev.filter((f) => f.id !== deletedId));
    setOpenIds((prev) => {
      const next = prev.filter((id) => id !== deletedId);
      if (activeId === deletedId) {
        setActiveId(next[next.length - 1] ?? '');
      }
      return next;
    });
    setDeleteTarget(null);
    themLog('system', `Đã xóa tệp ${deletedName}`);
  }, [deleteTarget, activeId, themLog]);

  const handleImportUniversalFiles = useCallback(
    (imported: ProjectFile[], summary: string) => {
      if (imported.length === 0) return;
      setFiles((prev) => [...prev, ...imported]);
      setOpenIds((prev) => [...prev, imported[0].id]);
      setActiveId(imported[0].id);
      setCodeViewMode('vi');
      setRightTab('code');
      setMobileView('editor');
      themLog('system', summary);
    },
    [themLog]
  );

  const handleLoadOfflineSamples = useCallback(() => {
    const samples = taoMauDaNgonNgu();
    const existingNames = new Set(files.filter((f) => f.folder === 'da_ngon_ngu').map((f) => f.name));
    const fresh = samples.filter((s) => !existingNames.has(s.name));
    if (fresh.length === 0) {
      const rustFile = files.find((f) => f.folder === 'da_ngon_ngu' && f.name === 'xin_chao.rs');
      if (rustFile) {
        setActiveId(rustFile.id);
        setOpenIds((prev) => (prev.includes(rustFile.id) ? prev : [...prev, rustFile.id]));
        setCodeViewMode('vi');
        setRightTab('code');
      }
      themLog('info', 'Bộ mẫu đa ngôn ngữ (Rust, C, C++, TypeScript) đã có sẵn trong thư mục da_ngon_ngu.');
      return;
    }
    handleImportUniversalFiles(
      fresh,
      `Đã nạp ${fresh.length} tệp mẫu đa ngôn ngữ (Rust, C, C++, TypeScript) vào thư mục da_ngon_ngu/.`
    );
  }, [files, handleImportUniversalFiles, themLog]);

  const handleExportZip = useCallback(async () => {
    if (files.length === 0) {
      themLog('warn', 'Không có tệp nào để xuất ZIP.');
      return;
    }
    try {
      await xuatDuAnRaZip(files, 'vietcode-du-an.zip');
      themLog(
        'system',
        `Đã đóng gói và tải xuống ${files.length} tệp (giữ nguyên mã gốc cho các tệp GitHub/đa ngôn ngữ).`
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

        // Tự bật chế độ song ánh phổ quát cho mọi file không có đuôi .vn
        const normalized = result.files.map((f) => {
          if (f.name.toLowerCase().endsWith('.vn')) return { ...f, origin: 'vn' as const };
          const universalLang = nhanDienNgonNguTuTenFile(f.name);
          const mappedTarget: TargetLang =
            universalLang === 'python'
              ? 'python'
              : universalLang === 'html' || universalLang === 'css'
                ? 'html'
                : 'javascript';
          return { ...f, origin: 'universal' as const, universalLang, targetLang: mappedTarget };
        });

        setFiles((prev) => [...prev, ...normalized]);
        setOpenIds((prev) => [...prev, normalized[0].id]);
        setActiveId(normalized[0].id);
        setMobileView('editor');
        if (normalized[0].origin === 'universal') {
          setCodeViewMode('vi');
          setRightTab('code');
        } else if (normalized[0].targetLang === 'html') {
          setRightTab('preview');
        }

        const extras: string[] = [];
        if (result.skippedBinary > 0) extras.push(`bỏ qua ${result.skippedBinary} tệp nhị phân`);
        if (result.skippedTooLarge > 0) extras.push(`bỏ qua ${result.skippedTooLarge} tệp > 2MB`);
        if (result.skippedSystem > 0) extras.push(`bỏ qua ${result.skippedSystem} tệp hệ thống`);
        const suffix = extras.length > 0 ? ` (${extras.join(', ')})` : '';
        themLog('system', `Đã tải lên ${normalized.length} tệp từ thiết bị${suffix}.`);
      } catch (err) {
        themLog('error', `Lỗi khi tải tệp: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [themLog]
  );

  const handleConvertWebToVi = useCallback(() => {
    if (!activeFile) return;
    if (isUniversalFile) {
      setCodeViewMode('vi');
      themLog('system', `Đã chuyển góc nhìn ${activeFile.name} sang tiếng Việt có dấu (mã gốc vẫn giữ nguyên 100%).`);
      return;
    }
    const res = chuyenHtmlCssThongMinh(activeFile.content, activeFile.name, 'to-vi');
    if (res.replacedCount === 0 || res.code === activeFile.content) {
      themLog('info', `Không tìm thấy thẻ hoặc thuộc tính HTML/CSS tiếng Anh nào cần đổi trong ${activeFile.name}.`);
      return;
    }
    setFiles((prev) =>
      prev.map((f) => (f.id === activeFile.id ? { ...f, content: res.code, updatedAt: Date.now() } : f))
    );
    themLog('system', `Đã đổi ${res.replacedCount} thẻ/thuộc tính HTML & CSS trong ${activeFile.name} sang tiếng Việt có dấu.`);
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
      prev.map((f) => (f.id === activeFile.id ? { ...f, content: res.code, updatedAt: Date.now() } : f))
    );
    themLog('system', `Đã chuyển ${res.replacedCount} thẻ/thuộc tính trong ${activeFile.name} về HTML/CSS chuẩn.`);
  }, [activeFile, isUniversalFile, themLog]);

  const handleRun = useCallback(async () => {
    if (!activeFile) {
      themLog('warn', 'Vui lòng chọn hoặc tạo một tệp trước khi chạy.');
      return;
    }

    setTerminalOpen(true);

    // Tệp phổ quát: luôn thực thi mã gốc (activeFile.content đã được đồng bộ 2 chiều)
    if (isUniversalFile && activeFile.universalLang) {
      const profile = layProfileNgonNgu(activeFile.universalLang);
      if (profile.runtime === 'external') {
        setRightTab('preview');
        if (window.innerWidth < 1024) setMobileView('preview');
        const cmd = profile.runCommandHint?.replace('{file}', activeFile.name) ?? '';
        themLog(
          'info',
          `[${profile.label}] Đã giữ nguyên mã gốc 100%. Trình duyệt không có trình biên dịch ${profile.shortLabel} cục bộ — chạy bằng lệnh: ${cmd}`
        );
        return;
      }
    }

    // Đích Rust / C / C++ trên tệp .vn: hiển thị lệnh biên dịch sạch & không giả vờ chạy native
    if (!isUniversalFile && (targetLang === 'rust' || targetLang === 'c' || targetLang === 'cpp')) {
      const profile = layProfileNgonNgu(targetLang);
      const base = activeFile.name.replace(/(\.(py|html|rs|cpp|c))?\.vn$/i, '') || 'chuong_trinh';
      const outName = `${base}.${targetLang === 'rust' ? 'rs' : targetLang === 'cpp' ? 'cpp' : 'c'}`;
      const rawCmd = profile.runCommandHint?.replace('{file}', outName) ?? '';
      const cleanCmd = rawCmd.replace(/\s*\([^)]+\)\s*$/, '').trim();
      setRightTab('preview');
      if (window.innerWidth < 1024) setMobileView('preview');
      if (transpiled.warnings.length > 0) {
        themLog('warn', transpiled.warnings[0]);
      }
      themLog(
        'info',
        `[${profile.label}] Đã sinh mã ${profile.label} từ tiếng Việt. Trình duyệt không có trình biên dịch ${profile.shortLabel} cục bộ — chạy bằng lệnh: ${cleanCmd}`
      );
      return;
    }

    setHasRunOnce(true);
    const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    activeRunIdRef.current = runId;
    runLogCountRef.current = 0;
    runLogCappedRef.current = false;

    // Luôn tính mới từ nội dung hiện tại để bấm Ctrl+Enter ngay sau khi gõ không chạy mã cũ
    const freshTranspiled = isUniversalFile
      ? null
      : transpileVietnamese(activeFile.content, targetLang, identifierMode);
    const codeToRun = isUniversalFile ? activeFile.content : freshTranspiled!.code;
    const runWarnings = isUniversalFile ? [] : freshTranspiled!.warnings;
    const runLabel = isUniversalFile
      ? `Chạy mã gốc ${activeFile.name}`
      : `Chạy ${activeFile.name} (${targetLang === 'python' ? 'Python' : targetLang === 'html' ? 'HTML/JS' : 'JavaScript'})`;

    themLog('system', `▶ ${runLabel}`);
    if (runWarnings.length > 0) {
      themLog('warn', runWarnings[0]);
    }

    if (targetLang === 'python') {
      setIsRunningPython(true);
      try {
        await chayCodePython(codeToRun, {
          onStatus: (msg) => {
            if (activeRunIdRef.current !== runId) return;
            themLog('system', msg);
          },
          onStdout: (line) => {
            if (activeRunIdRef.current !== runId) return;
            themLog('log', line);
          },
          onStderr: (line, vnLine) => {
            if (activeRunIdRef.current !== runId) return;
            themLog('error', line, vnLine, activeFile.name);
          },
        });
        setPyodideReady(daNapPyodide());
      } catch (err) {
        if (activeRunIdRef.current === runId) {
          themLog('error', err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (activeRunIdRef.current === runId) {
          setIsRunningPython(false);
        }
      }
      return;
    }

    if (targetLang === 'html') {
      const bundled = ghepTepWebCucBo(codeToRun, activeFile, files, identifierMode);
      const totalInlined = bundled.inlinedCss.length + bundled.inlinedJs.length;
      if (totalInlined > 0) {
        const parts = [...bundled.inlinedCss, ...bundled.inlinedJs];
        themLog('system', `Đã tự ghép ${totalInlined} tệp cục bộ vào bản xem trước: ${parts.join(', ')}`);
      }
      if (bundled.missingRefs.length > 0) {
        themLog(
          'warn',
          `Không tìm thấy tệp tham chiếu trong dự án: ${bundled.missingRefs.join(', ')}`
        );
      }
      setSrcDoc(taoSrcDocHtml(bundled.html, runId));
      setIframeKey((k) => k + 1);
      setRightTab('preview');
      if (window.innerWidth < 1024) setMobileView('preview');
      return;
    }

    // JavaScript
    setSrcDoc(taoSrcDocJavaScript(codeToRun, runId));
    setIframeKey((k) => k + 1);
  }, [
    activeFile,
    files,
    identifierMode,
    isUniversalFile,
    targetLang,
    transpiled.code,
    transpiled.warnings,
    themLog,
  ]);

  const handleStop = useCallback(() => {
    const wasPython = isRunningPython;
    activeRunIdRef.current = '';
    runLogCountRef.current = 0;
    runLogCappedRef.current = false;
    setIsRunningPython(false);
    setHasRunOnce(false);
    setSrcDoc('');
    setIframeKey((k) => k + 1);
    themLog(
      'system',
      wasPython
        ? 'Đã ngắt nhận kết quả từ phiên Python hiện tại (lưu ý: vòng lặp Python đồng bộ đang chạy trên luồng chính sẽ tự dừng khi kết thúc).'
        : 'Đã dừng chương trình và ngắt khung sandbox hiện tại.'
    );
  }, [isRunningPython, themLog]);

  // Phím tắt toàn cục Ctrl+Enter / F5
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleRun();
      } else if (e.key === 'F5') {
        e.preventDefault();
        handleRun();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRun]);

  // Kéo thay đổi độ rộng sidebar trái (Pointer Events hỗ trợ cả chuột và cảm ứng)
  const startResizeSidebar = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    const onMove = (ev: PointerEvent) => {
      const next = Math.min(420, Math.max(190, startWidth + (ev.clientX - startX)));
      setSidebarWidth(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Kéo thay đổi tỉ lệ giữa Editor và Right Pane
  const startResizeRightPane = (e: React.PointerEvent) => {
    e.preventDefault();
    const row = mainRowRef.current;
    if (!row) return;
    const startX = e.clientX;
    const rect = row.getBoundingClientRect();
    const available = rect.width - (sidebarOpen ? sidebarWidth : 0);
    const startRatio = rightPaneRatio;
    const onMove = (ev: PointerEvent) => {
      if (available <= 300) return;
      const delta = (startX - ev.clientX) / available;
      const next = Math.min(0.65, Math.max(0.25, startRatio + delta));
      setRightPaneRatio(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Kéo thay đổi chiều cao Terminal
  const startResizeTerminal = (e: React.PointerEvent) => {
    e.preventDefault();
    const ws = workspaceRef.current;
    if (!ws) return;
    const startY = e.clientY;
    const startHeight = terminalHeight;
    const maxH = Math.max(200, ws.getBoundingClientRect().height * 0.6);
    const onMove = (ev: PointerEvent) => {
      const next = Math.min(maxH, Math.max(100, startHeight + (startY - ev.clientY)));
      setTerminalHeight(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#14151a] text-gray-100 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <TopBar
        isUniversalFile={isUniversalFile}
        universalLang={activeFile?.universalLang}
        codeViewMode={codeViewMode}
        targetLang={targetLang}
        identifierMode={identifierMode}
        sidebarOpen={sidebarOpen}
        terminalOpen={terminalOpen}
        isRunningPython={isRunningPython}
        isRunning={isRunning}
        onTargetLangChange={handleTargetLangChange}
        onIdentifierModeChange={setIdentifierMode}
        onCodeViewModeChange={setCodeViewMode}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onToggleTerminal={() => setTerminalOpen((v) => !v)}
        onRun={handleRun}
        onStop={handleStop}
        onExportZip={handleExportZip}
      />

      {/* Thanh chuyển khung trên mobile / tablet (< 1024px) */}
      <nav
        aria-label="Chuyển đổi khung làm việc trên di động"
        className="flex h-10 shrink-0 items-center border-b border-[#2a2e39] bg-[#1a1c23] px-1 lg:hidden"
      >
        {(
          [
            { id: 'files', label: 'Tệp', icon: FolderOpen },
            { id: 'editor', label: 'Soạn', icon: Code2 },
            { id: 'preview', label: 'Xem', icon: Eye },
            { id: 'dictionary', label: 'Từ điển', icon: BookOpen },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = mobileView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMobileView(item.id)}
              className={`flex flex-1 h-full items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'border-b-2 border-b-blue-500 text-blue-300'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setTerminalOpen((v) => !v)}
          aria-label={terminalOpen ? 'Ẩn Terminal' : 'Mở Terminal'}
          className={`flex h-full items-center justify-center px-2.5 text-xs font-medium ${
            terminalOpen ? 'text-emerald-400' : 'text-gray-400'
          }`}
        >
          <TerminalSquare className="h-4 w-4" aria-hidden="true" />
        </button>
      </nav>

      {/* Khu vực làm việc chính */}
      <div ref={workspaceRef} className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div ref={mainRowRef} className="flex min-h-0 flex-1 overflow-hidden">
          {/* Cột trái: Explorer / Từ điển */}
          <aside
            aria-label="Thanh bên dự án và từ điển"
            className={`${
              mobileView === 'files' || mobileView === 'dictionary'
                ? 'flex w-full lg:w-auto'
                : 'hidden'
            } ${
              sidebarOpen ? 'lg:flex' : 'lg:hidden'
            } min-h-0 shrink-0 flex-col border-r border-[#2a2e39] bg-[#1a1c23]`}
            data-testid="sidebar-panel"
          >
            <div
              className="hidden h-full w-full flex-col lg:flex"
              style={{ width: `${sidebarWidth}px` }}
            >
              <div
                role="tablist"
                aria-label="Chuyển tab thanh bên"
                className="flex h-9 shrink-0 items-center border-b border-[#2a2e39]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={sidebarTab === 'explorer'}
                  onClick={() => setSidebarTab('explorer')}
                  className={`flex h-full flex-1 items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    sidebarTab === 'explorer'
                      ? 'border-b-2 border-b-blue-500 text-gray-100'
                      : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Explorer</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={sidebarTab === 'dictionary'}
                  onClick={() => setSidebarTab('dictionary')}
                  className={`flex h-full flex-1 items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    sidebarTab === 'dictionary'
                      ? 'border-b-2 border-b-blue-500 text-gray-100'
                      : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Từ điển</span>
                </button>
              </div>
              <div className="min-h-0 flex-1">
                {sidebarTab === 'explorer' ? (
                  <ExplorerPanel
                    files={files}
                    activeFileId={activeId}
                    identifierMode={identifierMode}
                    onSelectFile={handleSelectFile}
                    onCreateFile={handleCreateFile}
                    onRenameFile={handleRenameFile}
                    onRequestDeleteFile={setDeleteTarget}
                    onImportFiles={handleImportDeviceFiles}
                    onOpenGitHub={() => setGithubModalOpen(true)}
                    onIdentifierModeChange={setIdentifierMode}
                  />
                ) : (
                  <TuDienPanel
                    targetLang={targetLang}
                    universalLang={activeFile?.universalLang}
                    onInsertKeyword={(kw) => {
                      editorRef.current?.insertText(kw);
                      setMobileView('editor');
                    }}
                  />
                )}
              </div>
            </div>

            {/* Bản mobile của cột trái */}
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
              ) : (
                <ExplorerPanel
                  files={files}
                  activeFileId={activeId}
                  identifierMode={identifierMode}
                  onSelectFile={handleSelectFile}
                  onCreateFile={handleCreateFile}
                  onRenameFile={handleRenameFile}
                  onRequestDeleteFile={setDeleteTarget}
                  onImportFiles={handleImportDeviceFiles}
                  onOpenGitHub={() => setGithubModalOpen(true)}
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
              aria-valuemin={190}
              aria-valuemax={420}
              aria-valuenow={Math.round(sidebarWidth)}
              onPointerDown={startResizeSidebar}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') setSidebarWidth((w) => Math.max(190, w - 16));
                if (e.key === 'ArrowRight') setSidebarWidth((w) => Math.min(420, w + 16));
              }}
              className="hidden w-1 shrink-0 cursor-col-resize touch-none bg-transparent transition-colors hover:bg-blue-500/60 focus-visible:bg-blue-500 lg:block"
            />
          )}

          {/* Cột giữa: Monaco Editor */}
          <main
            className={`${
              mobileView === 'editor' ? 'flex' : 'hidden'
            } lg:flex min-h-0 min-w-0 flex-1 flex-col`}
          >
            <EditorPane
              ref={editorRef}
              files={files}
              openFileIds={openIds}
              activeFile={activeFile}
              displayValue={editorDisplayValue}
              viewMode={codeViewMode}
              onSelectFile={handleSelectFile}
              onCloseTab={handleCloseTab}
              onChangeContent={handleChangeContent}
              onRunShortcut={handleRun}
              onConvertWebVi={handleConvertWebToVi}
              onConvertWebOrig={handleConvertWebToOrig}
            />
          </main>

          {/* Thanh kéo Right Pane trên desktop */}
          <div
            role="separator"
            tabIndex={0}
            aria-orientation="vertical"
            aria-label="Kéo thay đổi độ rộng khung xem trước"
            aria-valuemin={25}
            aria-valuemax={65}
            aria-valuenow={Math.round(rightPaneRatio * 100)}
            onPointerDown={startResizeRightPane}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') setRightPaneRatio((r) => Math.min(0.65, r + 0.03));
              if (e.key === 'ArrowRight') setRightPaneRatio((r) => Math.max(0.25, r - 0.03));
            }}
            className="hidden w-1 shrink-0 cursor-col-resize touch-none bg-[#2a2e39] transition-colors hover:bg-blue-500/60 focus-visible:bg-blue-500 lg:block"
          />

          {/* Cột phải: Live Preview / Mã đích / Đối chiếu Mã gốc ↔ Tiếng Việt */}
          <div
            className={`${
              mobileView === 'preview' ? 'flex w-full' : 'hidden'
            } lg:flex lg:w-auto lg:basis-[var(--right-basis)] lg:shrink-0 min-h-0 min-w-0 flex-col`}
            style={{ ['--right-basis' as string]: `${Math.round(rightPaneRatio * 100)}%` }}
          >
            <PreviewPane
              activeTab={rightTab}
              onTabChange={setRightTab}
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
              onRun={handleRun}
              onStop={handleStop}
            />
          </div>
        </div>

        {/* Terminal dưới cùng */}
        {terminalOpen && (
          <>
            <div
              role="separator"
              tabIndex={0}
              aria-orientation="horizontal"
              aria-label="Kéo thay đổi chiều cao Terminal"
              aria-valuemin={100}
              aria-valuemax={500}
              aria-valuenow={Math.round(terminalHeight)}
              onPointerDown={startResizeTerminal}
              onKeyDown={(e) => {
                if (e.key === 'ArrowUp') setTerminalHeight((h) => Math.min(500, h + 16));
                if (e.key === 'ArrowDown') setTerminalHeight((h) => Math.max(100, h - 16));
              }}
              className="hidden h-1 shrink-0 cursor-row-resize touch-none bg-transparent transition-colors hover:bg-blue-500/60 focus-visible:bg-blue-500 lg:block"
            />
            <div
              className="shrink-0 h-[180px] lg:h-[var(--term-h)]"
              style={{ ['--term-h' as string]: `${terminalHeight}px` }}
            >
              <TerminalPanel
                logs={logs}
                isRunning={isRunning}
                onStop={handleStop}
                onClear={() => setLogs([])}
                onJumpToLine={(line) => {
                  editorRef.current?.revealLine(line);
                  setMobileView('editor');
                }}
              />
            </div>
          </>
        )}
      </div>

      <GitHubImportModal
        open={githubModalOpen}
        onClose={() => setGithubModalOpen(false)}
        onImportFiles={handleImportUniversalFiles}
        onLoadOfflineSamples={handleLoadOfflineSamples}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa tệp khỏi dự án?"
        description={
          deleteTarget
            ? `Bạn có chắc muốn xóa "${deleteTarget.name}"? Thao tác này sẽ xóa tệp khỏi bộ nhớ trình duyệt (IndexedDB).`
            : ''
        }
        confirmLabel="Xóa tệp"
        onConfirm={handleConfirmDeleteFile}
        onCancel={() => setDeleteTarget(null)}
      />

      <OfflineIndicator />
      <PWAUpdatePrompt />
    </div>
  );
}
