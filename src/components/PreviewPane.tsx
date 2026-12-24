import React, { useEffect, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import type { editor as MonacoEditor } from 'monaco-editor';
import { AlertTriangle, Code, Copy, Check, Eye, Play, RefreshCw, Square, Terminal } from 'lucide-react';
import { khoiTaoMonacoNoiBo } from '../editor/monacoSetup';
import { VIETCODE_THEME_ID, VNLANG_ID, VNLANG_PY_ID } from '../editor/vnlangConfig';
import { layProfileNgonNgu } from '../transpiler/universal/universalEngine';
import type { TranspileResult } from '../transpiler/types';
import type { CodeViewMode, IdentifierMode, TargetLang, UniversalLang } from '../types';
import { VietnameseContextMenu, type ContextMenuState } from './VietnameseContextMenu';

export type RightTab = 'preview' | 'code';

interface PreviewPaneProps {
  activeTab: RightTab;
  onTabChange: (tab: RightTab) => void;
  targetLang: TargetLang;
  identifierMode: IdentifierMode;
  isUniversalFile: boolean;
  universalLang?: UniversalLang;
  codeViewMode: CodeViewMode;
  activeFileName: string;
  transpiled: TranspileResult;
  companionCode: string;
  companionReplacedCount: number;
  srcDoc: string;
  iframeKey: number;
  hasRunOnce: boolean;
  isRunningPython: boolean;
  pyodideReady: boolean;
  onRun: () => void;
  onStop: () => void;
}

function tenNgonNguDich(lang: TargetLang): string {
  if (lang === 'python') return 'Python';
  if (lang === 'html') return 'HTML/JS';
  if (lang === 'rust') return 'Rust';
  if (lang === 'c') return 'C';
  if (lang === 'cpp') return 'C++';
  return 'JavaScript';
}

function monacoLangForTarget(lang: TargetLang): string {
  if (lang === 'python') return 'python';
  if (lang === 'html') return 'html';
  if (lang === 'rust') return 'rust';
  if (lang === 'c') return 'c';
  if (lang === 'cpp') return 'cpp';
  return 'javascript';
}

function tenFileDichMau(activeFileName: string, targetLang: TargetLang): string {
  const base = activeFileName.replace(/(\.(py|html|rs|cpp|c))?\.vn$/i, '') || 'chuong_trinh';
  if (targetLang === 'rust') return `${base}.rs`;
  if (targetLang === 'c') return `${base}.c`;
  if (targetLang === 'cpp') return `${base}.cpp`;
  return activeFileName;
}

/**
 * Cột phải chia 2 tab: Live Preview (iframe sandbox / Python / hướng dẫn chạy Rust, C, C++)
 * và tab đối chiếu song song (Mã đích cho .vn hoặc Mã gốc ↔ Tiếng Việt cho file phổ quát).
 */
export const PreviewPane: React.FC<PreviewPaneProps> = ({
  activeTab,
  onTabChange,
  targetLang,
  identifierMode,
  isUniversalFile,
  universalLang,
  codeViewMode,
  activeFileName,
  transpiled,
  companionCode,
  companionReplacedCount,
  srcDoc,
  iframeKey,
  hasRunOnce,
  isRunningPython,
  pyodideReady,
  onRun,
  onStop,
}) => {
  const [copied, setCopied] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({ open: false, x: 0, y: 0 });
  const codeEditorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);

  useEffect(() => {
    khoiTaoMonacoNoiBo();
  }, []);

  const profile = isUniversalFile && universalLang
    ? layProfileNgonNgu(universalLang)
    : targetLang === 'rust' || targetLang === 'c' || targetLang === 'cpp'
      ? layProfileNgonNgu(targetLang)
      : null;
  const isExternalRuntime = Boolean(profile?.runtime === 'external');
  const displayedCode = isUniversalFile ? companionCode : transpiled.code;
  const codeTabLabel = isUniversalFile ? (codeViewMode === 'vi' ? 'Mã gốc' : 'Tiếng Việt') : 'Mã đích';

  const codeEditorLang = (() => {
    if (isUniversalFile && profile) {
      if (codeViewMode === 'vi') return profile.monacoLanguage;
      return profile.id === 'python' ? VNLANG_PY_ID : VNLANG_ID;
    }
    return monacoLangForTarget(targetLang);
  })();

  const cmdTargetFile = isUniversalFile ? activeFileName : tenFileDichMau(activeFileName, targetLang);
  const rawRunCmd = profile?.runCommandHint?.replace('{file}', cmdTargetFile) ?? '';
  const parenMatch = rawRunCmd.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  const runCmd = parenMatch ? parenMatch[1].trim() : rawRunCmd.trim();
  const runCmdNote = parenMatch ? parenMatch[2].trim() : '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(displayedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Bỏ qua nếu môi trường chặn clipboard
    }
  };

  const handleCopyCmd = async () => {
    if (!runCmd) return;
    try {
      await navigator.clipboard.writeText(runCmd);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1600);
    } catch {
      // Bỏ qua nếu môi trường chặn clipboard
    }
  };

  return (
    <section
      aria-label="Kết quả xem trước và mã đối chiếu"
      className="flex h-full min-w-0 flex-col bg-[#14151a]"
    >
      {/* Thanh chuyển 2 tab */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[#2a2e39] bg-[#1a1c23] px-2">
        <div role="tablist" aria-label="Chế độ xem cột phải" className="flex h-full items-center gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'preview'}
            onClick={() => onTabChange('preview')}
            className={`flex h-full items-center gap-1.5 px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-500 ${
              activeTab === 'preview'
                ? 'border-b-2 border-b-blue-500 text-gray-100'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Live Preview</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'code'}
            onClick={() => onTabChange('code')}
            className={`flex h-full items-center gap-1.5 px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-500 ${
              activeTab === 'code'
                ? 'border-b-2 border-b-blue-500 text-gray-100'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Code className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{codeTabLabel}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeTab === 'preview' && targetLang !== 'python' && !isExternalRuntime && (
            <>
              {hasRunOnce && (
                <button
                  type="button"
                  onClick={onStop}
                  title="Dừng Live Preview"
                  aria-label="Dừng xem trước"
                  className="rounded p-1.5 text-rose-300 transition-colors hover:bg-rose-600/25 hover:text-rose-200"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={onRun}
                title="Chạy lại Live Preview"
                aria-label="Làm mới xem trước"
                className="rounded p-1.5 text-gray-400 transition-colors hover:bg-[#262a35] hover:text-gray-100"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          )}
          {activeTab === 'code' && (
            <button
              type="button"
              onClick={handleCopy}
              title={`Sao chép ${codeTabLabel.toLowerCase()}`}
              className="flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-gray-300 transition-colors hover:bg-[#262a35] hover:text-white whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                  <span>Đã chép</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  <span>Sao chép</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Nội dung tab */}
      <div className="relative min-h-0 flex-1">
        {/* Giữ iframe sandbox luôn tồn tại khi đã chạy JS/HTML để Ctrl+Enter luôn thực thi ngay cả khi đang soi mã đối chiếu */}
        {!isExternalRuntime && targetLang !== 'python' && hasRunOnce && (
          <iframe
            key={iframeKey}
            title="Live Preview VietCode"
            sandbox="allow-scripts"
            srcDoc={srcDoc}
            data-testid="preview-iframe"
            className={`h-full w-full border-0 ${
              activeTab === 'preview' ? 'block' : 'hidden'
            } ${targetLang === 'html' ? 'bg-white' : 'bg-[#14151a]'}`}
          />
        )}

        {activeTab === 'preview' && isExternalRuntime && profile && (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <div className="max-w-md space-y-3 rounded-lg border border-[#2a2e39] bg-[#1a1c23] p-5 text-left">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-gray-100">
                  {isUniversalFile
                    ? `Biên dịch & chạy mã ${profile.label} gốc`
                    : `Biên dịch & chạy mã ${profile.label} đã chuyển`}
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-gray-400">
                {isUniversalFile ? (
                  <>
                    VietCode giữ nguyên <strong className="text-gray-200">mã gốc {profile.label}</strong>{' '}
                    khi bạn đọc và sửa bằng tiếng Việt.
                  </>
                ) : (
                  <>
                    VietCode đã chuyển mã tiếng Việt sang <strong className="text-gray-200">{profile.label}</strong>.
                  </>
                )}{' '}
                Trình duyệt tĩnh không tự chạy trình biên dịch native ({profile.shortLabel}), nên bạn sao chép lệnh dưới đây để chạy trên máy hoặc môi trường CI:
              </p>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 rounded-md border border-[#323745] bg-[#14151a] px-3 py-2">
                  <code className="min-w-0 overflow-x-auto whitespace-pre-wrap break-words font-mono text-xs text-emerald-300">
                    {runCmd}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyCmd}
                    className="shrink-0 rounded px-2 py-1 text-[11px] font-medium text-gray-300 hover:bg-[#262a35]"
                  >
                    {copiedCmd ? 'Đã chép' : 'Chép lệnh'}
                  </button>
                </div>
                {runCmdNote && (
                  <p className="text-[11px] text-gray-500">Gợi ý thêm: {runCmdNote}</p>
                )}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onTabChange('code')}
                  className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                >
                  Xem {codeTabLabel}
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="rounded-md border border-[#323745] bg-[#242731] px-3 py-1.5 text-xs font-medium text-gray-200 hover:bg-[#2e3240]"
                >
                  {copied ? 'Đã chép mã' : `Chép ${codeTabLabel}`}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'preview' && !isExternalRuntime && targetLang === 'python' && (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <div className="max-w-sm space-y-3 rounded-lg border border-[#2a2e39] bg-[#1a1c23] p-5">
              <h2 className="text-sm font-semibold text-gray-100">
                Môi trường chạy Python (Pyodide)
              </h2>
              <p className="text-xs leading-relaxed text-gray-400">
                {isUniversalFile
                  ? 'Khi bấm Chạy gốc, VietCode luôn chạy đúng mã Python gốc trên trình duyệt qua WebAssembly (Pyodide).'
                  : 'Mã Python được chạy trực tiếp trên trình duyệt qua WebAssembly (Pyodide).'}
              </p>
              <p className="text-[11px] text-gray-500">
                {pyodideReady
                  ? 'Pyodide đã được nạp sẵn trong phiên này.'
                  : 'Lần chạy đầu tiên sẽ tự động tải Pyodide từ CDN (~15–20MB).'}
              </p>
              <div className="pt-1 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onRun}
                  disabled={isRunningPython}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>{isRunningPython ? 'Đang chạy Python...' : 'Chạy mã Python'}</span>
                </button>
                {isRunningPython && (
                  <button
                    type="button"
                    onClick={onStop}
                    className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-600/20 px-3 py-1.5 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-600/35"
                  >
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>Dừng</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onTabChange('code')}
                  className="rounded-md border border-[#323745] bg-[#242731] px-3 py-1.5 text-xs font-medium text-gray-200 hover:bg-[#2e3240]"
                >
                  Soi mã
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'preview' && !isExternalRuntime && targetLang !== 'python' && !hasRunOnce && (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <div className="max-w-xs space-y-3">
              <p className="text-sm font-medium text-gray-200">Sẵn sàng xem trước</p>
              <p className="text-xs leading-relaxed text-gray-400">
                Nhấn <strong className="text-gray-200">{isUniversalFile ? 'Chạy gốc' : 'Chạy'}</strong>{' '}
                (hoặc{' '}
                <kbd className="rounded border border-[#323745] bg-[#1a1c23] px-1 py-0.5 font-mono text-[11px] text-gray-300">
                  Ctrl+Enter
                </kbd>
                ) để thực thi trong khung sandbox an toàn.
              </p>
              <button
                type="button"
                onClick={onRun}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>Chạy ngay</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'code' && (
          <div
            className="h-full w-full"
            data-testid="transpiled-code-container"
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu({ open: true, x: e.clientX, y: e.clientY });
            }}
          >
            <Editor
              path={`preview-${codeEditorLang}`}
              language={codeEditorLang}
              theme={VIETCODE_THEME_ID}
              value={displayedCode}
              beforeMount={() => khoiTaoMonacoNoiBo()}
              onMount={(editor) => {
                codeEditorRef.current = editor;
              }}
              options={{
                contextmenu: false,
                readOnly: true,
                fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                fontSize: 13,
                lineHeight: 22,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                wordWrap: 'on',
                automaticLayout: true,
                padding: { top: 12, bottom: 12 },
                domReadOnly: true,
              }}
            />
          </div>
        )}
      </div>

      {/* Cảnh báo trung thực khi có cú pháp ngoài tập lệnh phổ quát */}
      {!isUniversalFile && transpiled.warnings.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-2 border-t border-amber-500/30 bg-amber-950/30 px-3 py-1.5 text-[11px] text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
          <span className="leading-snug">{transpiled.warnings[0]}</span>
        </div>
      )}

      {/* Dòng thông tin chuyển mã (văn bản phẳng, không pill) */}
      <div className="flex h-7 shrink-0 items-center justify-between border-t border-[#262a35] bg-[#1a1c23] px-3 text-[11px] text-gray-400">
        {isUniversalFile && profile ? (
          <>
            <div className="flex items-center gap-2 truncate">
              <span>Đối chiếu: {codeTabLabel}</span>
              <span aria-hidden="true">·</span>
              <span>Bảo toàn 1-1</span>
            </div>
            <div className="flex items-center gap-2 tabular-nums shrink-0">
              <span>{companionReplacedCount} từ khóa ánh xạ</span>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 truncate">
              <span>Đích: {tenNgonNguDich(targetLang)}</span>
              <span aria-hidden="true">·</span>
              <span>{identifierMode === 'khong_dau' ? 'Tên không dấu' : 'Giữ Unicode'}</span>
            </div>
            <div className="flex items-center gap-2 tabular-nums shrink-0">
              <span>{transpiled.replacedKeywords} từ khóa</span>
              <span aria-hidden="true">·</span>
              <span>{transpiled.normalizedIdentifiers} biến</span>
            </div>
          </>
        )}
      </div>
      <VietnameseContextMenu
        menu={contextMenu}
        readOnly
        onClose={() => setContextMenu((prev) => ({ ...prev, open: false }))}
        onCopy={async () => {
          const editor = codeEditorRef.current;
          const model = editor?.getModel();
          const selection = editor?.getSelection();
          const text =
            selection && !selection.isEmpty() && model
              ? model.getValueInRange(selection)
              : displayedCode;
          try {
            await navigator.clipboard.writeText(text);
          } catch {
            editor?.trigger('vi-menu', 'editor.action.clipboardCopyAction', null);
          }
        }}
        onSelectAll={() => {
          const editor = codeEditorRef.current;
          const model = editor?.getModel();
          if (editor && model) {
            editor.setSelection(model.getFullModelRange());
            editor.focus();
          }
        }}
        onFind={() => codeEditorRef.current?.trigger('vi-menu', 'actions.find', null)}
      />
    </section>
  );
};
