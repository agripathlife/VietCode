import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import type { editor as MonacoEditor } from 'monaco-editor';
import { AlertTriangle, Check, Code, Code2, Copy, Loader2, RotateCw } from 'lucide-react';
import { kiemTraCuPhapTrucTiep } from '../editor/kiemTraCuPhap';
import { khoiTaoMonacoNoiBo } from '../editor/monacoSetup';
import { VIETCODE_THEME_ID, VNLANG_ID, VNLANG_PY_ID } from '../editor/vnlangConfig';
import type { TranspileResult } from '../transpiler/types';
import { layProfileNgonNgu } from '../transpiler/universal/universalEngine';
import type { CodeViewMode, IdentifierMode, ProjectFile, TargetLang } from '../types';
import {
  BUOC_CO_CHU,
  CO_CHU_MAC_DINH,
  CO_CHU_MAX,
  CO_CHU_MIN,
  KHOA_CO_CHU_STORAGE,
  chuanHoaCoChu,
  tinhCaoDong,
} from '../utils/coChuEditor';
import { MobileSymbolBar } from './MobileSymbolBar';
import { VietnameseContextMenu, type ContextMenuState } from './VietnameseContextMenu';

export type EditorSubTab = 'edit' | 'code';

export interface EditorPaneHandle {
  insertText: (text: string) => void;
  revealLine: (line: number) => void;
  focus: () => void;
}

interface EditorPaneProps {
  activeFile: ProjectFile | null;
  displayValue: string;
  viewMode: CodeViewMode;
  identifierMode: IdentifierMode;
  subTab: EditorSubTab;
  transpiled: TranspileResult;
  companionCode: string;
  companionReplacedCount: number;
  hoveredLine?: number | null;
  isLoadingFile?: boolean;
  loadError?: string | null;
  skipTranslateNotice?: string | null;
  onRetryLoad?: () => void;
  onSubTabChange: (tab: EditorSubTab) => void;
  onChangeContent: (id: string, value: string) => void;
  onRunShortcut: () => void;
  onQuickOpenShortcut: () => void;
  onGlobalSearchShortcut: () => void;
  onSaveShortcut?: () => void;
}

function monacoLangForTarget(lang: TargetLang): string {
  if (lang === 'python') return 'python';
  if (lang === 'typescript') return 'typescript';
  if (lang === 'html') return 'html';
  if (lang === 'rust') return 'rust';
  if (lang === 'c') return 'c';
  if (lang === 'cpp') return 'cpp';
  return 'javascript';
}

/**
 * Vùng Trình soạn thảo Monaco cục bộ kèm tab phụ đối chiếu Mã đích / Mã gốc
 * giúp cột phải dành trọn cho Live Preview (Web) hoặc Terminal (Python/CLI).
 */
