import React from 'react';
import {
  Archive,
  Code2,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Square,
  TerminalSquare,
} from 'lucide-react';
import { layProfileNgonNgu } from '../transpiler/universal/universalEngine';
import type { CodeViewMode, IdentifierMode, TargetLang, UniversalLang } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  isUniversalFile: boolean;
  universalLang?: UniversalLang;
  codeViewMode: CodeViewMode;
  targetLang: TargetLang;
  identifierMode: IdentifierMode;
  sidebarOpen: boolean;
  terminalOpen: boolean;
  isRunningPython: boolean;
  isRunning: boolean;
  onTargetLangChange: (lang: TargetLang) => void;
  onIdentifierModeChange: (mode: IdentifierMode) => void;
  onCodeViewModeChange: (mode: CodeViewMode) => void;
  onToggleSidebar: () => void;
  onToggleTerminal: () => void;
  onRun: () => void;
  onStop: () => void;
  onExportZip: () => void;
}

/**
 * Thanh công cụ trên cùng hỗ trợ cả tệp .vn và tệp phổ quát (GitHub / Rust / C / C++ / TS).
 */
export const TopBar: React.FC<TopBarProps> = ({
  isUniversalFile,
  universalLang,
  codeViewMode,
  targetLang,
  identifierMode,
  sidebarOpen,
  terminalOpen,
  isRunningPython,
  isRunning,
  onTargetLangChange,
  onIdentifierModeChange,
  onCodeViewModeChange,
  onToggleSidebar,
  onToggleTerminal,
  onRun,
  onStop,
  onExportZip,
}) => {
  const universalProfile = universalLang ? layProfileNgonNgu(universalLang) : null;

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[#2a2e39] bg-[#1a1c23] px-2.5 sm:px-3">
      {/* Khu vực trái: nút thu gọn sidebar + tên ứng dụng */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? 'Thu gọn cột trái' : 'Mở cột trái'}
          title={sidebarOpen ? 'Thu gọn cột trái' : 'Mở cột trái'}
          className="hidden lg:flex h-8 w-8 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-[#262a35] hover:text-gray-100 focus-visible:outline-2 focus-visible:outline-blue-500 shrink-0"
        >
          {sidebarOpen ? (
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          ) : (
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600/20 text-blue-400 border border-blue-500/30">
            <Code2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="hidden sm:inline text-sm font-semibold tracking-tight text-gray-100 whitespace-nowrap shrink-0">
            VietCode PWA
          </span>
        </div>
      </div>

      {/* Khu vực giữa: ngôn ngữ đích/gốc + công tắc chế độ */}
      <div className="flex items-center gap-2 shrink-0">
        {isUniversalFile && universalProfile ? (
          <>
            <span className="hidden sm:inline text-xs font-medium text-gray-300 whitespace-nowrap">
              {universalProfile.label}
            </span>
            <div
              role="group"
              aria-label="Chế độ xem mã nguồn"
              className="flex items-center rounded-md border border-[#323745] bg-[#14151a] p-0.5"
            >
              <button
                type="button"
                onClick={() => onCodeViewModeChange('vi')}
                aria-pressed={codeViewMode === 'vi'}
                className={`rounded px-2 sm:px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  codeViewMode === 'vi'
                    ? 'bg-[#2a3142] text-blue-300'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                Tiếng Việt
              </button>
              <button
                type="button"
                onClick={() => onCodeViewModeChange('goc')}
                aria-pressed={codeViewMode === 'goc'}
                className={`rounded px-2 sm:px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  codeViewMode === 'goc'
                    ? 'bg-[#2a3142] text-emerald-300'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                Mã gốc
              </button>
            </div>
          </>
        ) : (
          <>
            <label className="sr-only" htmlFor="target-lang-select">
              Ngôn ngữ đích
            </label>
            <select
              id="target-lang-select"
              value={targetLang}
              onChange={(e) => onTargetLangChange(e.target.value as TargetLang)}
              className="h-8 rounded-md border border-[#323745] bg-[#14151a] px-2 text-xs font-medium text-gray-100 transition-colors hover:border-[#444b5e] focus-visible:outline-2 focus-visible:outline-blue-500"
            >
              <option value="html">HTML/JS</option>
              <option value="javascript">JavaScript</option>
              <option value="python">Python</option>
              <option value="rust">Rust</option>
              <option value="c">C</option>
              <option value="cpp">C++</option>
            </select>

            <div
              role="group"
              aria-label="Chế độ chuyển tên biến tiếng Việt"
              className="hidden md:flex items-center rounded-md border border-[#323745] bg-[#14151a] p-0.5"
            >
              <button
                type="button"
                onClick={() => onIdentifierModeChange('khong_dau')}
                aria-pressed={identifierMode === 'khong_dau'}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-500 ${
                  identifierMode === 'khong_dau'
                    ? 'bg-[#2a3142] text-blue-300'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                Không dấu
              </button>
              <button
                type="button"
                onClick={() => onIdentifierModeChange('giu_unicode')}
                aria-pressed={identifierMode === 'giu_unicode'}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-500 ${
                  identifierMode === 'giu_unicode'
                    ? 'bg-[#2a3142] text-blue-300'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                Giữ Unicode
              </button>
            </div>
          </>
        )}
      </div>

      {/* Khu vực phải: Chạy, Xuất ZIP, Terminal, Cài PWA */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onRun}
          disabled={isRunningPython}
          title={
            isUniversalFile
              ? 'Chạy mã gốc tương ứng (Ctrl+Enter hoặc F5)'
              : 'Chạy chương trình (Ctrl+Enter hoặc F5)'
          }
          className="flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 sm:px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60 disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-emerald-400 whitespace-nowrap shrink-0"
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
            className="flex h-8 items-center gap-1 rounded-md border border-rose-500/40 bg-rose-600/20 px-2 sm:px-2.5 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-600/35 focus-visible:outline-2 focus-visible:outline-rose-400 whitespace-nowrap shrink-0"
          >
            <Square className="h-3 w-3 fill-current" aria-hidden="true" />
            <span className="hidden sm:inline">Dừng</span>
          </button>
        )}

        <button
          type="button"
          onClick={onExportZip}
          title="Tải toàn bộ dự án dưới dạng file .zip (giữ nguyên mã gốc cho tệp GitHub/đa ngôn ngữ)"
          aria-label="Tải xuống ZIP"
          className="flex h-8 items-center gap-1.5 rounded-md border border-[#323745] bg-[#242731] px-2.5 text-xs font-medium text-gray-200 transition-colors hover:bg-[#2e3240] focus-visible:outline-2 focus-visible:outline-blue-500 whitespace-nowrap shrink-0"
        >
          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Xuất ZIP</span>
        </button>

        <button
          type="button"
          onClick={onToggleTerminal}
          aria-label={terminalOpen ? 'Ẩn Terminal' : 'Hiện Terminal'}
          title={terminalOpen ? 'Ẩn Terminal' : 'Hiện Terminal'}
          className={`hidden lg:flex h-8 w-8 items-center justify-center rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-blue-500 shrink-0 ${
            terminalOpen
              ? 'border-[#3b4254] bg-[#262a35] text-blue-300'
              : 'border-transparent text-gray-400 hover:bg-[#262a35] hover:text-gray-100'
          }`}
        >
          <TerminalSquare className="h-4 w-4" aria-hidden="true" />
        </button>

        <PWAInstallButton />
      </div>
    </header>
  );
};
