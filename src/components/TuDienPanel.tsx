import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { WEB_VI_DICT } from '../transpiler/htmlCssTranspiler';
import { DANH_SACH_PROFILE } from '../transpiler/universal/universalEngine';
import type { TargetLang, UniversalLang } from '../types';

interface TuDienPanelProps {
  targetLang: TargetLang;
  universalLang?: UniversalLang;
  onInsertKeyword: (keyword: string) => void;
}

interface DictRow {
  vi: string;
  orig: string;
  group: string;
  note: string;
}

const HTML_ROWS: DictRow[] = [
  ...WEB_VI_DICT.htmlTags.map((e) => ({ ...e, group: 'Thẻ HTML' })),
  ...WEB_VI_DICT.htmlAttrs.map((e) => ({ ...e, group: 'Thuộc tính' })),
];

const CSS_ROWS: DictRow[] = [
  ...WEB_VI_DICT.cssProps.map((e) => ({ ...e, group: 'Thuộc tính CSS' })),
  ...WEB_VI_DICT.cssValues.map((e) => ({ ...e, group: 'Giá trị CSS' })),
  ...WEB_VI_DICT.cssPseudos.map((e) => ({
    vi: `:${e.vi}`,
    orig: `:${e.orig}`,
    group: 'Trạng thái',
    note: e.note,
  })),
];

/**
 * Tab Từ điển tra cứu nhanh ánh xạ từ khóa song ánh 1-1 giữa Tiếng Việt có dấu
 * và 5 họ ngôn ngữ (JS/TS, Python, Rust, C, C++) cùng thẻ HTML & thuộc tính CSS.
 */
export const TuDienPanel: React.FC<TuDienPanelProps> = ({
  targetLang,
  universalLang,
  onInsertKeyword,
}) => {
  const resolveTabId = (tLang: TargetLang, uLang?: UniversalLang): string => {
    const candidate = uLang ?? tLang;
    if (
      candidate === 'typescript' ||
      candidate === 'rust' ||
      candidate === 'c' ||
      candidate === 'cpp' ||
      candidate === 'sql' ||
      candidate === 'go' ||
      candidate === 'shell' ||
      candidate === 'kotlin' ||
      candidate === 'python' ||
      candidate === 'html' ||
      candidate === 'css'
    ) {
      return candidate;
    }
    return 'javascript';
  };

  const [selectedId, setSelectedId] = useState<string>(() => resolveTabId(targetLang, universalLang));
  const [query, setQuery] = useState('');

  useEffect(() => {
    setSelectedId(resolveTabId(targetLang, universalLang));
  }, [targetLang, universalLang]);

  const activeMeta = useMemo(() => {
    if (selectedId === 'html') {
      return { id: 'html', label: 'HTML tiếng Việt', shortLabel: 'HTML', rows: HTML_ROWS };
    }
    if (selectedId === 'css') {
      return { id: 'css', label: 'CSS tiếng Việt', shortLabel: 'CSS', rows: CSS_ROWS };
    }
    const profile = DANH_SACH_PROFILE.find((p) => p.id === selectedId) ?? DANH_SACH_PROFILE[0];
    return {
      id: profile.id,
      label: profile.label,
      shortLabel: profile.shortLabel,
      rows: profile.keywords as DictRow[],
    };
  }, [selectedId]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return activeMeta.rows;
    return activeMeta.rows.filter(
      (item) =>
        item.vi.toLowerCase().includes(q) ||
        item.orig.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.note.toLowerCase().includes(q)
    );
  }, [activeMeta, query]);

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-1.5 border-b border-[#262a35] p-2.5">
        <div
          role="group"
          aria-label="Chọn ngôn ngữ tra từ điển"
          className="grid grid-cols-5 gap-0.5 rounded-md border border-[#323745] bg-[#14151a] p-0.5"
        >
          {DANH_SACH_PROFILE.map((p) => {
            const active = p.id === activeMeta.id;
            const shortTab =
              p.id === 'javascript'
                ? 'JS'
                : p.id === 'typescript'
                  ? 'TS'
                  : p.id === 'python'
                    ? 'Py'
                    : p.shortLabel;
            return (
              <button
                key={p.id}
                type="button"
                title={p.label}
                aria-label={p.label}
                onClick={() => setSelectedId(p.id)}
                aria-pressed={active}
                className={`rounded py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active ? 'bg-[#2a3142] text-blue-300' : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                {shortTab}
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="Chọn từ điển giao diện web"
          className="grid grid-cols-2 gap-0.5 rounded-md border border-[#323745] bg-[#14151a] p-0.5"
        >
          {[
            { id: 'html', label: 'HTML (Thẻ)', fullLabel: 'HTML tiếng Việt' },
            { id: 'css', label: 'CSS (Kiểu)', fullLabel: 'CSS tiếng Việt' },
          ].map((tab) => {
            const active = tab.id === activeMeta.id;
            return (
              <button
                key={tab.id}
                type="button"
                title={tab.fullLabel}
                aria-label={tab.fullLabel}
                onClick={() => setSelectedId(tab.id)}
                aria-pressed={active}
                className={`rounded py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active ? 'bg-[#2a3142] text-blue-300' : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative pt-0.5">
          <Search
            className="pointer-events-none absolute left-2.5 top-[calc(50%+1px)] h-3.5 w-3.5 -translate-y-1/2 text-gray-500"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Tìm từ khóa tiếng Việt"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Tìm trong ${activeMeta.label}...`}
            className="w-full rounded-md border border-[#323745] bg-[#14151a] py-1.5 pl-8 pr-2.5 text-xs text-gray-100 placeholder:text-gray-500 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {items.length === 0 ? (
          <div className="p-4 text-center text-xs text-gray-400">
            Không tìm thấy từ khóa khớp với &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-[#1a1c23] text-[11px] font-medium text-gray-400">
              <tr className="border-b border-[#262a35]">
                <th className="px-3 py-2">Tiếng Việt</th>
                <th className="px-2 py-2">{activeMeta.shortLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222530]">
              {items.map((item) => (
                <tr
                  key={`${activeMeta.id}-${item.group}-${item.orig}`}
                  className="transition-colors hover:bg-[#202430]"
                >
                  <td className="px-3 py-2 align-top">
                    <button
                      type="button"
                      onClick={() => onInsertKeyword(item.vi)}
                      title={`Chèn "${item.vi}" vào trình soạn thảo`}
                      className="font-mono font-medium leading-snug text-blue-300 hover:text-blue-200 hover:underline text-left"
                    >
                      {item.vi}
                    </button>
                    <div className="mt-0.5 text-[11px] text-gray-500">{item.note}</div>
                  </td>
                  <td className="px-2 py-2 align-top font-mono text-emerald-300">
                    {item.orig}
                    <div className="mt-0.5 font-sans text-[11px] text-gray-500">{item.group}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="border-t border-[#262a35] px-3 py-2 text-[11px] text-gray-500">
        Song ánh 1-1 · <span className="tabular-nums">{items.length}</span> mục
      </div>
    </div>
  );
};
