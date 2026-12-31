import React, { useEffect, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import type { editor as MonacoEditor } from 'monaco-editor';
import {
  AlertTriangle,
  Check,
  Copy,
  Crosshair,
  Eye,
  LayoutGrid,
  Play,
  RefreshCw,
  Square,
  Terminal,
  Trash2,
} from 'lucide-react';
import { khoiTaoMonacoNoiBo } from '../editor/monacoSetup';
import { VIETCODE_THEME_ID, VNLANG_ID, VNLANG_PY_ID } from '../editor/vnlangConfig';
import type { PythonVisualScene } from '../runtime/pythonVisualSchema';
import type { TranspileResult } from '../transpiler/types';
import { layProfileNgonNgu } from '../transpiler/universal/universalEngine';
import type { CodeViewMode, IdentifierMode, TargetLang, UniversalLang } from '../types';
import { VietnameseContextMenu, type ContextMenuState } from './VietnameseContextMenu';

export type RightTab = 'preview' | 'code';

interface PreviewPaneProps {
  /** 'preview' cho Live Preview / Runtime, 'code' khi mobile mở tab Mã đích */
  mode: RightTab;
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
  pythonVisual?: PythonVisualScene | null;
  inspectHover?: boolean;
  outlineAll?: boolean;
  hoveredLine?: number | null;
  isLinkedHtmlPreview?: boolean;
  iframeRef?: React.RefObject<HTMLIFrameElement | null>;
  onToggleInspectHover?: () => void;
  onToggleOutlineAll?: () => void;
  onClearPythonVisual?: () => void;
  onRun: () => void;
  onStop: () => void;
  onOpenCodeView?: () => void;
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

function tenFileDichMau(activeFileName: string, targetLang: TargetLang): string {
  const base = activeFileName.replace(/(\.(py|html|tsx?|rs|cpp|c))?\.vn$/i, '') || 'chuong_trinh';
  if (targetLang === 'typescript') return `${base}.ts`;
  if (targetLang === 'rust') return `${base}.rs`;
  if (targetLang === 'c') return `${base}.c`;
  if (targetLang === 'cpp') return `${base}.cpp`;
  return activeFileName;
}

/**
 * Khung Live Preview (iframe sandbox / Pyodide / hướng dẫn lệnh Rust-C-C++)
 * và chế độ xem Mã đích cho màn hình di động.
 */
export const PreviewPane: React.FC<PreviewPaneProps> = ({
  mode,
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
  pythonVisual = null,
  inspectHover = true,
  outlineAll = false,
  hoveredLine = null,
  isLinkedHtmlPreview = false,
  iframeRef,
  onToggleInspectHover,
  onToggleOutlineAll,
  onClearPythonVisual,
  onRun,
  onStop,
  onOpenCodeView,
}) => {
  const [copied, setCopied] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({ open: false, x: 0, y: 0 });
  const codeEditorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof import('monaco-editor') | null>(null);
  const codeDecorationsRef = useRef<MonacoEditor.IEditorDecorationsCollection | null>(null);
  const [codeReady, setCodeReady] = useState(false);

  useEffect(() => {
    khoiTaoMonacoNoiBo();
  }, []);

  useEffect(() => {
    const editor = codeEditorRef.current;
    const monacoApi = monacoRef.current;
    if (!codeReady || !editor || !monacoApi || mode !== 'code') return;
    if (!codeDecorationsRef.current) {
      codeDecorationsRef.current = editor.createDecorationsCollection([]);
    }
    const model = editor.getModel();
    if (!model || !hoveredLine || hoveredLine < 1 || hoveredLine > model.getLineCount()) {
      codeDecorationsRef.current.clear();
      return;
    }
    codeDecorationsRef.current.set([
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
  }, [codeReady, hoveredLine, mode]);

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
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Bỏ qua nếu môi trường chặn clipboard
    }
  };

  const handleCopyCmd = async () => {
    if (!runCmd) return;
    try {
      await navigator.clipboard.writeText(runCmd);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1600);
    } catch {
      // Bỏ qua nếu môi trường chặn clipboard
    }
  };

  return (
    <section
      aria-label={mode === 'preview' ? 'Khung xem trước trực tiếp' : 'Mã đối chiếu'}
      className="flex h-full min-h-0 min-w-0 flex-col bg-[#14151a]"
    >
      {/* Thanh tiêu đề gọn (32px) */}
      <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-[#262a35] bg-[#16181f] px-2.5">
        <div className="flex items-center gap-1.5 text-xs font-medium text-gray-200">
          <Eye className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
          <span>{mode === 'preview' ? 'Live Preview' : codeTabLabel}</span>
          {mode === 'preview' &&
            (targetLang === 'html' || isLinkedHtmlPreview) &&
            !isExternalRuntime &&
            hasRunOnce && (
              <span
                data-testid="live-reload-indicator"
                title="Live Reload đang bật: tự động cập nhật sau 500ms khi dừng gõ (bấm Dừng để tạm ngắt)"
                className="ml-1 inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium leading-none text-emerald-300"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                <span>Live</span>
              </span>
            )}
          {mode === 'code' && (
            <span className="text-[11px] font-normal tabular-nums text-gray-500">
              {isUniversalFile
                ? `${companionReplacedCount} ánh xạ`
                : `${transpiled.replacedKeywords} từ khóa`}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {mode === 'preview' && targetLang !== 'python' && !isExternalRuntime && (
            <>
              {targetLang === 'html' && onToggleInspectHover && (
                <button
                  type="button"
                  onClick={onToggleInspectHover}
                  aria-pressed={inspectHover}
                  aria-label={inspectHover ? 'Tắt soi mã khi hover' : 'Bật soi mã khi hover'}
                  title="Bật/tắt soi dòng mã tương ứng khi di chuột vào phần tử trên Live Preview"
                  className={`flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    inspectHover
                      ? 'border border-sky-500/40 bg-sky-500/20 text-sky-300'
                      : 'border border-transparent text-gray-400 hover:bg-[#262a35] hover:text-gray-200'
                  }`}
                >
                  <Crosshair className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Soi hover</span>
                </button>
              )}
              {targetLang === 'html' && onToggleOutlineAll && (
                <button
                  type="button"
                  onClick={onToggleOutlineAll}
                  aria-pressed={outlineAll}
                  data-testid="toggle-outline-all"
                  aria-label={
                    outlineAll ? 'Tắt khung tất cả phần tử' : 'Bật khung tất cả phần tử'
                  }
                  title="Hiện đường viền mờ và nhãn thẻ cho tất cả phần tử HTML trên Live Preview"
                  className={`mr-0.5 flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    outlineAll
                      ? 'border border-cyan-400/45 bg-cyan-500/20 text-cyan-200'
                      : 'border border-transparent text-gray-400 hover:bg-[#262a35] hover:text-gray-200'
                  }`}
                >
                  <LayoutGrid className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Soi tất cả</span>
                </button>
              )}
              {hasRunOnce && (
                <button
                  type="button"
                  onClick={onStop}
                  title="Dừng Live Preview"
                  aria-label="Dừng xem trước"
                  className="rounded p-1 text-rose-300 transition-colors hover:bg-rose-600/25 hover:text-rose-200"
                >
                  <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={onRun}
                title="Chạy lại Live Preview"
                aria-label="Làm mới xem trước"
                className="rounded p-1 text-gray-400 transition-colors hover:bg-[#262a35] hover:text-gray-100"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          )}
          {mode === 'code' && (
            <button
              type="button"
              onClick={handleCopy}
              title={`Sao chép ${codeTabLabel.toLowerCase()}`}
              className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-gray-300 transition-colors hover:bg-[#262a35] hover:text-white"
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

      {/* Nội dung chính */}
      <div className="relative min-h-0 flex-1">
        {!isExternalRuntime && targetLang !== 'python' && hasRunOnce && (
          <iframe
            ref={iframeRef}
            key={iframeKey}
            title="Live Preview VNCODE"
            sandbox="allow-scripts"
            allow="autoplay"
            srcDoc={srcDoc}
            data-testid="preview-iframe"
            className={`h-full w-full border-0 ${mode === 'preview' ? 'block' : 'hidden'} ${
              targetLang === 'html' || isLinkedHtmlPreview ? 'bg-white' : 'bg-[#14151a]'
            }`}
          />
        )}

        {mode === 'preview' && isExternalRuntime && profile && (
          <div className="flex h-full flex-col items-center justify-center p-5 text-center">
            <div className="max-w-md space-y-3 rounded-lg border border-[#2a2e39] bg-[#1a1c23] p-5 text-left">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-gray-100">
                  Biên dịch & chạy mã {profile.label}
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-gray-400">
                Trình duyệt tĩnh không tích hợp trình biên dịch native ({profile.shortLabel}). Sao chép
                lệnh sau để chạy trên máy hoặc CI:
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
                {runCmdNote && <p className="text-[11px] text-gray-500">Gợi ý: {runCmdNote}</p>}
              </div>
              <div className="flex items-center gap-2 pt-1">
                {onOpenCodeView && (
                  <button
                    type="button"
                    onClick={onOpenCodeView}
                    className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                  >
                    Xem {codeTabLabel}
                  </button>
                )}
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

        {mode === 'preview' && !isExternalRuntime && targetLang === 'python' && (
          pythonVisual ? (
            <div className="flex h-full min-h-0 flex-col gap-2.5 overflow-auto p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#2a2e39] bg-[#1a1c23] px-3 py-1.5">
                <span className="truncate text-xs font-medium text-gray-200">
                  {pythonVisual.title || 'Đồ họa Python (ve_hinh)'}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onRun}
                    disabled={isRunningPython}
                    className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
                  >
                    <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>{isRunningPython ? 'Đang chạy...' : 'Chạy lại'}</span>
                  </button>
                  {onClearPythonVisual && (
                    <button
                      type="button"
                      onClick={onClearPythonVisual}
                      title="Xóa khung hình SVG"
                      aria-label="Xóa khung hình SVG"
                      className="inline-flex items-center gap-1 rounded border border-[#323745] bg-[#242731] px-2 py-1 text-[11px] font-medium text-gray-300 transition-colors hover:bg-[#2e3240] hover:text-white"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Xóa hình</span>
                    </button>
                  )}
                </div>
              </div>
              <div className="flex min-h-0 flex-1 items-center justify-center rounded-lg border border-[#2a2e39] bg-[#101218] p-2">
                <svg
                  data-testid="python-visual-svg"
                  role="img"
                  aria-label={pythonVisual.title || 'Kết quả đồ họa Python SVG'}
                  viewBox={`0 0 ${pythonVisual.width} ${pythonVisual.height}`}
                  className="block h-auto max-h-full w-full max-w-full rounded-md"
                >
                  <rect
                    x={0}
                    y={0}
                    width={pythonVisual.width}
                    height={pythonVisual.height}
                    fill={pythonVisual.bg}
                    rx={8}
                  />
                  {pythonVisual.items.map((item, idx) => {
                    if (item.type === 'line') {
                      return (
                        <line
                          key={idx}
                          x1={item.x1}
                          y1={item.y1}
                          x2={item.x2}
                          y2={item.y2}
                          stroke={item.stroke}
                          strokeWidth={item.strokeWidth}
                          strokeOpacity={item.opacity}
                          strokeDasharray={item.strokeDasharray}
                          strokeLinecap="round"
                        />
                      );
                    }
                    if (item.type === 'rect') {
                      return (
                        <rect
                          key={idx}
                          x={item.x}
                          y={item.y}
                          width={item.width}
                          height={item.height}
                          fill={item.fill}
                          stroke={item.stroke}
                          strokeWidth={item.strokeWidth}
                          rx={item.rx}
                          fillOpacity={item.opacity}
                        />
                      );
                    }
                    if (item.type === 'circle') {
                      return (
                        <circle
                          key={idx}
                          cx={item.cx}
                          cy={item.cy}
                          r={item.r}
                          fill={item.fill}
                          stroke={item.stroke}
                          strokeWidth={item.strokeWidth}
                          fillOpacity={item.opacity}
                        />
                      );
                    }
                    if (item.type === 'polyline') {
                      const pts = item.points.map(([x, y]) => `${x},${y}`).join(' ');
                      if (item.closed) {
                        return (
                          <polygon
                            key={idx}
                            points={pts}
                            fill={item.fill ?? 'none'}
                            stroke={item.stroke}
                            strokeWidth={item.strokeWidth}
                            strokeLinejoin="round"
                            fillOpacity={item.opacity}
                            strokeOpacity={item.opacity}
                          />
                        );
                      }
                      return (
                        <polyline
                          key={idx}
                          points={pts}
                          fill={item.fill ?? 'none'}
                          stroke={item.stroke}
                          strokeWidth={item.strokeWidth}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeOpacity={item.opacity}
                        />
                      );
                    }
                    return (
                      <text
                        key={idx}
                        x={item.x}
                        y={item.y}
                        fill={item.fill}
                        fontSize={item.fontSize}
                        textAnchor={item.anchor ?? 'start'}
                        fontWeight={item.weight ?? 'normal'}
                        fontFamily="system-ui, -apple-system, sans-serif"
                      >
                        {item.text}
                      </text>
                    );
                  })}
                </svg>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-5 text-center">
              <div className="max-w-sm space-y-3 rounded-lg border border-[#2a2e39] bg-[#1a1c23] p-5">
                <h2 className="text-sm font-semibold text-gray-100">
                  Môi trường Python (Pyodide)
                </h2>
                <p className="text-xs leading-relaxed text-gray-400">
                  {pyodideReady
                    ? 'Pyodide đã sẵn sàng. Dùng import ve_hinh để vẽ SVG, bút rùa và biểu đồ tại đây.'
                    : 'Lần chạy đầu sẽ tự tải Pyodide (~15–20MB) và lưu đệm offline. Có sẵn mô-đun vẽ SVG ve_hinh.'}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onRun}
                    disabled={isRunningPython}
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>{isRunningPython ? 'Đang chạy...' : 'Chạy mã Python'}</span>
                  </button>
                  {onOpenCodeView && (
                    <button
                      type="button"
                      onClick={onOpenCodeView}
                      className="rounded-md border border-[#323745] bg-[#242731] px-3 py-1.5 text-xs font-medium text-gray-200 hover:bg-[#2e3240]"
                    >
                      Soi mã
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        )}

        {mode === 'preview' && !isExternalRuntime && targetLang !== 'python' && !hasRunOnce && (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <div className="max-w-xs space-y-3">
              <p className="text-sm font-medium text-gray-200">Sẵn sàng xem trước</p>
              <p className="text-xs leading-relaxed text-gray-400">
                Nhấn <strong className="text-gray-200">{isUniversalFile ? 'Chạy gốc' : 'Chạy'}</strong>{' '}
                (hoặc{' '}
                <kbd className="rounded border border-[#323745] bg-[#1a1c23] px-1 py-0.5 font-mono text-[11px] text-gray-300">
                  Ctrl+Enter
                </kbd>
                ) để chạy trong khung sandbox an toàn.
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

        {mode === 'code' && (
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
              onMount={(editor, monaco) => {
                codeEditorRef.current = editor;
                monacoRef.current = monaco;
                setCodeReady(true);
              }}
              options={{
                contextmenu: false,
                readOnly: true,
                domReadOnly: true,
                fontFamily:
                  "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                fontSize: 13,
                lineHeight: 22,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                wordWrap: 'on',
                automaticLayout: true,
                padding: { top: 12, bottom: 12 },
              }}
            />
          </div>
        )}
      </div>

      {mode === 'code' && !isUniversalFile && transpiled.warnings.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-2 border-t border-amber-500/30 bg-amber-950/30 px-3 py-1.5 text-[11px] text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
          <span className="leading-snug">{transpiled.warnings[0]}</span>
        </div>
      )}

      {mode === 'code' && (
        <div className="flex h-6 shrink-0 items-center justify-between border-t border-[#262a35] bg-[#1a1c23] px-3 text-[11px] text-gray-400">
          <span>
            {isUniversalFile ? 'Bảo toàn 1-1' : identifierMode === 'khong_dau' ? 'Tên không dấu' : 'Giữ Unicode'}
          </span>
          <span className="tabular-nums">
            {isUniversalFile
              ? `${companionReplacedCount} từ khóa ánh xạ`
              : `${transpiled.replacedKeywords} từ khóa · ${transpiled.normalizedIdentifiers} biến`}
          </span>
        </div>
      )}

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
