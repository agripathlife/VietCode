import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { EditorPaneHandle, EditorSubTab } from '../components/EditorPane';
import { kiemTraCuPhapTrucTiep } from '../editor/kiemTraCuPhap';
import { layBanDoScriptDaNap, taiMaNguonCacGoi } from '../packs/packLoader';
import { layPackTheoId } from '../packs/packRegistry';
import type { LearningPackId } from '../packs/schema';
import { bienDichTypeScriptSangJs } from '../runtime/bienDichTypeScript';
import { ganThuocTinhDongHtml } from '../runtime/ganDongSoiHover';
import { ghepTepWebCucBo, timTepHtmlChu } from '../runtime/ghepDuAnWeb';
import { chayCodePython, daNapPyodide, dungPythonNgay } from '../runtime/pyodideRunner';
import type { PythonVisualScene } from '../runtime/pythonVisualSchema';
import {
  taoSrcDocHtml,
  taoSrcDocJavaScript,
  type SandboxIncomingMessage,
} from '../runtime/taoSrcDoc';
import { transpileVietnamese } from '../transpiler/transpiler';
import type { TranspileResult } from '../transpiler/types';
import { layProfileNgonNgu } from '../transpiler/universal/universalEngine';
import type { IdentifierMode, LogEntry, ProjectFile, TargetLang } from '../types';
import type { CheDoTerminal } from '../utils/boCuc';

/**
 * Kiểm tra nhanh trước khi Live Reload iframe HTML: chặn cập nhật khi đang gõ dở
 * thẻ HTML (<div), chú thích <!--, hoặc lỗi ngoặc/chuỗi trong <script>/<style>
 * để tránh chớp trắng màn hình hoặc spam lỗi runtime.
 */
function timLoiChanLiveReload(htmlCode: string): string | null {
  if (!htmlCode.trim()) return 'Nội dung HTML đang trống — giữ nguyên khung xem trước cũ.';

  // 1) Kiểm tra chú thích HTML chưa đóng
  const lastOpenComment = htmlCode.lastIndexOf('<!--');
  if (lastOpenComment >= 0) {
    const closeAfter = htmlCode.indexOf('-->', lastOpenComment + 4);
    if (closeAfter < 0) return 'Chú thích HTML <!-- ... --> chưa được đóng.';
  }

  // 2) Kiểm tra các khối <script> và <style> chưa đóng hoặc lỗi ngoặc/chuỗi bên trong
  const blockRe = /<(script|style)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi;
  let match: RegExpExecArray | null;
  let stripped = htmlCode;
  while ((match = blockRe.exec(htmlCode)) !== null) {
    const tag = match[1].toLowerCase();
    const inner = match[2];
    const issues = kiemTraCuPhapTrucTiep(inner, 'javascript');
    const fatal = issues.find((it) => it.severity === 'error');
    if (fatal) {
      return `Đang gõ dở <${tag}> (${fatal.message}) — giữ nguyên bản xem trước hợp lệ gần nhất.`;
    }
    stripped = stripped.replace(match[0], '');
  }

  // 3) Kiểm tra thẻ mở <script / <style chưa có thẻ đóng tương ứng
  const openScriptCount = (htmlCode.match(/<script\b[^>]*>/gi) ?? []).length;
  const closeScriptCount = (htmlCode.match(/<\/script\s*>/gi) ?? []).length;
  if (openScriptCount > closeScriptCount) {
    return 'Thẻ <script> chưa được đóng — tạm giữ nguyên bản xem trước cũ.';
  }
  const openStyleCount = (htmlCode.match(/<style\b[^>]*>/gi) ?? []).length;
  const closeStyleCount = (htmlCode.match(/<\/style\s*>/gi) ?? []).length;
  if (openStyleCount > closeStyleCount) {
    return 'Thẻ <style> chưa được đóng — tạm giữ nguyên bản xem trước cũ.';
  }

  // 4) Kiểm tra dấu '<' mở thẻ chưa đóng '>' (tránh giật khi đang gõ thẻ mới)
  const cleanNoComments = stripped.replace(/<!--[\s\S]*?-->/g, '');
  let inTag = false;
  let quote: string | null = null;
  for (let i = 0; i < cleanNoComments.length; i += 1) {
    const ch = cleanNoComments[i];
    if (quote) {
      if (ch === quote && cleanNoComments[i - 1] !== '\\') quote = null;
      continue;
    }
    if (inTag) {
      if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '>') inTag = false;
    } else if (ch === '<') {
      const next = cleanNoComments[i + 1] ?? '';
      if (/[a-zA-Z/!\p{L}_]/u.test(next)) {
        inTag = true;
      }
    }
  }
  if (quote) return 'Thuộc tính HTML đang mở dấu nháy chưa đóng — tạm giữ bản xem trước cũ.';
  if (inTag) return 'Thẻ HTML đang gõ dở (thiếu dấu >) — tạm giữ bản xem trước cũ.';

  return null;
}

