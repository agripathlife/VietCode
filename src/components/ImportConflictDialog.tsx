import React, { useEffect } from 'react';
import { Copy, FileWarning, RefreshCw, SkipForward, X } from 'lucide-react';
import type { ChienLuocGopTep } from '../storage/khoDuAn';

interface ImportConflictDialogProps {
  open: boolean;
  sourceLabel: string;
  totalIncoming: number;
  duplicatePaths: string[];
  onResolve: (strategy: ChienLuocGopTep) => void;
  onCancel: () => void;
}

/**
 * Hộp thoại xử lý trùng đường dẫn khi nạp lại repo GitHub hoặc tệp ZIP/tệp lẻ.
 */
export const ImportConflictDialog: React.FC<ImportConflictDialogProps> = ({
  open,
  sourceLabel,
  totalIncoming,
  duplicatePaths,
  onResolve,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const previewList = duplicatePaths.slice(0, 8);
  const remain = Math.max(0, duplicatePaths.length - previewList.length);
  const newCount = Math.max(0, totalIncoming - duplicatePaths.length);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-conflict-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-lg border border-[#2f3441] bg-[#1a1c23] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#2a2e39] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FileWarning className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <h2 id="import-conflict-title" className="text-sm font-semibold text-gray-100">
              Phát hiện {duplicatePaths.length} tệp trùng đường dẫn
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Đóng hộp thoại trùng tệp"
            className="rounded p-1 text-gray-400 hover:bg-[#262a35] hover:text-gray-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 p-5 text-xs text-gray-300">
          <p className="leading-relaxed text-gray-400">
            Khi nhập <strong className="text-gray-200">{sourceLabel}</strong> ({totalIncoming} tệp),
            có <strong className="text-amber-300">{duplicatePaths.length}</strong> tệp đã tồn tại
            trong dự án{newCount > 0 ? ` và ${newCount} tệp mới` : ''}. Bạn muốn xử lý thế nào?
          </p>

          <ul className="max-h-36 space-y-1 overflow-y-auto rounded-md border border-[#2a2e39] bg-[#14151a] p-2.5 font-mono text-[11px] text-gray-300">
            {previewList.map((p) => (
              <li key={p} className="truncate">
                {p}
              </li>
            ))}
            {remain > 0 && <li className="text-gray-500">... và {remain} tệp trùng khác</li>}
          </ul>

          <div className="grid gap-2 pt-1">
            <button
              type="button"
              onClick={() => onResolve('overwrite')}
              className="flex items-center gap-2 rounded-md bg-blue-600 px-3.5 py-2 text-left text-xs font-medium text-white transition-colors hover:bg-blue-500"
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Ghi đè tệp trùng bằng bản mới</span>
            </button>
            <button
              type="button"
              onClick={() => onResolve('skip')}
              className="flex items-center gap-2 rounded-md border border-[#323745] bg-[#222530] px-3.5 py-2 text-left text-xs font-medium text-gray-100 transition-colors hover:bg-[#2a2f3d]"
            >
              <SkipForward className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>
                Bỏ qua tệp trùng{newCount > 0 ? ` (chỉ thêm ${newCount} tệp mới)` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onResolve('copy')}
              className="flex items-center gap-2 rounded-md border border-[#323745] bg-[#222530] px-3.5 py-2 text-left text-xs font-medium text-gray-100 transition-colors hover:bg-[#2a2f3d]"
            >
              <Copy className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
              <span>Giữ cả hai (tạo bản sao có hậu tố)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
