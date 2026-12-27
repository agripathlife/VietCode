import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileCode2, Search, X } from 'lucide-react';
import type { ProjectFile } from '../types';
import { timKiemTrongDuAn } from '../utils/timKiemDuAn';

interface GlobalSearchPanelProps {
  files: ProjectFile[];
  getDisplayContent: (file: ProjectFile) => string;
  focusTrigger: number;
  onJumpToResult: (fileId: string, line: number) => void;
}

/**
 * Ngăn Tìm kiếm toàn dự án (Ctrl+Shift+F) gắn trong Activity Rail bên trái (hoặc tab mobile).
 */
export const GlobalSearchPanel: React.FC<GlobalSearchPanelProps> = ({
  files,
  getDisplayContent,
  focusTrigger,
  onJumpToResult,
}) => {
  const [query, setQuery] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusTrigger <= 0) return;
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusTrigger]);

  const searchResult = useMemo(
    () =>
      timKiemTrongDuAn(files, query, {
        caseSensitive,
        getContent: getDisplayContent,
      }),
    [files, query, caseSensitive, getDisplayContent]
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#1a1c23]">
      <div className="border-b border-[#2a2e39] p-2.5">
        <div className="flex items-center gap-1.5 rounded-md border border-[#323745] bg-[#14151a] px-2 py-1.5 focus-within:border-blue-500">
          <Search className="h-3.5 w-3.5 shrink-0 text-gray-400" aria-hidden="true" />
          <label htmlFor="global-search-input" className="sr-only">
            Tìm kiếm nội dung trong toàn dự án
          </label>
          <input
            id="global-search-input"
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm trong toàn dự án..."
            className="min-w-0 flex-1 bg-transparent text-xs text-gray-100 placeholder-gray-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="rounded p-0.5 text-gray-500 hover:bg-[#262a35] hover:text-gray-200"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setCaseSensitive((v) => !v)}
            aria-pressed={caseSensitive}
            title="Phân biệt chữ hoa / chữ thường"
            className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold transition-colors ${
              caseSensitive
                ? 'bg-blue-600/30 text-blue-300 border border-blue-500/40'
                : 'text-gray-400 hover:bg-[#262a35] hover:text-gray-200'
            }`}
          >
            Aa
          </button>
        </div>

        {query.trim() && (
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-gray-400 tabular-nums">
            <span>
              {searchResult.totalMatches} kết quả trong {searchResult.groups.length} tệp
            </span>
            {searchResult.skippedLazyCount > 0 && (
              <span className="text-sky-300/90">
                Bỏ qua {searchResult.skippedLazyCount} tệp chưa tải
              </span>
            )}
            {searchResult.truncated && <span className="text-amber-300">Đã giới hạn 250</span>}
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {!query.trim() ? (
          <p className="px-2 py-4 text-xs leading-relaxed text-gray-500">
            Nhập từ khóa để tìm xuyên suốt mọi tệp trong dự án (hỗ trợ cả bản hiển thị tiếng Việt
            của tệp GitHub/đa ngôn ngữ).
          </p>
        ) : searchResult.groups.length === 0 ? (
          <p className="px-2 py-4 text-xs text-gray-400">
            Không tìm thấy kết quả khớp &ldquo;{query.trim()}&rdquo;.
          </p>
        ) : (
          <div className="space-y-2">
            {searchResult.groups.map((group) => (
              <div key={group.file.id} className="space-y-0.5">
                <div className="flex items-center justify-between gap-2 px-1.5 py-1 text-[11px] font-semibold text-gray-300">
                  <span className="flex min-w-0 items-center gap-1.5 truncate">
                    <FileCode2 className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                    <span className="truncate">{group.path}</span>
                  </span>
                  <span className="shrink-0 tabular-nums text-[10px] font-normal text-gray-500">
                    {group.matches.length}
                  </span>
                </div>

                {group.matches.map((match) => {
                  const before = match.preview.slice(0, match.previewStartOffset);
                  const hit = match.preview.slice(
                    match.previewStartOffset,
                    match.previewStartOffset + match.matchLength
                  );
                  const after = match.preview.slice(match.previewStartOffset + match.matchLength);
                  return (
                    <button
                      key={`${group.file.id}-${match.line}-${match.column}`}
                      type="button"
                      onClick={() => onJumpToResult(group.file.id, match.line)}
                      className="flex w-full items-start gap-2 rounded px-2 py-1 text-left font-mono text-[11px] text-gray-300 transition-colors hover:bg-[#262a35]"
                    >
                      <span className="w-7 shrink-0 text-right tabular-nums text-gray-500">
                        {match.line}
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        {before}
                        <mark className="rounded-sm bg-amber-500/30 px-0.5 text-amber-200">
                          {hit}
                        </mark>
                        {after}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
