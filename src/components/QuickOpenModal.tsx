import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileCode2, FileText, Search, X } from 'lucide-react';
import type { ProjectFile } from '../types';
import { locTepMoNhanh } from '../utils/timKiemDuAn';

interface QuickOpenModalProps {
  open: boolean;
  files: ProjectFile[];
  activeFileId: string;
  onSelectFile: (id: string) => void;
  onClose: () => void;
}

/**
 * Hộp thoại Mở nhanh tệp (Ctrl+P / Cmd+P).
 * Hỗ trợ tìm không dấu, phím mũi tên ↑/↓, Enter mở tệp và Esc đóng.
 */
export const QuickOpenModal: React.FC<QuickOpenModalProps> = ({
  open,
  files,
  activeFileId,
  onSelectFile,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => locTepMoNhanh(files, query), [files, query]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedIndex(0);
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        results.length > 0 ? (prev - 1 + results.length) % results.length : 0
      );
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const target = results[selectedIndex];
      if (target) {
        onSelectFile(target.file.id);
        onClose();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-3 pt-16 sm:pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Mở nhanh tệp trong dự án"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-lg border border-[#323745] bg-[#1a1c23] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-2 border-b border-[#2a2e39] px-3 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
          <label htmlFor="quick-open-input" className="sr-only">
            Gõ tên tệp hoặc thư mục cần mở
          </label>
          <input
            id="quick-open-input"
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Gõ tên tệp cần mở (hỗ trợ tìm không dấu)..."
            className="min-w-0 flex-1 bg-transparent text-sm text-gray-100 placeholder-gray-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại mở nhanh"
            className="rounded p-1 text-gray-400 hover:bg-[#262a35] hover:text-gray-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto py-1" role="listbox" aria-label="Danh sách tệp khớp">
          {results.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-gray-400">
              Không tìm thấy tệp nào khớp &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((item, idx) => {
              const selected = idx === selectedIndex;
              const isCurrent = item.file.id === activeFileId;
              const isWeb = item.file.targetLang === 'html' || item.file.universalLang === 'html';
              return (
                <button
                  key={item.file.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    onSelectFile(item.file.id);
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors ${
                    selected ? 'bg-[#2a3142] text-gray-100' : 'text-gray-300 hover:bg-[#222631]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {isWeb ? (
                      <FileText className="h-3.5 w-3.5 shrink-0 text-orange-400" aria-hidden="true" />
                    ) : (
                      <FileCode2 className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                    )}
                    <span className="truncate font-medium">{item.file.name}</span>
                    {item.file.folder && (
                      <span className="truncate text-[11px] text-gray-500">{item.file.folder}/</span>
                    )}
                  </div>
                  {isCurrent && (
                    <span className="shrink-0 text-[10px] font-medium text-blue-300">Đang mở</span>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#262a35] bg-[#16181f] px-3 py-1.5 text-[11px] text-gray-500">
          <span className="tabular-nums">{results.length} tệp</span>
          <div className="flex items-center gap-2">
            <span>↑↓ chọn</span>
            <span>Enter mở</span>
            <span>Esc đóng</span>
          </div>
        </div>
      </div>
    </div>
  );
};
