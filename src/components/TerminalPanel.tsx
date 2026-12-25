import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Maximize2,
  Minimize2,
  Square,
  Terminal,
  TerminalSquare,
  Trash2,
} from 'lucide-react';
import type { LogEntry } from '../types';
import {
  demLogTheoMuc,
  dinhDangLogDeSaoChep,
  locLogTerminal,
  nhanMucLog,
  type LogFilter,
} from '../utils/terminalFilter';

const XtermPtyPane = lazy(() =>
  import('./XtermPtyPane').then((mod) => ({ default: mod.XtermPtyPane }))
);

interface TerminalPanelProps {
  logs: LogEntry[];
  isRunning?: boolean;
  isMaximized?: boolean;
  runtimeBanner?: React.ReactNode;
  supportsPty?: boolean;
  ptyCwd?: string | null;
  ptyFolderName?: string | null;
  onNotify?: (level: 'system' | 'warn' | 'error' | 'info', message: string) => void;
  onStop?: () => void;
  onClear: () => void;
  onJumpToLine: (line: number) => void;
  onCollapse?: () => void;
  onToggleMaximize?: () => void;
}

const BO_LOC: Array<{ id: LogFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'error', label: 'Lỗi' },
  { id: 'warn', label: 'Cảnh báo' },
  { id: 'log', label: 'Kết quả' },
  { id: 'system', label: 'Hệ thống' },
];

/**
 * Khung Terminal / Console hiển thị stdout, warn, error kèm bộ lọc chống tràn,
 * nút thu gọn / phóng to, sao chép và nhảy ngược về dòng trong Editor.
 * Khi chạy trong Tauri v2 desktop (`supportsPty = true`), bổ sung tab Terminal thật (PTY) dùng @xterm/xterm.
 */
