import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Download,
  FileSearch,
  GitBranch,
  HardDrive,
  Keyboard,
  MoreHorizontal,
  Search,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { dinhDangDungLuong } from '../utils/boCuc';

export interface ThongTinBoNho {
  usage?: number;
  quota?: number;
  percentUsed?: number;
}

interface OverflowMenuProps {
  storageInfo: ThongTinBoNho;
  fileCount: number;
  onExportZip: () => void;
  onOpenQuickOpen: () => void;
  onOpenGlobalSearch: () => void;
  onOpenGitHub: () => void;
  onRequestClearProject: () => void;
  onOpenShortcuts: () => void;
}

/**
 * Menu ⋯ gom các tác vụ ít dùng hơn để giữ Tầng 1 của Header thật gọn gàng.
 */
export const OverflowMenu: React.FC<OverflowMenuProps> = ({
  storageInfo,
  fileCount,
  onExportZip,
  onOpenQuickOpen,
  onOpenGlobalSearch,
  onOpenGitHub,
  onRequestClearProject,
  onOpenShortcuts,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [open, setOpen] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide]);

  const runAction = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Tác vụ khác"
        title="Menu tác vụ khác (Xuất ZIP, tìm kiếm, trợ giúp)"
        className={`flex h-8 w-8 items-center justify-center rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-blue-500 ${
          open
            ? 'border-[#40475a] bg-[#262a35] text-gray-100'
            : 'border-[#323745] bg-[#20232d] text-gray-300 hover:bg-[#2a2e3b] hover:text-gray-100'
        }`}
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Danh sách tác vụ bổ sung"
          className="absolute right-0 top-10 z-50 w-64 rounded-lg border border-[#323745] bg-[#1a1c23] p-1.5 shadow-2xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => runAction(onOpenQuickOpen)}
            className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs text-gray-200 transition-colors hover:bg-[#262a35]"
          >
            <span className="flex items-center gap-2">
              <FileSearch className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span>Mở nhanh tệp</span>
            </span>
            <kbd className="rounded border border-[#323745] bg-[#14151a] px-1.5 py-0.5 font-mono text-[10px] text-gray-400">
              Ctrl+P
            </kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => runAction(onOpenGlobalSearch)}
            className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs text-gray-200 transition-colors hover:bg-[#262a35]"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-blue-300" aria-hidden="true" />
              <span>Tìm toàn dự án</span>
            </span>
            <kbd className="rounded border border-[#323745] bg-[#14151a] px-1.5 py-0.5 font-mono text-[10px] text-gray-400">
              Ctrl+Shift+F
            </kbd>
          </button>

          <div className="my-1 border-t border-[#2a2e39]" />

          <button
            type="button"
            role="menuitem"
            onClick={() => runAction(onExportZip)}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-gray-200 transition-colors hover:bg-[#262a35]"
          >
            <Archive className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
            <span>Xuất toàn bộ dự án (.zip)</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => runAction(onOpenGitHub)}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-gray-200 transition-colors hover:bg-[#262a35]"
          >
            <GitBranch className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
            <span>Mở GitHub / Mẫu đa ngôn ngữ</span>
          </button>

          <button
            type="button"
            role="menuitem"
            disabled={fileCount === 0}
            data-testid="menu-clear-project-btn"
            onClick={() => runAction(onRequestClearProject)}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-rose-300 transition-colors hover:bg-rose-950/50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Dọn sạch dự án (Tải mới)</span>
          </button>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              role="menuitem"
              onClick={() => runAction(install)}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-gray-200 transition-colors hover:bg-[#262a35]"
            >
              <Download className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
              <span>Cài đặt VietCode PWA về máy</span>
            </button>
          )}

          {!isInstalled && !isInstallable && isIOS && (
            <button
              type="button"
              role="menuitem"
              onClick={() => runAction(() => setShowIOSGuide(true))}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-gray-200 transition-colors hover:bg-[#262a35]"
            >
              <Smartphone className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
              <span>Hướng dẫn cài trên iPhone / iPad</span>
            </button>
          )}

          <button
            type="button"
            role="menuitem"
            onClick={() => runAction(onOpenShortcuts)}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-gray-200 transition-colors hover:bg-[#262a35]"
          >
            <Keyboard className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
            <span>Phím tắt & Trợ giúp</span>
          </button>

          <div className="my-1 border-t border-[#2a2e39]" />

          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] text-gray-400">
            <span className="flex items-center gap-1.5">
              <HardDrive className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Bộ nhớ cục bộ</span>
            </span>
            <span className="tabular-nums text-gray-300">
              {typeof storageInfo.usage === 'number'
                ? dinhDangDungLuong(storageInfo.usage)
                : 'IndexedDB v2'}
              {typeof storageInfo.percentUsed === 'number' ? ` (${storageInfo.percentUsed}%)` : ''}
            </span>
          </div>
        </div>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-[#2f3441] bg-[#1b1d24] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 id="ios-install-title" className="text-base font-semibold text-gray-100">
                Cài VietCode trên iPhone / iPad
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Đóng hướng dẫn"
                className="rounded p-1 text-gray-400 hover:bg-[#262a35] hover:text-gray-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <ol className="mt-3 space-y-2 text-sm leading-relaxed text-gray-300">
              <li>1. Nhấn nút <strong>Chia sẻ</strong> trên thanh công cụ Safari.</li>
              <li>2. Cuộn xuống chọn <strong>Thêm vào Màn hình chính</strong>.</li>
              <li>3. Xác nhận <strong>Thêm</strong> để mở VietCode như app gốc và dùng offline.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full rounded-md bg-blue-600 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