interface UseRuntimeRunnerParams {
  files: ProjectFile[];
  activeFile: ProjectFile | null;
  targetLang: TargetLang;
  identifierMode: IdentifierMode;
  isUniversalFile: boolean;
  isExternalRuntime: boolean;
  isWebMode: boolean;
  isVisualPackMode: boolean;
  activePackIds: LearningPackId[];
  linkedHostHtml: ReturnType<typeof timTepHtmlChu>;
  transpiled: TranspileResult;
  cliTerminalState: CheDoTerminal;
  setCliTerminalState: React.Dispatch<React.SetStateAction<CheDoTerminal>>;
  setEditorSubTab: React.Dispatch<React.SetStateAction<EditorSubTab>>;
  onMobileViewChange: (view: 'editor' | 'preview' | 'terminal') => void;
  editorRef: React.RefObject<EditorPaneHandle | null>;
  themLog: (level: LogEntry['level'], message: string, vnLine?: number, sourceFile?: string) => void;
}

/**
 * Điều phối toàn bộ runtime: chạy HTML/CSS/JS/TS trong iframe sandbox,
 * chạy Python qua Pyodide Web Worker (kèm cầu nối đồ họa SVG ve_hinh),
 * soi hover/khung HTML, Live Reload có debounce 500ms và tự chạy sau khi nhập URL.
 */
