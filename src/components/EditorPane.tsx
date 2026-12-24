import React, { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import Editor from '@monaco-editor/react';
import type { editor as MonacoEditor } from 'monaco-editor';
import { FileCode2, FileText, Languages, RotateCcw, X } from 'lucide-react';
import { khoiTaoMonacoNoiBo } from '../editor/monacoSetup';
import { kiemTraCuPhapTrucTiep } from '../editor/kiemTraCuPhap';
import { VIETCODE_THEME_ID, VNLANG_ID, VNLANG_PY_ID } from '../editor/vnlangConfig';
import { coTheChuyenHtmlCss } from '../transpiler/htmlCssTranspiler';
import { layProfileNgonNgu } from '../transpiler/universal/universalEngine';
import type { CodeViewMode, ProjectFile, TargetLang, UniversalLang } from '../types';
import { MobileSymbolBar } from './MobileSymbolBar';
import { VietnameseContextMenu, type ContextMenuState } from './VietnameseContextMenu';

export interface EditorPaneHandle {
  insertText: (text: string) => void;
  revealLine: (line: number) => void;
}

interface EditorPaneProps {
  files: ProjectFile[];
  openFileIds: string[];
  activeFile: ProjectFile | null;
  displayValue: string;
  viewMode: CodeViewMode;
  onSelectFile: (id: string) => void;
  onCloseTab: (id: string) => void;
  onChangeContent: (id: string, value: string) => void;
  onRunShortcut: () => void;
  onConvertWebVi?: () => void;
  onConvertWebOrig?: () => void;
}

function bieuTuongTab(lang: TargetLang, universalLang?: UniversalLang) {
  if (lang === 'rust' || universalLang === 'rust') {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-orange-300" aria-hidden="true" />;
  }
  if (lang === 'c' || lang === 'cpp' || universalLang === 'c' || universalLang === 'cpp') {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-indigo-300" aria-hidden="true" />;
  }
  if (universalLang === 'typescript') {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-blue-400" aria-hidden="true" />;
  }
  if (lang === 'python' || universalLang === 'python') {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />;
  }
  if (universalLang === 'css') {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-sky-300" aria-hidden="true" />;
  }
  if (lang === 'html' || universalLang === 'html') {
    return <FileText className="h-3.5 w-3.5 shrink-0 text-orange-400" aria-hidden="true" />;
  }
  return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />;
}

/**
 * Cột giữa: Monaco Editor chạy 100% cục bộ với ngôn ngữ tiếng Việt tùy chỉnh (vnlang)
 * kèm thanh tab quản lý các file đang mở.
 */
export const EditorPane = forwardRef<EditorPaneHandle, EditorPaneProps>(
  (
    {
      files,
      openFileIds,
      activeFile,
      displayValue,
      viewMode,
      onSelectFile,
      onCloseTab,
      onChangeContent,
      onRunShortcut,
      onConvertWebVi,
      onConvertWebOrig,
    },
    ref
  ) => {
    const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);
    const monacoRef = useRef<typeof import('monaco-editor') | null>(null);
    const runShortcutRef = useRef(onRunShortcut);
    const tabRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const [contextMenu, setContextMenu] = useState<ContextMenuState>({ open: false, x: 0, y: 0 });
    const [editorReady, setEditorReady] = useState(false);

    useEffect(() => {
      runShortcutRef.current = onRunShortcut;
    }, [onRunShortcut]);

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
        const issues = kiemTraCuPhapTrucTiep(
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
    }, [editorReady, activeFile, displayValue, viewMode]);

    useEffect(() => {
      if (!activeFile?.id) return;
      const el = tabRefs.current[activeFile.id];
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
      }
    }, [activeFile?.id]);

    const handleCopy = async () => {
      const editor = editorRef.current;
      if (!editor) return;
      const model = editor.getModel();
      const selection = editor.getSelection();
      const text = selection && !selection.isEmpty() && model
        ? model.getValueInRange(selection)
        : displayValue;
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        editor.trigger('vi-menu', 'editor.action.clipboardCopyAction', null);
      }
      editor.focus();
    };

    const handleCut = async () => {
      const editor = editorRef.current;
      if (!editor) return;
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
      if (!editor) return;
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
      const editor = editorRef.current;
      if (!editor) return;
      const model = editor.getModel();
      if (model) {
        editor.setSelection(model.getFullModelRange());
      }
      editor.focus();
    };

    useImperativeHandle(ref, () => ({
      insertText(text: string) {
        const editor = editorRef.current;
        if (!editor) return;
        const selection = editor.getSelection();
        if (!selection) return;
        editor.executeEdits('tu-dien', [
          {
            range: selection,
            text,
            forceMoveMarkers: true,
          },
        ]);
        editor.focus();
      },
      revealLine(line: number) {
        const editor = editorRef.current;
        if (!editor) return;
        editor.revealLineInCenter(line);
        editor.setPosition({ lineNumber: line, column: 1 });
        editor.focus();
      },
    }));

    const openFiles = openFileIds
      .map((id) => files.find((f) => f.id === id))
      .filter((f): f is ProjectFile => Boolean(f));

    const lineCount = displayValue ? displayValue.split('\n').length : 0;
    const isUniversal = activeFile?.origin === 'universal' && Boolean(activeFile.universalLang);
    const editorLang = (() => {
      if (!activeFile) return VNLANG_ID;
      if (isUniversal && activeFile.universalLang) {
        if (viewMode === 'goc') return layProfileNgonNgu(activeFile.universalLang).monacoLanguage;
        return activeFile.universalLang === 'python' ? VNLANG_PY_ID : VNLANG_ID;
      }
      return activeFile.targetLang === 'python' ? VNLANG_PY_ID : VNLANG_ID;
    })();
    const footerLangLabel = isUniversal && activeFile?.universalLang
      ? `${layProfileNgonNgu(activeFile.universalLang).shortLabel} · ${viewMode === 'vi' ? 'Tiếng Việt' : 'Mã gốc'}`
      : 'vnlang';
    const showWebConvertButtons = Boolean(
      activeFile &&
        onConvertWebVi &&
        onConvertWebOrig &&
        coTheChuyenHtmlCss(activeFile.name, activeFile.content)
    );

    return (
      <section aria-label="Trình soạn thảo mã tiếng Việt" className="flex h-full min-w-0 flex-col bg-[#14151a]">
        {/* Thanh tab các file đang mở + nút chuyển nhanh HTML/CSS sang Tiếng Việt */}
        <div className="flex h-9 shrink-0 items-center justify-between border-b border-[#2a2e39] bg-[#1a1c23]">
          <div
            role="tablist"
            aria-label="Các tệp đang mở"
            className="flex h-full min-w-0 flex-1 items-center overflow-x-auto"
          >
          {openFiles.map((file) => {
            const isActive = activeFile?.id === file.id;
            return (
              <div
                key={file.id}
                ref={(node) => {
                  tabRefs.current[file.id] = node;
                }}
                className={`group flex h-full shrink-0 items-center border-r border-[#262a35] transition-colors ${
                  isActive
                    ? 'bg-[#14151a] text-gray-100 border-b-2 border-b-blue-500'
                    : 'bg-[#1a1c23] text-gray-400 hover:bg-[#20232d] hover:text-gray-200'
                }`}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelectFile(file.id)}
                  className="flex h-full items-center gap-1.5 pl-3 pr-2 text-xs font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-500"
                >
                  {bieuTuongTab(file.targetLang, file.universalLang)}
                  <span>{file.name}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(file.id);
                  }}
                  aria-label={`Đóng ${file.name}`}
                  className="mr-1.5 rounded p-0.5 text-gray-500 hover:bg-[#2e3342] hover:text-gray-200"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            );
          })}
          </div>

          {showWebConvertButtons && (
            <div className="flex shrink-0 items-center gap-1 border-l border-[#262a35] px-1.5">
              {(!isUniversal || viewMode === 'goc') && (
                <button
                  type="button"
                  onClick={onConvertWebVi}
                  aria-label="Đổi HTML/CSS sang tiếng Việt"
                  title="Đổi các thẻ và thuộc tính HTML/CSS sang tiếng Việt có dấu"
                  className="inline-flex h-6 items-center gap-1 rounded bg-blue-600/20 px-2 text-[11px] font-medium text-blue-300 border border-blue-500/30 transition-colors hover:bg-blue-600/30 whitespace-nowrap shrink-0"
                >
                  <Languages className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Đổi sang TV</span>
                </button>
              )}
              {(!isUniversal || viewMode === 'vi') && (
                <button
                  type="button"
                  onClick={onConvertWebOrig}
                  aria-label="Chuyển HTML/CSS về mã chuẩn"
                  title="Chuyển HTML/CSS tiếng Việt về mã chuẩn trình duyệt"
                  className="inline-flex h-6 items-center gap-1 rounded border border-[#323745] bg-[#242731] px-2 text-[11px] font-medium text-gray-300 transition-colors hover:bg-[#2e3240] hover:text-gray-100 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Về chuẩn</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Vùng Monaco Editor */}
        <div
          className="relative min-h-0 flex-1"
          data-testid="monaco-editor-container"
          onContextMenu={(e) => {
            if (!activeFile) return;
            e.preventDefault();
            setContextMenu({ open: true, x: e.clientX, y: e.clientY });
          }}
        >
          {activeFile ? (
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
              }}
              loading={
                <div className="flex h-full items-center justify-center bg-[#14151a] text-xs text-gray-400">
                  Đang khởi tạo trình soạn thảo...
                </div>
              }
              options={{
                contextmenu: false,
                fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                fontSize: 13.5,
                lineHeight: 22,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                wordWrap: 'on',
                automaticLayout: true,
                tabSize: activeFile.targetLang === 'python' ? 4 : 2,
                insertSpaces: true,
                padding: { top: 12, bottom: 12 },
                smoothScrolling: true,
                cursorBlinking: 'smooth',
                suggestOnTriggerCharacters: true,
                quickSuggestions: { other: true, comments: false, strings: false },
              }}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-gray-400">
              <p>Chưa mở tệp nào.</p>
              <p className="mt-1 text-xs text-gray-500">
                Chọn một tệp ở cột trái hoặc tạo tệp mới để bắt đầu viết code tiếng Việt.
              </p>
            </div>
          )}
        </div>

        {/* Thanh ký hiệu nhanh cho mobile / tablet */}
        {activeFile && (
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

        {/* Dòng thông tin nhẹ của editor */}
        {activeFile && (
          <div className="flex h-7 shrink-0 items-center justify-between border-t border-[#262a35] bg-[#1a1c23] px-3 text-[11px] text-gray-400">
            <div className="flex items-center gap-2 truncate">
              <span>{activeFile.folder ? `${activeFile.folder}/${activeFile.name}` : activeFile.name}</span>
              <span aria-hidden="true">·</span>
              <span>{footerLangLabel}</span>
            </div>
            <div className="flex items-center gap-2 tabular-nums shrink-0">
              <span>{lineCount} dòng</span>
              <span aria-hidden="true">·</span>
              <span>UTF-8</span>
            </div>
          </div>
        )}
        <VietnameseContextMenu
          menu={contextMenu}
          onClose={() => setContextMenu((prev) => ({ ...prev, open: false }))}
          onCut={handleCut}
          onCopy={handleCopy}
          onPaste={handlePaste}
          onSelectAll={handleSelectAll}
          onUndo={() => editorRef.current?.trigger('vi-menu', 'undo', null)}
          onRedo={() => editorRef.current?.trigger('vi-menu', 'redo', null)}
          onFind={() => editorRef.current?.trigger('vi-menu', 'actions.find', null)}
          onRun={onRunShortcut}
        />
      </section>
    );
  }
);

EditorPane.displayName = 'EditorPane';