export const TerminalPanel: React.FC<TerminalPanelProps> = ({
  logs,
  isRunning = false,
  isMaximized = false,
  runtimeBanner,
  supportsPty = false,
  ptyCwd = null,
  ptyFolderName = null,
  onNotify,
  onStop,
  onClear,
  onJumpToLine,
  onCollapse,
  onToggleMaximize,
}) => {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<LogFilter>('all');
  const [copied, setCopied] = useState(false);
  const [mode, setMode] = useState<'pty' | 'logs'>(() => (supportsPty ? 'pty' : 'logs'));

  useEffect(() => {
    if (!supportsPty && mode === 'pty') {
      setMode('logs');
    }
  }, [supportsPty, mode]);

  const counts = useMemo(() => demLogTheoMuc(logs), [logs]);
  const visibleLogs = useMemo(() => locLogTerminal(logs, filter), [logs, filter]);
  const showPty = supportsPty && mode === 'pty';

  useEffect(() => {
    if (showPty) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [visibleLogs.length, showPty]);

  const handleCopyAll = async () => {
    if (visibleLogs.length === 0) return;
    try {
      await navigator.clipboard.writeText(dinhDangLogDeSaoChep(visibleLogs));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Bỏ qua nếu môi trường chặn clipboard
    }
  };

  const mauDong = (level: LogEntry['level']) => {
    if (level === 'error') return 'text-rose-300 bg-rose-950/25';
    if (level === 'warn') return 'text-amber-300 bg-amber-950/20';
    if (level === 'system') return 'text-sky-300';
    if (level === 'info') return 'text-gray-300';
    return 'text-emerald-200';
  };

  return (
    <section
      aria-label="Terminal và Console kết quả"
      data-testid="terminal-panel"
      className="flex h-full min-h-0 min-w-0 flex-col bg-[#14151a]"
    >
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[#262a35] bg-[#1a1c23] px-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
          {supportsPty ? (
            <div
              role="tablist"
              aria-label="Chọn chế độ Terminal"
              className="flex shrink-0 items-center gap-0.5 rounded bg-[#14151a] p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'pty'}
                data-testid="terminal-mode-pty"
                onClick={() => setMode('pty')}
                className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  mode === 'pty'
                    ? 'bg-[#2a3142] text-emerald-200'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <TerminalSquare className="h-3 w-3" aria-hidden="true" />
                <span>Terminal thật</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'logs'}
                data-testid="terminal-mode-logs"
                onClick={() => setMode('logs')}
                className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  mode === 'logs'
                    ? 'bg-[#2a3142] text-gray-100'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <Terminal className="h-3 w-3" aria-hidden="true" />
                <span>Log</span>
                <span className="text-[10px] tabular-nums text-gray-500">{logs.length}</span>
              </button>
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-gray-300">
              <Terminal className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
              <span className="hidden sm:inline">Terminal</span>
              <span className="hidden text-[11px] font-normal tabular-nums text-gray-500 sm:inline">
                {visibleLogs.length}
              </span>
            </div>
          )}

          {!showPty && (
            <div
              role="tablist"
              aria-label="Lọc mức log Terminal"
              className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto sm:gap-1"
            >
              {BO_LOC.map((item) => {
                const active = filter === item.id;
                const count = counts[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(item.id)}
                    className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors sm:px-2 ${
                      active
                        ? 'bg-[#2a3142] text-gray-100'
                        : 'text-gray-400 hover:bg-[#242731] hover:text-gray-200'
                    }`}
                  >
                    <span>{item.label}</span>
                    {count > 0 && item.id !== 'all' && (
                      <span
                        className={`text-[10px] tabular-nums ${
                          item.id === 'error'
                            ? 'text-rose-400'
                            : item.id === 'warn'
                              ? 'text-amber-400'
                              : 'text-gray-500'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {!showPty && isRunning && onStop && (
            <button
              type="button"
              onClick={onStop}
              aria-label="Dừng tiến trình đang chạy"
              className="mr-0.5 flex items-center gap-1 whitespace-nowrap rounded border border-rose-500/35 bg-rose-600/20 px-2 py-1 text-[11px] font-medium text-rose-200 transition-colors hover:bg-rose-600/35"
            >
              <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
              <span className="hidden sm:inline">Dừng</span>
            </button>
          )}
          {!showPty && (
            <>
              <button
                type="button"
                onClick={handleCopyAll}
                disabled={visibleLogs.length === 0}
                aria-label="Sao chép log Terminal"
                title="Sao chép toàn bộ dòng log đang hiển thị"
                className="flex items-center justify-center rounded p-1.5 text-gray-400 transition-colors hover:bg-[#262a35] hover:text-gray-100 disabled:opacity-40"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={onClear}
                aria-label="Xóa log Terminal"
                title="Xóa toàn bộ log"
                className="flex items-center justify-center rounded p-1.5 text-gray-400 transition-colors hover:bg-[#262a35] hover:text-gray-100"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          )}
          {onToggleMaximize && (
            <button
              type="button"
              onClick={onToggleMaximize}
              aria-label={isMaximized ? 'Thu nhỏ Terminal về kích thước cũ' : 'Phóng to Terminal'}
              title={isMaximized ? 'Thu nhỏ Terminal' : 'Phóng to Terminal'}
              className="hidden items-center justify-center rounded p-1.5 text-gray-400 transition-colors hover:bg-[#262a35] hover:text-gray-100 lg:flex"
            >
              {isMaximized ? (
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              aria-label="Thu gọn Terminal"
              title="Thu gọn Terminal"
              className="hidden items-center justify-center rounded p-1.5 text-gray-400 transition-colors hover:bg-[#262a35] hover:text-gray-100 lg:flex"
            >
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {showPty ? (
        <Suspense
          fallback={
            <div className="flex min-h-0 flex-1 items-center justify-center text-xs text-gray-400">
              Đang tải Terminal thật...
            </div>
          }
        >
          <XtermPtyPane
            cwd={ptyCwd}
            folderName={ptyFolderName}
            onNotify={onNotify}
          />
        </Suspense>
      ) : (
        <>
          {runtimeBanner && (
            <div className="shrink-0 border-b border-[#262a35] bg-[#171920] px-3 py-2">
              {runtimeBanner}
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto pb-2 font-mono text-xs leading-5">
            {logs.length === 0 ? (
              <div className="px-3 py-3 text-gray-500">
                Chưa có kết quả. Bấm <span className="text-gray-300">Chạy</span> (Ctrl+Enter / F5) để xem
                kết quả in ra và lỗi thực thi tại đây.
              </div>
            ) : visibleLogs.length === 0 ? (
              <div className="px-3 py-3 text-gray-500">
                Không có dòng log nào khớp bộ lọc hiện tại.
              </div>
            ) : (
              <div className="divide-y divide-[#1e212b]">
                {visibleLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className={`flex items-start gap-2.5 px-3 py-1.5 ${mauDong(entry.level)}`}
                  >
                    <span className="w-[62px] shrink-0 pt-0.5 text-[10px] font-semibold tracking-wide opacity-80">
                      {nhanMucLog(entry.level)}
                    </span>
                    <pre className="min-w-0 flex-1 whitespace-pre-wrap break-words font-mono text-xs">
                      {entry.message}
                    </pre>
                    <div className="flex shrink-0 items-center gap-2 pt-0.5 text-[11px] tabular-nums text-gray-500">
                      {typeof entry.vnLine === 'number' && entry.vnLine > 0 && (
                        <button
                          type="button"
                          onClick={() => onJumpToLine(entry.vnLine!)}
                          title={`Nhảy tới dòng ${entry.vnLine} trong trình soạn thảo`}
                          className="whitespace-nowrap text-sky-400 hover:text-sky-300 hover:underline"
                        >
                          Dòng {entry.vnLine}
                        </button>
                      )}
                      <span className="hidden sm:inline">{entry.timestamp}</span>
                    </div>
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
};