export const EditorPane = forwardRef<EditorPaneHandle, EditorPaneProps>(
  (
    {
      activeFile,
      displayValue,
      viewMode,
      identifierMode,
      subTab,
      transpiled,
      companionCode,
      companionReplacedCount,
      hoveredLine = null,
      isLoadingFile = false,
      loadError = null,
      skipTranslateNotice = null,
      onRetryLoad,
      onSubTabChange,
      onChangeContent,
      onRunShortcut,
      onQuickOpenShortcut,
      onGlobalSearchShortcut,
      onSaveShortcut,
    },
    ref
  ) => {
    const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);
    const monacoRef = useRef<typeof import('monaco-editor') | null>(null);
    const codeEditorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);
    const mainDecorationsRef = useRef<MonacoEditor.IEditorDecorationsCollection | null>(null);
    const codeDecorationsRef = useRef<MonacoEditor.IEditorDecorationsCollection | null>(null);
    const pendingLineRef = useRef<number | null>(null);
    const [codeEditorReady, setCodeEditorReady] = useState(false);

    const runShortcutRef = useRef(onRunShortcut);
    const quickOpenRef = useRef(onQuickOpenShortcut);
    const globalSearchRef = useRef(onGlobalSearchShortcut);
    const saveShortcutRef = useRef(onSaveShortcut);

    const [contextMenu, setContextMenu] = useState<ContextMenuState>({ open: false, x: 0, y: 0 });
    const [editorReady, setEditorReady] = useState(false);
    const [copiedCode, setCopiedCode] = useState(false);
    const editorWrapRef = useRef<HTMLDivElement>(null);
    const [fontSize, setFontSize] = useState<number>(() => {
      if (typeof window === 'undefined') return CO_CHU_MAC_DINH;
      try {
        const saved = window.localStorage.getItem(KHOA_CO_CHU_STORAGE);
        return saved ? chuanHoaCoChu(saved) : CO_CHU_MAC_DINH;
      } catch {
        return CO_CHU_MAC_DINH;
      }
    });

    useEffect(() => {
      try {
        window.localStorage.setItem(KHOA_CO_CHU_STORAGE, String(fontSize));
      } catch {
        // Bỏ qua nếu trình duyệt chặn localStorage
      }
    }, [fontSize]);

    const doiCoChu = (delta: number) => {
      setFontSize((prev) => chuanHoaCoChu(prev + delta));
    };

    const datLaiCoChu = () => {
      setFontSize(CO_CHU_MAC_DINH);
    };

    // Hỗ trợ Ctrl/Cmd + con lăn chuột để tăng/giảm cỡ chữ đồng bộ với nút A-/A+
    useEffect(() => {
      const el = editorWrapRef.current;
      if (!el) return;
      const onWheel = (e: WheelEvent) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        e.stopPropagation();
        const delta = e.deltaY < 0 ? BUOC_CO_CHU : -BUOC_CO_CHU;
        setFontSize((prev) => chuanHoaCoChu(prev + delta));
      };
      el.addEventListener('wheel', onWheel, { passive: false });
      return () => el.removeEventListener('wheel', onWheel);
    }, []);

    useEffect(() => {
      runShortcutRef.current = onRunShortcut;
      quickOpenRef.current = onQuickOpenShortcut;
      globalSearchRef.current = onGlobalSearchShortcut;
      saveShortcutRef.current = onSaveShortcut;
    }, [onRunShortcut, onQuickOpenShortcut, onGlobalSearchShortcut, onSaveShortcut]);

    useEffect(() => {
      khoiTaoMonacoNoiBo();
    }, []);

    // Kiểm tra cú pháp nhẹ và gắn gạch chân đỏ/vàng trực tiếp trên Monaco (debounce 250ms)
    useEffect(() => {
      if (!editorReady || !activeFile) return;
      const timer = window.setTimeout(() => {
        const editor = editorRef.current;
        const monacoApi = monacoRef.current;
        const model = editor?.getModel();
        if (!editor || !monacoApi || !model) return;

        const isUni = activeFile.origin === 'universal' && Boolean(activeFile.universalLang);
        const sourceForCheck = isUni && viewMode === 'goc' ? activeFile.content : displayValue;
        const issues =
          skipTranslateNotice || activeFile.lazy || isLoadingFile
            ? []
            : kiemTraCuPhapTrucTiep(
                sourceForCheck,
                activeFile.targetLang,
                activeFile.universalLang
              );
        const markers = issues.map((issue) => ({
          severity:
            issue.severity === 'error'
              ? monacoApi.MarkerSeverity.Error
              : monacoApi.MarkerSeverity.Warning,
          message: issue.message,
          startLineNumber: issue.line,
          startColumn: issue.column,
          endLineNumber: issue.endLine,
          endColumn: issue.endColumn,
        }));
        monacoApi.editor.setModelMarkers(model, 'vietcode-lint', markers);
      }, 250);
      return () => window.clearTimeout(timer);
    }, [editorReady, activeFile, displayValue, viewMode, skipTranslateNotice, isLoadingFile]);

    // Xử lý nhảy dòng khi chuyển từ tệp khác qua Tìm kiếm toàn dự án
    useEffect(() => {
      if (subTab !== 'edit' || !editorReady || pendingLineRef.current === null) return;
      const line = pendingLineRef.current;
      pendingLineRef.current = null;
      const editor = editorRef.current;
      if (!editor) return;
      window.requestAnimationFrame(() => {
        editor.revealLineInCenter(line);
        editor.setPosition({ lineNumber: line, column: 1 });
        editor.focus();
      });
    }, [activeFile?.id, subTab, editorReady]);

    // Làm sáng dòng tương ứng khi hover phần tử trong Live Preview (không giật, không cướp focus)
    useEffect(() => {
      const monacoApi = monacoRef.current;
      const applyHighlight = (
        editor: MonacoEditor.IStandaloneCodeEditor | null,
        collectionRef: React.MutableRefObject<MonacoEditor.IEditorDecorationsCollection | null>
      ) => {
        if (!editor || !monacoApi) return;
        if (!collectionRef.current) {
          collectionRef.current = editor.createDecorationsCollection([]);
        }
        const model = editor.getModel();
        if (!model || !hoveredLine || hoveredLine < 1 || hoveredLine > model.getLineCount()) {
          collectionRef.current.clear();
          return;
        }
        collectionRef.current.set([
          {
            range: new monacoApi.Range(hoveredLine, 1, hoveredLine, 1),
            options: {
              isWholeLine: true,
              className: 'vc-hover-line-highlight',
              linesDecorationsClassName: 'vc-hover-line-glyph',
            },
          },
        ]);
        editor.revealLineInCenterIfOutsideViewport(hoveredLine, monacoApi.editor.ScrollType.Smooth);
      };

      if (editorReady) {
        applyHighlight(editorRef.current, mainDecorationsRef);
      }
      if (codeEditorReady && subTab === 'code') {
        applyHighlight(codeEditorRef.current, codeDecorationsRef);
      }
    }, [hoveredLine, editorReady, codeEditorReady, subTab, activeFile?.id]);

    const isUniversal = Boolean(activeFile?.origin === 'universal' && activeFile.universalLang);
    const targetLang: TargetLang = activeFile?.targetLang ?? 'javascript';
    const profile = isUniversal && activeFile?.universalLang
      ? layProfileNgonNgu(activeFile.universalLang)
      : null;

    const displayedCompanionCode = isUniversal ? companionCode : transpiled.code;
    const codeTabLabel = isUniversal ? (viewMode === 'vi' ? 'Mã gốc' : 'Tiếng Việt') : 'Mã đích';

    const editorLang = (() => {
      if (!activeFile) return VNLANG_ID;
      if (isUniversal && activeFile.universalLang) {
        if (viewMode === 'goc') return layProfileNgonNgu(activeFile.universalLang).monacoLanguage;
        return activeFile.universalLang === 'python' ? VNLANG_PY_ID : VNLANG_ID;
      }
      return activeFile.targetLang === 'python' ? VNLANG_PY_ID : VNLANG_ID;
    })();

    const companionMonacoLang = (() => {
      if (isUniversal && profile) {
        if (viewMode === 'vi') return profile.monacoLanguage;
        return profile.id === 'python' ? VNLANG_PY_ID : VNLANG_ID;
      }
      return monacoLangForTarget(targetLang);
    })();

    const handleCopy = async () => {
      const targetEditor = subTab === 'code' ? codeEditorRef.current : editorRef.current;
      if (!targetEditor) return;
      const model = targetEditor.getModel();
      const selection = targetEditor.getSelection();
      const fallback = subTab === 'code' ? displayedCompanionCode : displayValue;
      const text =
        selection && !selection.isEmpty() && model
          ? model.getValueInRange(selection)
          : fallback;
      try {
        await navigator.clipboard.writeText(text);
        if (subTab === 'code') {
          setCopiedCode(true);
          window.setTimeout(() => setCopiedCode(false), 1500);
        }
      } catch {
        targetEditor.trigger('vi-menu', 'editor.action.clipboardCopyAction', null);
      }
      targetEditor.focus();
    };

    const handleCut = async () => {
      const editor = editorRef.current;
      if (!editor || subTab === 'code') return;
      const model = editor.getModel();
      const selection = editor.getSelection();
      if (selection && !selection.isEmpty() && model) {
        const text = model.getValueInRange(selection);
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          // Bỏ qua nếu bị chặn clipboard
        }
        editor.executeEdits('vi-menu', [{ range: selection, text: '', forceMoveMarkers: true }]);
      }
      editor.focus();
    };

    const handlePaste = async () => {
      const editor = editorRef.current;
      if (!editor || subTab === 'code') return;
      try {
        const text = await navigator.clipboard.readText();
        const selection = editor.getSelection();
        if (selection && text) {
          editor.executeEdits('vi-menu', [{ range: selection, text, forceMoveMarkers: true }]);
        }
      } catch {
        editor.trigger('vi-menu', 'editor.action.clipboardPasteAction', null);
      }
      editor.focus();
    };

    const handleSelectAll = () => {
      const targetEditor = subTab === 'code' ? codeEditorRef.current : editorRef.current;
      if (!targetEditor) return;
      const model = targetEditor.getModel();
      if (model) targetEditor.setSelection(model.getFullModelRange());
      targetEditor.focus();
    };

    useImperativeHandle(ref, () => ({
      insertText(text: string) {
        const editor = editorRef.current;
        if (!editor) return;
        const selection = editor.getSelection();
        if (!selection) return;
        editor.executeEdits('tu-dien', [
          { range: selection, text, forceMoveMarkers: true },
        ]);
        editor.focus();
      },
      revealLine(line: number) {
        const editor = editorRef.current;
        if (!editor) {
          pendingLineRef.current = line;
          return;
        }
        pendingLineRef.current = line;
        window.requestAnimationFrame(() => {
          const ed = editorRef.current;
          if (!ed) return;
          ed.revealLineInCenter(line);
          ed.setPosition({ lineNumber: line, column: 1 });
          ed.focus();
          pendingLineRef.current = null;
        });
      },
      focus() {
        editorRef.current?.focus();
      },
    }));

    const lineCount = displayValue ? displayValue.split('\n').length : 0;
    const footerLangLabel = isUniversal && profile
      ? `${profile.shortLabel} · ${viewMode === 'vi' ? 'Tiếng Việt' : 'Mã gốc'}`
      : 'vnlang';

    return (
      <section
        aria-label="Trình soạn thảo mã tiếng Việt"
        className="flex h-full min-h-0 min-w-0 flex-col bg-[#14151a]"
      >
        {/* Thanh chuyển tab phụ trên desktop: Soạn thảo | Mã đích */}
        {activeFile && (
          <div className="hidden h-8 shrink-0 items-center justify-between gap-2 border-b border-[#262a35] bg-[#16181f] px-2 lg:flex">
            <div role="tablist" aria-label="Chế độ khung soạn thảo" className="flex h-full items-center gap-1">
              <button
                type="button"
                role="tab"
                aria-selected={subTab === 'edit'}
                onClick={() => onSubTabChange('edit')}
                className={`flex h-full items-center gap-1.5 whitespace-nowrap px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-500 ${
                  subTab === 'edit'
                    ? 'border-b-2 border-b-blue-500 text-gray-100'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Soạn thảo</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={subTab === 'code'}
                onClick={() => onSubTabChange('code')}
                className={`flex h-full items-center gap-1.5 whitespace-nowrap px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-500 ${
                  subTab === 'code'
                    ? 'border-b-2 border-b-emerald-500 text-emerald-200'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <Code className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{codeTabLabel}</span>
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-2 text-[11px] text-gray-400">
              {subTab === 'code' ? (
                <>
                  <span className="tabular-nums text-gray-500">
                    {isUniversal
                      ? `${companionReplacedCount} từ khóa ánh xạ`
                      : `${transpiled.replacedKeywords} từ khóa · ${transpiled.normalizedIdentifiers} biến`}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-gray-300 transition-colors hover:bg-[#262a35] hover:text-white"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                        <span className="text-emerald-300">Đã chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>Sao chép</span>
                      </>
                    )}
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-2 tabular-nums">
                  <span className="max-w-[160px] truncate text-gray-500">
                    {activeFile.folder ? `${activeFile.folder}/${activeFile.name}` : activeFile.name}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{footerLangLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{lineCount} dòng</span>
                </div>
              )}

              {/* Cụm tăng/giảm cỡ chữ trình soạn thảo (10px–28px) */}
              <div
                className="flex items-center gap-0.5 rounded border border-[#2d3240] bg-[#14151a] px-0.5 py-0.5"
                role="group"
                aria-label="Điều chỉnh cỡ chữ trình soạn thảo"
              >
                <button
                  type="button"
                  onClick={() => doiCoChu(-BUOC_CO_CHU)}
                  disabled={fontSize <= CO_CHU_MIN}
                  aria-label="Giảm cỡ chữ"
                  title="Giảm cỡ chữ (Ctrl + -)"
                  className="rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none text-gray-300 transition-colors hover:bg-[#262a35] hover:text-white disabled:opacity-35 disabled:hover:bg-transparent"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={datLaiCoChu}
                  data-testid="editor-font-size-value"
                  title={`Cỡ chữ hiện tại: ${fontSize}px (bấm để đặt lại ${CO_CHU_MAC_DINH}px)`}
                  className="min-w-[34px] rounded px-1 py-0.5 text-center font-mono text-[10px] leading-none tabular-nums text-gray-300 transition-colors hover:bg-[#262a35] hover:text-white"
                >
                  {fontSize}px
                </button>
                <button
                  type="button"
                  onClick={() => doiCoChu(BUOC_CO_CHU)}
                  disabled={fontSize >= CO_CHU_MAX}
                  aria-label="Tăng cỡ chữ"
                  title="Tăng cỡ chữ (Ctrl + +)"
                  className="rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none text-gray-300 transition-colors hover:bg-[#262a35] hover:text-white disabled:opacity-35 disabled:hover:bg-transparent"
                >
                  A+
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Vùng Monaco Editor */}
        <div
          ref={editorWrapRef}
          className="relative min-h-0 flex-1"
          onContextMenu={(e) => {
            if (!activeFile) return;
            e.preventDefault();
            setContextMenu({ open: true, x: e.clientX, y: e.clientY });
          }}
        >
          {activeFile ? (
            isLoadingFile ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 bg-[#14151a] p-6 text-center text-xs text-gray-300">
                <Loader2 className="h-5 w-5 animate-spin text-sky-400" aria-hidden="true" />
                <p>Đang đọc nội dung tệp &ldquo;{activeFile.name}&rdquo;...</p>
                {typeof activeFile.sizeBytes === 'number' && activeFile.sizeBytes > 0 && (
                  <p className="text-[11px] tabular-nums text-gray-500">
                    Kích thước: {Math.max(1, Math.round(activeFile.sizeBytes / 1024))} KB
                  </p>
                )}
              </div>
            ) : loadError ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 bg-[#14151a] p-6 text-center text-xs text-rose-200">
                <AlertTriangle className="h-5 w-5 text-rose-400" aria-hidden="true" />
                <p className="max-w-md leading-relaxed">{loadError}</p>
                {onRetryLoad && (
                  <button
                    type="button"
                    onClick={onRetryLoad}
                    className="flex items-center gap-1.5 rounded-md border border-[#323745] bg-[#1f2430] px-3 py-1.5 text-xs font-medium text-gray-100 hover:bg-[#2a3142]"
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Thử đọc lại</span>
                  </button>
                )}
              </div>
            ) : (
            <>
              {skipTranslateNotice && (
                <div
                  role="status"
                  className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-950/30 px-3 py-1.5 text-[11px] text-amber-200"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                  <span className="truncate">{skipTranslateNotice}</span>
                </div>
              )}
              <div
                data-testid="monaco-editor-container"
                className={`h-full w-full ${subTab === 'edit' ? 'block' : 'hidden'}`}
              >
                <Editor
                  path={`${activeFile.id}-${isUniversal ? viewMode : 'vn'}`}
                  language={editorLang}
                  theme={VIETCODE_THEME_ID}
                  value={displayValue}
                  onChange={(val) => onChangeContent(activeFile.id, val ?? '')}
                  beforeMount={() => khoiTaoMonacoNoiBo()}
                  onMount={(editor, monaco) => {
                    editorRef.current = editor;
                    monacoRef.current = monaco;
                    setEditorReady(true);
                    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
                      runShortcutRef.current();
                    });
                    editor.addCommand(monaco.KeyCode.F5, () => {
                      runShortcutRef.current();
                    });
                    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyP, () => {
                      quickOpenRef.current();
                    });
                    editor.addCommand(
                      monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyF,
                      () => {
                        globalSearchRef.current();
                      }
                    );
                    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
                      saveShortcutRef.current?.();
                    });
                    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Equal, () =>
                      doiCoChu(BUOC_CO_CHU)
                    );
                    editor.addCommand(
                      monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Equal,
                      () => doiCoChu(BUOC_CO_CHU)
                    );
                    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.NumpadAdd, () =>
                      doiCoChu(BUOC_CO_CHU)
                    );
                    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Minus, () =>
                      doiCoChu(-BUOC_CO_CHU)
                    );
                    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.NumpadSubtract, () =>
                      doiCoChu(-BUOC_CO_CHU)
                    );
                    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Digit0, datLaiCoChu);
                    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Numpad0, datLaiCoChu);
                  }}
                  loading={
                    <div className="flex h-full items-center justify-center bg-[#14151a] text-xs text-gray-400">
                      Đang khởi tạo trình soạn thảo...
                    </div>
                  }
                  options={{
                    contextmenu: false,
                    fontFamily:
                      "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                    fontSize,
                    lineHeight: tinhCaoDong(fontSize),
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    wordWrap: skipTranslateNotice ? 'off' : 'on',
                    automaticLayout: true,
                    tabSize: activeFile.targetLang === 'python' ? 4 : 2,
                    insertSpaces: true,
                    padding: { top: 12, bottom: 12 },
                    smoothScrolling: true,
                    cursorBlinking: 'smooth',
                    suggestOnTriggerCharacters: !skipTranslateNotice,
                    quickSuggestions: skipTranslateNotice
                      ? false
                      : { other: true, comments: false, strings: false },
                    fixedOverflowWidgets: true,
                    hover: { delay: 250, sticky: true, above: false },
                  }}
                />
              </div>

              {subTab === 'code' && (
                <div data-testid="companion-code-container" className="h-full w-full">
                  <Editor
                    path={`companion-${activeFile.id}-${companionMonacoLang}`}
                    language={companionMonacoLang}
                    theme={VIETCODE_THEME_ID}
                    value={displayedCompanionCode}
                    beforeMount={() => khoiTaoMonacoNoiBo()}
                    onMount={(editor, monaco) => {
                      codeEditorRef.current = editor;
                      setCodeEditorReady(true);
                      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Equal, () =>
                        doiCoChu(BUOC_CO_CHU)
                      );
                      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.NumpadAdd, () =>
                        doiCoChu(BUOC_CO_CHU)
                      );
                      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Minus, () =>
                        doiCoChu(-BUOC_CO_CHU)
                      );
                      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.NumpadSubtract, () =>
                        doiCoChu(-BUOC_CO_CHU)
                      );
                      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Digit0, datLaiCoChu);
                    }}
                    options={{
                      contextmenu: false,
                      readOnly: true,
                      domReadOnly: true,
                      fontFamily:
                        "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                      fontSize,
                      lineHeight: tinhCaoDong(fontSize),
                      minimap: { enabled: false },
                      scrollBeyondLastLine: false,
                      wordWrap: skipTranslateNotice ? 'off' : 'on',
                      automaticLayout: true,
                      padding: { top: 12, bottom: 12 },
                    }}
                  />
                </div>
              )}
            </>
            )
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-gray-400">
              <p>Chưa mở tệp nào.</p>
              <p className="mt-1 text-xs text-gray-500">
                Bấm biểu tượng <strong className="text-gray-300">Tệp</strong> bên trái hoặc nhấn{' '}
                <kbd className="rounded border border-[#323745] bg-[#1a1c23] px-1 py-0.5 font-mono text-[11px] text-gray-300">
                  Ctrl+P
                </kbd>{' '}
                để mở tệp.
              </p>
            </div>
          )}
        </div>

        {/* Cảnh báo chuyển mã trung thực khi đang ở tab Mã đích */}
        {activeFile && subTab === 'code' && !isUniversal && transpiled.warnings.length > 0 && (
          <div
            role="status"
            className="flex items-start gap-2 border-t border-amber-500/30 bg-amber-950/30 px-3 py-1.5 text-[11px] text-amber-200"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
            <span className="leading-snug">{transpiled.warnings[0]}</span>
          </div>
        )}

        {/* Thanh ký hiệu nhanh: CHỈ hiện trên màn hình nhỏ (< 768px) */}
        {activeFile && subTab === 'edit' && (
          <MobileSymbolBar
            onInsert={(text) => {
              const editor = editorRef.current;
              if (!editor) return;
              const selection = editor.getSelection();
              if (!selection) return;
              editor.executeEdits('mobile-bar', [
                { range: selection, text, forceMoveMarkers: true },
              ]);
              editor.focus();
            }}
            onUndo={() => editorRef.current?.trigger('mobile-bar', 'undo', null)}
            onRedo={() => editorRef.current?.trigger('mobile-bar', 'redo', null)}
          />
        )}

        {/* Dòng thông tin nhẹ + nút A-/A+ dành riêng cho mobile (desktop đã tích hợp gọn lên sub-bar) */}
        {activeFile && (
          <div className="flex h-7 shrink-0 items-center justify-between gap-2 border-t border-[#262a35] bg-[#1a1c23] px-2.5 text-[11px] text-gray-400 lg:hidden">
            <div className="flex min-w-0 items-center gap-1.5 truncate">
              <span className="truncate">{activeFile.name}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{lineCount} dòng</span>
            </div>
            <div className="flex shrink-0 items-center gap-2 tabular-nums">
              <span>{identifierMode === 'khong_dau' ? 'Không dấu' : 'Unicode'}</span>
              <div
                className="flex items-center gap-0.5 rounded border border-[#2d3240] bg-[#14151a] px-0.5 py-0.5"
                role="group"
                aria-label="Điều chỉnh cỡ chữ trình soạn thảo"
              >
                <button
                  type="button"
                  onClick={() => doiCoChu(-BUOC_CO_CHU)}
                  disabled={fontSize <= CO_CHU_MIN}
                  aria-label="Giảm cỡ chữ"
                  className="rounded px-1.5 py-0.5 text-[10px] font-semibold leading-none text-gray-300 disabled:opacity-35"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={datLaiCoChu}
                  className="min-w-[30px] text-center font-mono text-[10px] leading-none text-gray-300"
                >
                  {fontSize}px
                </button>
                <button
                  type="button"
                  onClick={() => doiCoChu(BUOC_CO_CHU)}
                  disabled={fontSize >= CO_CHU_MAX}
                  aria-label="Tăng cỡ chữ"
                  className="rounded px-1.5 py-0.5 text-[10px] font-semibold leading-none text-gray-300 disabled:opacity-35"
                >
                  A+
                </button>
              </div>
            </div>
          </div>
        )}

        <VietnameseContextMenu
          menu={contextMenu}
          readOnly={subTab === 'code'}
          onClose={() => setContextMenu((prev) => ({ ...prev, open: false }))}
          onCut={handleCut}
          onCopy={handleCopy}
          onPaste={handlePaste}
          onSelectAll={handleSelectAll}
          onUndo={() => editorRef.current?.trigger('vi-menu', 'undo', null)}
          onRedo={() => editorRef.current?.trigger('vi-menu', 'redo', null)}
          onFind={() =>
            (subTab === 'code' ? codeEditorRef.current : editorRef.current)?.trigger(
              'vi-menu',
              'actions.find',
              null
            )
          }
          onRun={onRunShortcut}
        />
      </section>
    );
  }
);

EditorPane.displayName = 'EditorPane';
