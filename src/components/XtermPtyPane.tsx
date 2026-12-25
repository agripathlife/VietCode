import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal as XTerm } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import { FolderOpen, RotateCcw, Trash2 } from 'lucide-react';
import { getPlatformAdapter, type PtySession } from '../platform';

interface XtermPtyPaneProps {
  /** Thư mục dự án đang mở (nếu có) dùng làm cwd mặc định cho shell PTY. */
  cwd?: string | null;
  folderName?: string | null;
  onNotify?: (level: 'system' | 'warn' | 'error' | 'info', message: string) => void;
}

/**
 * Khung Terminal cục bộ thật dùng @xterm/xterm + FitAddon, kết nối PTY qua PlatformAdapter (Tauri v2).
 * Chỉ được lazy-load khi chạy trong runtime desktop Tauri để không làm nặng bản web tĩnh.
 */
export const XtermPtyPane: React.FC<XtermPtyPaneProps> = ({
  cwd = null,
  folderName = null,
  onNotify,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const sessionRef = useRef<PtySession | null>(null);

  const [status, setStatus] = useState<'connecting' | 'connected' | 'exited' | 'error'>('connecting');
  const [activeCwd, setActiveCwd] = useState<string>(cwd ?? '');
  const [shellLabel, setShellLabel] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [restartToken, setRestartToken] = useState(0);

  const hasNewCwd = Boolean(cwd && activeCwd && cwd !== activeCwd);

  const handleClear = useCallback(() => {
    termRef.current?.clear();
  }, []);

  const handleRestart = useCallback(() => {
    setRestartToken((n) => n + 1);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const platform = getPlatformAdapter();
    if (!platform.supportsPty()) {
      setStatus('error');
      setErrorMsg('PTY chỉ hoạt động trên VietCode Desktop (Tauri v2).');
      return;
    }

    const term = new XTerm({
      cursorBlink: true,
      fontSize: 13,
      lineHeight: 1.35,
      fontFamily:
        '"JetBrains Mono", "Cascadia Code", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      allowProposedApi: false,
      theme: {
        background: '#14151a',
        foreground: '#e5e7eb',
        cursor: '#60a5fa',
        selectionBackground: '#334155',
        black: '#1e222a',
        red: '#f87171',
        green: '#4ade80',
        yellow: '#facc15',
        blue: '#60a5fa',
        magenta: '#c084fc',
        cyan: '#22d3ee',
        white: '#e5e7eb',
        brightBlack: '#6b7280',
        brightRed: '#fca5a5',
        brightGreen: '#86efac',
        brightYellow: '#fde047',
        brightBlue: '#93c5fd',
        brightMagenta: '#d8b4fe',
        brightCyan: '#67e8f9',
        brightWhite: '#f9fafb',
      },
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(container);
    termRef.current = term;
    fitAddonRef.current = fitAddon;

    // Hỗ trợ sao chép/dán chuẩn (Ctrl+Shift+C / Ctrl+Shift+V hoặc Cmd+C / Cmd+V)
    term.attachCustomKeyEventHandler((ev) => {
      if (ev.type !== 'keydown') return true;
      const key = ev.key.toLowerCase();
      const isCopy =
        ((ev.ctrlKey && ev.shiftKey) || (ev.metaKey && !ev.altKey)) && key === 'c';
      const isPaste =
        ((ev.ctrlKey && ev.shiftKey) || (ev.metaKey && !ev.altKey)) && key === 'v';

      if (isCopy && term.hasSelection()) {
        const selected = term.getSelection();
        void navigator.clipboard?.writeText(selected).catch(() => {});
        return false;
      }
      if (isPaste) {
        void navigator.clipboard
          ?.readText()
          .then((text) => {
            if (text && sessionRef.current) {
              void sessionRef.current.write(text);
            }
          })
          .catch(() => {});
        return false;
      }
      return true;
    });

    try {
      fitAddon.fit();
    } catch {
      // Bỏ qua nếu container tạm thời có kích thước 0
    }

    let disposed = false;
    let rafId = 0;

    setStatus('connecting');
    setErrorMsg('');

    const inputDispose = term.onData((data) => {
      if (sessionRef.current) {
        void sessionRef.current.write(data).catch(() => {});
      }
    });

    const spawn = async () => {
      try {
        const session = await platform.spawnPty(
          {
            cwd: cwd ?? undefined,
            cols: term.cols || 80,
            rows: term.rows || 24,
          },
          {
            onOutput: (chunk) => {
              if (!disposed) {
                term.write(chunk);
              }
            },
            onExit: (code) => {
              if (disposed) return;
              sessionRef.current = null;
              setStatus('exited');
              term.writeln(`\r\n\x1b[90m[Phiên shell đã kết thúc${code !== null ? ` (mã ${code})` : ''}. Bấm "Khởi động lại" để mở lại.]\x1b[0m`);
            },
          }
        );

        if (disposed) {
          await session.close();
          return;
        }

        sessionRef.current = session;
        setActiveCwd(session.cwd);
        setShellLabel(session.shell);
        setStatus('connected');
        term.focus();
      } catch (err) {
        if (disposed) return;
        const msg = err instanceof Error ? err.message : String(err);
        setStatus('error');
        setErrorMsg(msg);
        onNotify?.('error', `Không mở được Terminal thật (PTY): ${msg}`);
      }
    };

    void spawn();

    const resizeObserver = new ResizeObserver(() => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        if (disposed || !container.offsetWidth || !container.offsetHeight) return;
        try {
          fitAddon.fit();
          if (sessionRef.current) {
            void sessionRef.current.resize(term.cols, term.rows).catch(() => {});
          }
        } catch {
          // Bỏ qua nếu khung đang chuyển trạng thái ẩn/hiện
        }
      });
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      inputDispose.dispose();
      const active = sessionRef.current;
      sessionRef.current = null;
      if (active) {
        void active.close().catch(() => {});
      }
      term.dispose();
      termRef.current = null;
      fitAddonRef.current = null;
    };
  }, [cwd, restartToken, onNotify]);

  const statusText =
    status === 'connected'
      ? 'Đang kết nối'
      : status === 'connecting'
        ? 'Đang khởi chạy...'
        : status === 'exited'
          ? 'Đã thoát'
          : 'Lỗi kết nối';

  const statusClass =
    status === 'connected'
      ? 'text-emerald-300'
      : status === 'connecting'
        ? 'text-sky-300'
        : status === 'exited'
          ? 'text-amber-300'
          : 'text-rose-300';

  return (
    <div
      data-testid="xterm-pty-pane"
      className="flex h-full min-h-0 flex-1 flex-col bg-[#14151a]"
    >
      <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-[#232733] bg-[#171920] px-2.5 text-[11px]">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`shrink-0 font-medium ${statusClass}`}>{statusText}</span>
          {shellLabel && (
            <span className="hidden truncate font-mono text-gray-500 sm:inline">{shellLabel}</span>
          )}
          <span
            className="flex min-w-0 items-center gap-1 truncate font-mono text-gray-400"
            title={activeCwd || cwd || ''}
          >
            <FolderOpen className="h-3 w-3 shrink-0 text-gray-500" aria-hidden="true" />
            <span className="truncate">{activeCwd || folderName || 'Thư mục mặc định'}</span>
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {hasNewCwd && (
            <button
              type="button"
              onClick={handleRestart}
              className="rounded border border-sky-500/40 bg-sky-600/20 px-2 py-0.5 text-[11px] font-medium text-sky-200 hover:bg-sky-600/35"
            >
              Chuyển cwd
            </button>
          )}
          <button
            type="button"
            onClick={handleClear}
            aria-label="Xóa màn hình terminal thật"
            title="Xóa màn hình"
            className="rounded p-1 text-gray-400 hover:bg-[#262a35] hover:text-gray-100"
          >
            <Trash2 className="h-3 w-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleRestart}
            aria-label="Khởi động lại phiên shell"
            title="Khởi động lại shell"
            className="flex items-center gap-1 rounded px-1.5 py-0.5 text-gray-300 hover:bg-[#262a35] hover:text-white"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span className="hidden sm:inline">Khởi động lại</span>
          </button>
        </div>
      </div>

      {status === 'error' ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-4 text-center text-xs text-rose-300">
          <p>{errorMsg || 'Không thể khởi chạy Terminal cục bộ (PTY).'}</p>
          <button
            type="button"
            onClick={handleRestart}
            className="rounded border border-[#323848] bg-[#222631] px-3 py-1.5 text-gray-200 hover:bg-[#2c3140]"
          >
            Thử lại
          </button>
        </div>
      ) : (
        <div
          ref={containerRef}
          className="min-h-0 flex-1 overflow-hidden px-1.5 py-1"
        />
      )}
    </div>
  );
};
