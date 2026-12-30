import React from 'react';
import { Play, Square } from 'lucide-react';
import { layProfileNgonNgu } from '../transpiler/universal/universalEngine';
import type { TargetLang, UniversalLang } from '../types';
import { OverflowMenu, type ThongTinBoNho } from './OverflowMenu';

interface TopBarProps {
  isUniversalFile: boolean;
  universalLang?: UniversalLang;
  targetLang: TargetLang;
  isRunningPython: boolean;
  isRunning: boolean;
  storageInfo: ThongTinBoNho;
  fileCount: number;
  onTargetLangChange: (lang: TargetLang) => void;
  onRun: () => void;
  onStop: () => void;
  onExportZip: () => void;
  onOpenQuickOpen: () => void;
  onOpenGlobalSearch: () => void;
  onOpenGitHub: () => void;
  onRequestClearProject: () => void;
  onOpenShortcuts: () => void;
}

/**
 * Tầng 1 Header gọn nhẹ (44px): Logo + Dropdown ngôn ngữ đích + cụm Chạy/Dừng + menu ⋯.
 */
export const TopBar: React.FC<TopBarProps> = ({
  isUniversalFile,
  universalLang,
  targetLang,
  isRunningPython,
  isRunning,
  storageInfo,
  fileCount,
  onTargetLangChange,
  onRun,
  onStop,
  onExportZip,
  onOpenQuickOpen,
  onOpenGlobalSearch,
  onOpenGitHub,
  onRequestClearProject,
  onOpenShortcuts,
}) => {
  const universalProfile = universalLang ? layProfileNgonNgu(universalLang) : null;

  return (
    <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[#2a2e39] bg-[#1a1c23] px-2.5 sm:px-3">
      {/* Trái: Logo + Dropdown ngôn ngữ đích */}
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <div className="flex shrink-0 items-center gap-2">
          <img
            src="./pwa-192x192.png"
            alt="VNCODE"
            className="h-7 w-7 rounded-full object-cover ring-1 ring-white/15"
          />
          <span className="hidden sm:inline whitespace-nowrap shrink-0 text-sm font-semibold tracking-tight text-gray-100">
            VNCODE
          </span>
        </div>

        <span aria-hidden="true" className="hidden h-4 w-px bg-[#2f3442] sm:block" />

        {isUniversalFile && universalProfile ? (
          <span
            className="truncate rounded border border-[#323745] bg-[#14151a] px-2 py-1 text-xs font-medium text-gray-200"
            title={`Tệp phổ quát ${universalProfile.label} (bảo toàn 1-1 mã gốc)`}
          >
            {universalProfile.label}
          </span>
        ) : (
          <div className="shrink-0">
            <label className="sr-only" htmlFor="target-lang-select">
              Ngôn ngữ đích
            </label>
            <select
              id="target-lang-select"
              value={targetLang}
              onChange={(e) => onTargetLangChange(e.target.value as TargetLang)}
              className="h-8 rounded-md border border-[#323745] bg-[#14151a] px-2.5 text-xs font-medium text-gray-100 transition-colors hover:border-[#444b5e] focus-visible:outline-2 focus-visible:outline-blue-500"
            >
              <option value="html">HTML/JS</option>
              <option value="python">Python</option>
              <option value="javascript">JavaScript</option>
              <option value="typescript">TypeScript</option>
              <option value="rust">Rust</option>
              <option value="c">C</option>
              <option value="cpp">C++</option>
            </select>
          </div>
        )}
      </div>

      {/* Phải: Chạy / Dừng + Menu ⋯ */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onRun}
          disabled={isRunningPython}
          title={
            isUniversalFile
              ? 'Chạy mã gốc tương ứng (Ctrl+Enter hoặc F5)'
              : 'Chạy chương trình (Ctrl+Enter hoặc F5)'
          }
          className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-emerald-400"
        >
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          <span>{isRunningPython ? 'Đang chạy...' : isUniversalFile ? 'Chạy gốc' : 'Chạy'}</span>
        </button>

        {isRunning && (
          <button
            type="button"
            onClick={onStop}
            aria-label="Dừng chạy"
            title="Dừng chạy và ngắt iframe sandbox hiện tại"
            className="flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-rose-500/40 bg-rose-600/20 px-2.5 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-600/35 focus-visible:outline-2 focus-visible:outline-rose-400"
          >
            <Square className="h-3 w-3 fill-current" aria-hidden="true" />
            <span className="hidden sm:inline">Dừng</span>
          </button>
        )}

        <OverflowMenu
          storageInfo={storageInfo}
          fileCount={fileCount}
          onExportZip={onExportZip}
          onOpenQuickOpen={onOpenQuickOpen}
          onOpenGlobalSearch={onOpenGlobalSearch}
          onOpenGitHub={onOpenGitHub}
          onRequestClearProject={onRequestClearProject}
          onOpenShortcuts={onOpenShortcuts}
        />
      </div>
    </header>
  );
};