export function useRuntimeRunner({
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
  onMobileViewChange,
  editorRef,
  themLog,
}: UseRuntimeRunnerParams) {
  const [srcDoc, setSrcDoc] = useState('');
  const [iframeKey, setIframeKey] = useState(0);
  const [hasRunOnce, setHasRunOnce] = useState(false);
  const [isRunningPython, setIsRunningPython] = useState(false);
  const [pyodideReady, setPyodideReady] = useState(false);
  const [pythonVisual, setPythonVisual] = useState<PythonVisualScene | null>(null);
  const [inspectHover, setInspectHover] = useState(true);
  const [outlineAll, setOutlineAll] = useState(false);
  const [hoveredLine, setHoveredLine] = useState<number | null>(null);

  const activeRunIdRef = useRef<string>('');
  const runLogCountRef = useRef<number>(0);
  const runLogCappedRef = useRef<boolean>(false);
  const inspectHoverRef = useRef<boolean>(true);
  const outlineAllRef = useRef<boolean>(false);
  const lastLiveSignatureRef = useRef<string>('');
  const lastLiveErrorRef = useRef<string>('');
  const pendingAutoRunFileIdRef = useRef<string | null>(null);
  const previewIframeRef = useRef<HTMLIFrameElement | null>(null);

  const isRunning = isRunningPython || (hasRunOnce && targetLang !== 'python' && !isExternalRuntime);

  const clearPreviewState = useCallback(() => {
    setHasRunOnce(false);
    setSrcDoc('');
    setHoveredLine(null);
  }, []);

  const clearPythonVisual = useCallback(() => {
    setPythonVisual(null);
  }, []);

  const scheduleAutoRunFile = useCallback((fileId: string | null) => {
    pendingAutoRunFileIdRef.current = fileId;
  }, []);

  const resetRuntimeState = useCallback(() => {
    activeRunIdRef.current = '';
    pendingAutoRunFileIdRef.current = null;
    lastLiveSignatureRef.current = '';
    lastLiveErrorRef.current = '';
    runLogCountRef.current = 0;
    runLogCappedRef.current = false;
    dungPythonNgay();
    setIsRunningPython(false);
    setHasRunOnce(false);
    setSrcDoc('');
    setHoveredLine(null);
    setPythonVisual(null);
  }, []);

  // Nhận log và sự kiện soi hover từ iframe sandbox qua postMessage (kèm chặn tràn log ở trang chính)
  useEffect(() => {
    const MAX_PARENT_LOGS = 260;
    const handleMessage = (event: MessageEvent<SandboxIncomingMessage>) => {
      const data = event.data;
      if (!data || data.source !== 'vietcode-sandbox') return;
      if (!activeRunIdRef.current || data.runId !== activeRunIdRef.current) return;

      if ('type' in data) {
        // Chỉ tin sự kiện soi hover phát ra đúng từ iframe Live Preview hiện hành
        if (event.source !== previewIframeRef.current?.contentWindow) return;
        if (data.type === 'VC_HOVER_LINE') {
          if (!inspectHoverRef.current) return;
          if (typeof data.line === 'number' && Number.isFinite(data.line) && data.line >= 1) {
            setHoveredLine(Math.floor(data.line));
          }
          return;
        }
        if (data.type === 'VC_CLEAR_HOVER') {
          setHoveredLine(null);
          return;
        }
        if (data.type === 'VC_CLICK_LINE') {
          if (!inspectHoverRef.current) return;
          if (typeof data.line === 'number' && Number.isFinite(data.line) && data.line >= 1) {
            const targetLine = Math.floor(data.line);
            setHoveredLine(targetLine);
            setEditorSubTab('edit');
            if (window.innerWidth < 1024) onMobileViewChange('editor');
            editorRef.current?.revealLine(targetLine);
          }
          return;
        }
        return;
      }

      if (runLogCountRef.current >= MAX_PARENT_LOGS) {
        if (!runLogCappedRef.current) {
          runLogCappedRef.current = true;
          themLog(
            'warn',
            'Đã tạm ngừng nhận thêm log từ sandbox để bảo vệ giao diện. Bấm Dừng để ngắt mã.'
          );
        }
        return;
      }
      runLogCountRef.current += 1;
      themLog(data.level, data.message, data.vnLine);
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [editorRef, onMobileViewChange, setEditorSubTab, themLog]);

  const handleToggleInspectHover = useCallback(() => {
    const next = !inspectHoverRef.current;
    inspectHoverRef.current = next;
    setInspectHover(next);
    if (!next) {
      setHoveredLine(null);
    }
    try {
      previewIframeRef.current?.contentWindow?.postMessage(
        { source: 'vietcode-parent', type: 'VC_SET_INSPECT', enabled: next },
        '*'
      );
    } catch {
      // Bỏ qua nếu iframe chưa sẵn sàng
    }
  }, []);

  const handleToggleOutlineAll = useCallback(() => {
    const next = !outlineAllRef.current;
    outlineAllRef.current = next;
    setOutlineAll(next);
    try {
      previewIframeRef.current?.contentWindow?.postMessage(
        { source: 'vietcode-parent', type: 'VC_SET_OUTLINE_ALL', enabled: next },
        '*'
      );
    } catch {
      // Bỏ qua nếu iframe chưa sẵn sàng
    }
  }, []);

  const handleRun = useCallback(async () => {
    if (!activeFile) {
      themLog('warn', 'Vui lòng chọn hoặc tạo một tệp trước khi chạy.');
      return;
    }

    // - Ở chế độ HTML/JS: KHÔNG tự bung Terminal đang thu gọn, chỉ nháy badge để người dùng tự mở.
    // - Ở chế độ CLI: tự mở Terminal nếu đang thu gọn để xem ngay output/traceback.
    if (!isWebMode && window.innerWidth >= 1024 && cliTerminalState === 'collapsed') {
      setCliTerminalState('open');
    }

    if (isUniversalFile && activeFile.universalLang) {
      const profile = layProfileNgonNgu(activeFile.universalLang);
      if (profile.runtime === 'external') {
        if (window.innerWidth < 1024) onMobileViewChange('preview');
        const cmd = profile.runCommandHint?.replace('{file}', activeFile.name) ?? '';
        themLog(
          'info',
          `[${profile.label}] Đã giữ nguyên mã gốc 100%. Trình duyệt không có trình biên dịch ${profile.shortLabel} cục bộ — chạy bằng lệnh: ${cmd}`
        );
        return;
      }
    }

    if (!isUniversalFile && (targetLang === 'rust' || targetLang === 'c' || targetLang === 'cpp')) {
      const profile = layProfileNgonNgu(targetLang);
      const base = activeFile.name.replace(/(\.(py|html|rs|cpp|c))?\.vn$/i, '') || 'chuong_trinh';
      const outName = `${base}.${targetLang === 'rust' ? 'rs' : targetLang === 'cpp' ? 'cpp' : 'c'}`;
      const rawCmd = profile.runCommandHint?.replace('{file}', outName) ?? '';
      const cleanCmd = rawCmd.replace(/\s*\([^)]+\)\s*$/, '').trim();
      if (window.innerWidth < 1024) onMobileViewChange('preview');
      if (transpiled.warnings.length > 0) {
        themLog('warn', transpiled.warnings[0]);
      }
      themLog(
        'info',
        `[${profile.label}] Đã sinh mã ${profile.label} từ tiếng Việt. Chạy bằng lệnh: ${cleanCmd}`
      );
      return;
    }

    setHasRunOnce(true);
    const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    activeRunIdRef.current = runId;
    runLogCountRef.current = 0;
    runLogCappedRef.current = false;

    // Nếu đang mở CSS/JS/TS được nhúng trong tệp HTML chủ (như web_nhieu_tep/index.html)
    // thì tự chạy trang chủ và ghép đủ toàn bộ tài nguyên giống VS Code Live Server
    if (linkedHostHtml) {
      const isHostUniversal = linkedHostHtml.origin === 'universal' && Boolean(linkedHostHtml.universalLang);
      const hostTranspiled = isHostUniversal
        ? null
        : transpileVietnamese(linkedHostHtml.content, 'html', identifierMode);
      const hostCode = isHostUniversal ? linkedHostHtml.content : hostTranspiled!.code;
      const hostLineMapArr = hostTranspiled?.lineMap?.length
        ? (() => {
            const arr: number[] = [];
            for (const entry of hostTranspiled.lineMap) {
              if (entry.targetLine >= 1 && entry.sourceLine >= 1) {
                arr[entry.targetLine - 1] = entry.sourceLine;
              }
            }
            return arr;
          })()
        : undefined;
      const hostLabel = linkedHostHtml.folder
        ? `${linkedHostHtml.folder}/${linkedHostHtml.name}`
        : linkedHostHtml.name;
      themLog('system', `▶ Chạy trang chủ ${hostLabel} (từ tệp liên kết ${activeFile.name})`);

      const tagged = ganThuocTinhDongHtml(hostCode, hostLineMapArr);
      const bundled = ghepTepWebCucBo(tagged.html, linkedHostHtml, files, identifierMode);
      const totalInlined = bundled.inlinedCss.length + bundled.inlinedJs.length;
      if (totalInlined > 0) {
        const parts = [...bundled.inlinedCss, ...bundled.inlinedJs];
        themLog('system', `Đã tự ghép ${totalInlined} tệp cục bộ: ${parts.join(', ')}`);
      }
      if (bundled.missingRefs.length > 0) {
        themLog(
          'warn',
          `Không tìm thấy tệp tham chiếu trong dự án: ${bundled.missingRefs.join(', ')}`
        );
      }
      setHoveredLine(null);
      lastLiveErrorRef.current = '';
      lastLiveSignatureRef.current = [
        activeFile.id,
        linkedHostHtml.id,
        identifierMode,
        activeFile.content,
        linkedHostHtml.content,
        ...files
          .filter((f) => f.id !== activeFile.id && f.id !== linkedHostHtml.id)
          .map((f) => `${f.id}:${f.updatedAt}`),
      ].join('|');
      const packLoad = await taiMaNguonCacGoi(bundled.detectedPacks);
      if (activeRunIdRef.current !== runId) return;
      for (const id of packLoad.newlyLoaded) {
        themLog('system', `Đã nạp gói ${layPackTheoId(id)?.label ?? id} (đã lưu đệm offline).`);
      }
      for (const err of packLoad.errors) {
        themLog('error', err.message);
      }
      setSrcDoc(
        taoSrcDocHtml(bundled.html, runId, {
          inspectHover: inspectHoverRef.current,
          outlineAll: outlineAllRef.current,
          packIds: bundled.detectedPacks,
          externalPackScripts: packLoad.scripts,
        })
      );
      setIframeKey((k) => k + 1);
      if (window.innerWidth < 1024) onMobileViewChange('preview');
      return;
    }

    // Luôn tính mã mới trực tiếp từ nội dung hiện tại để Ctrl+Enter ngay sau khi gõ không chạy mã cũ
    const freshTranspiled = isUniversalFile
      ? null
      : transpileVietnamese(activeFile.content, targetLang, identifierMode);
    const codeToRun = isUniversalFile ? activeFile.content : freshTranspiled!.code;
    const runWarnings = isUniversalFile ? [] : freshTranspiled!.warnings;
    const runLabel = isUniversalFile
      ? `Chạy mã gốc ${activeFile.name}`
      : `Chạy ${activeFile.name} (${
          targetLang === 'python'
            ? 'Python'
            : targetLang === 'typescript'
              ? 'TypeScript'
              : targetLang === 'html'
                ? 'HTML/JS'
                : 'JavaScript'
        })`;

    themLog('system', `▶ ${runLabel}`);
    if (runWarnings.length > 0) {
      themLog('warn', runWarnings[0]);
    }

    if (targetLang === 'python') {
      setIsRunningPython(true);
      setPythonVisual(null);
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
          onVisual: (scene) => {
            if (activeRunIdRef.current !== runId) return;
            setPythonVisual(scene);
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
      const lineMapArr = freshTranspiled?.lineMap?.length
        ? (() => {
            const arr: number[] = [];
            for (const entry of freshTranspiled.lineMap) {
              if (entry.targetLine >= 1 && entry.sourceLine >= 1) {
                arr[entry.targetLine - 1] = entry.sourceLine;
              }
            }
            return arr;
          })()
        : undefined;
      // Gắn data-vc-line TRƯỚC khi ghép tệp cục bộ để số dòng HTML gốc không bị lệch
      const tagged = ganThuocTinhDongHtml(codeToRun, lineMapArr);
      const bundled = ghepTepWebCucBo(tagged.html, activeFile, files, identifierMode);
      const totalInlined = bundled.inlinedCss.length + bundled.inlinedJs.length;
      if (totalInlined > 0) {
        const parts = [...bundled.inlinedCss, ...bundled.inlinedJs];
        themLog(
          'system',
          `Đã tự ghép ${totalInlined} tệp cục bộ vào bản xem trước: ${parts.join(', ')}`
        );
      }
      if (bundled.missingRefs.length > 0) {
        themLog(
          'warn',
          `Không tìm thấy tệp tham chiếu trong dự án: ${bundled.missingRefs.join(', ')}`
        );
      }
      setHoveredLine(null);
      lastLiveErrorRef.current = '';
      lastLiveSignatureRef.current = [
        activeFile.id,
        identifierMode,
        activeFile.content,
        ...files.filter((f) => f.id !== activeFile.id).map((f) => `${f.id}:${f.updatedAt}`),
      ].join('|');
      const packLoad = await taiMaNguonCacGoi(bundled.detectedPacks);
      if (activeRunIdRef.current !== runId) return;
      for (const id of packLoad.newlyLoaded) {
        themLog('system', `Đã nạp gói ${layPackTheoId(id)?.label ?? id} (đã lưu đệm offline).`);
      }
      for (const err of packLoad.errors) {
        themLog('error', err.message);
      }
      setSrcDoc(
        taoSrcDocHtml(bundled.html, runId, {
          inspectHover: inspectHoverRef.current,
          outlineAll: outlineAllRef.current,
          packIds: bundled.detectedPacks,
          externalPackScripts: packLoad.scripts,
        })
      );
      setIframeKey((k) => k + 1);
      if (window.innerWidth < 1024) onMobileViewChange('preview');
      return;
    }

    // TypeScript: biên dịch sang JS ngay trên trình duyệt bằng Sucrase trước khi chạy sandbox
    const isTsRun =
      targetLang === 'typescript' ||
      (isUniversalFile && activeFile.universalLang === 'typescript');
    if (isTsRun) {
      const compiled = bienDichTypeScriptSangJs(codeToRun, {
        jsx: /\.tsx(\.vn)?$/i.test(activeFile.name),
      });
      if (!compiled.ok) {
        themLog('error', compiled.message, compiled.line, activeFile.name);
        if (window.innerWidth < 1024) onMobileViewChange(isVisualPackMode ? 'preview' : 'terminal');
        return;
      }
      const packLoad = await taiMaNguonCacGoi(activePackIds);
      if (activeRunIdRef.current !== runId) return;
      for (const id of packLoad.newlyLoaded) {
        themLog('system', `Đã nạp gói ${layPackTheoId(id)?.label ?? id} (đã lưu đệm offline).`);
      }
      for (const err of packLoad.errors) {
        themLog('error', err.message);
      }
      setSrcDoc(
        taoSrcDocJavaScript(compiled.code, runId, {
          isTypeScript: true,
          packIds: activePackIds,
          externalPackScripts: packLoad.scripts,
        })
      );
      setIframeKey((k) => k + 1);
      if (window.innerWidth < 1024) onMobileViewChange(isVisualPackMode ? 'preview' : 'terminal');
      return;
    }

    // JavaScript thuần (khi có gói trực quan như canvas_audio, p5, tone sẽ hiện thẳng Live Preview)
    const packLoad = await taiMaNguonCacGoi(activePackIds);
    if (activeRunIdRef.current !== runId) return;
    for (const id of packLoad.newlyLoaded) {
      themLog('system', `Đã nạp gói ${layPackTheoId(id)?.label ?? id} (đã lưu đệm offline).`);
    }
    for (const err of packLoad.errors) {
      themLog('error', err.message);
    }
    setSrcDoc(
      taoSrcDocJavaScript(codeToRun, runId, {
        packIds: activePackIds,
        externalPackScripts: packLoad.scripts,
      })
    );
    setIframeKey((k) => k + 1);
    if (window.innerWidth < 1024) onMobileViewChange(isVisualPackMode ? 'preview' : 'terminal');
  }, [
    activeFile,
    activePackIds,
    cliTerminalState,
    files,
    identifierMode,
    isUniversalFile,
    isVisualPackMode,
    isWebMode,
    linkedHostHtml,
    onMobileViewChange,
    setCliTerminalState,
    targetLang,
    transpiled.warnings,
    themLog,
  ]);

  const handleStop = useCallback(() => {
    const wasPython = isRunningPython;
    const terminatedWorker = wasPython ? dungPythonNgay() : false;
    activeRunIdRef.current = '';
    runLogCountRef.current = 0;
    runLogCappedRef.current = false;
    setIsRunningPython(false);
    if (terminatedWorker) setPyodideReady(false);
    setHasRunOnce(false);
    setHoveredLine(null);
    lastLiveSignatureRef.current = '';
    lastLiveErrorRef.current = '';
    setSrcDoc('');
    setIframeKey((k) => k + 1);
    themLog(
      'system',
      wasPython
        ? 'Đã dừng ngay phiên Python (đã ngắt Web Worker). Lần chạy Python tiếp theo sẽ tự khởi tạo lại.'
        : 'Đã dừng chương trình và ngắt khung sandbox hiện tại.'
    );
  }, [isRunningPython, themLog]);

  // Live Reload có debounce 500ms cho HTML/JS (kể cả khi đang sửa tệp CSS/JS/TS liên kết tới index.html)
  const liveReloadSignature = useMemo(() => {
    if (!hasRunOnce || isExternalRuntime || !activeFile) return '';
    if (targetLang !== 'html' && !linkedHostHtml) return '';
    if (linkedHostHtml) {
      return [
        activeFile.id,
        linkedHostHtml.id,
        identifierMode,
        activeFile.content,
        linkedHostHtml.content,
        ...files
          .filter((f) => f.id !== activeFile.id && f.id !== linkedHostHtml.id)
          .map((f) => `${f.id}:${f.updatedAt}`),
      ].join('|');
    }
    return [
      activeFile.id,
      identifierMode,
      activeFile.content,
      ...files.filter((f) => f.id !== activeFile.id).map((f) => `${f.id}:${f.updatedAt}`),
    ].join('|');
  }, [hasRunOnce, targetLang, linkedHostHtml, isExternalRuntime, activeFile, identifierMode, files]);

  useEffect(() => {
    if (!liveReloadSignature || !activeFile) return;
    if (liveReloadSignature === lastLiveSignatureRef.current) return;

    const timer = window.setTimeout(() => {
      try {
        const hostFile = linkedHostHtml ?? activeFile;
        const isHostUniversal = linkedHostHtml
          ? hostFile.origin === 'universal' && Boolean(hostFile.universalLang)
          : isUniversalFile;
        const freshTranspiled = isHostUniversal
          ? null
          : transpileVietnamese(hostFile.content, 'html', identifierMode);
        const codeToRun = isHostUniversal ? hostFile.content : freshTranspiled!.code;
        const syntaxProblem = timLoiChanLiveReload(codeToRun);
        if (syntaxProblem) {
          if (lastLiveErrorRef.current !== syntaxProblem) {
            lastLiveErrorRef.current = syntaxProblem;
            themLog('warn', syntaxProblem);
          }
          return;
        }

        const lineMapArr = freshTranspiled?.lineMap?.length
          ? (() => {
              const arr: number[] = [];
              for (const entry of freshTranspiled.lineMap) {
                if (entry.targetLine >= 1 && entry.sourceLine >= 1) {
                  arr[entry.targetLine - 1] = entry.sourceLine;
                }
              }
              return arr;
            })()
          : undefined;

        const tagged = ganThuocTinhDongHtml(codeToRun, lineMapArr);
        const bundled = ghepTepWebCucBo(tagged.html, hostFile, files, identifierMode);

        const nextRunId = `live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        activeRunIdRef.current = nextRunId;
        runLogCountRef.current = 0;
        runLogCappedRef.current = false;
        lastLiveSignatureRef.current = liveReloadSignature;
        lastLiveErrorRef.current = '';

        setSrcDoc(
          taoSrcDocHtml(bundled.html, nextRunId, {
            inspectHover: inspectHoverRef.current,
            outlineAll: outlineAllRef.current,
            packIds: bundled.detectedPacks,
            externalPackScripts: layBanDoScriptDaNap(bundled.detectedPacks),
          })
        );
        setIframeKey((k) => k + 1);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const warnText = `Chưa thể cập nhật Live Preview (${msg}) — giữ nguyên bản cũ.`;
        if (lastLiveErrorRef.current !== warnText) {
          lastLiveErrorRef.current = warnText;
          themLog('warn', warnText);
        }
      }
    }, 500);

    return () => window.clearTimeout(timer);
  }, [liveReloadSignature, activeFile, linkedHostHtml, files, identifierMode, isUniversalFile, themLog]);

  // Tự động mở Live Preview ngay sau khi nhập website từ URL/HTML (nếu người dùng bật tùy chọn)
  useEffect(() => {
    if (!pendingAutoRunFileIdRef.current || !activeFile) return;
    if (activeFile.id !== pendingAutoRunFileIdRef.current) return;
    pendingAutoRunFileIdRef.current = null;
    if (activeFile.targetLang === 'html') {
      void handleRun();
    }
  }, [activeFile, handleRun]);

  return {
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
  };
}
