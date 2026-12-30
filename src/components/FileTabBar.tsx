import React, { useEffect, useRef } from 'react';
import { Check, FileCode2, FileText, Languages, RotateCcw, Save, X } from 'lucide-react';
import { coTheChuyenHtmlCss } from '../transpiler/htmlCssTranspiler';
import type { CodeViewMode, IdentifierMode, ProjectFile, TargetLang, UniversalLang } from '../types';

interface FileTabBarProps {
  files: ProjectFile[];
  openFileIds: string[];
  activeFile: ProjectFile | null;
  isUniversalFile: boolean;
  codeViewMode: CodeViewMode;
  identifierMode: IdentifierMode;
  isLocalLinked?: boolean;
  dirtyFileIds?: ReadonlySet<string>;
  isSavingLocal?: boolean;
  onSaveActiveToDisk?: () => void;
  onSelectFile: (id: string) => void;
  onCloseTab: (id: string) => void;
  onIdentifierModeChange: (mode: IdentifierMode) => void;
  onCodeViewModeChange: (mode: CodeViewMode) => void;
  onConvertWebVi: () => void;
  onConvertWebOrig: () => void;
}

function bieuTuongTab(lang: TargetLang, universalLang?: UniversalLang) {
  if (lang === 'rust' || universalLang === 'rust') {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-orange-300" aria-hidden="true" />;
  }
  if (lang === 'c' || lang === 'cpp' || universalLang === 'c' || universalLang === 'cpp') {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-indigo-300" aria-hidden="true" />;
  }
  if (lang === 'typescript' || universalLang === 'typescript') {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-blue-400" aria-hidden="true" />;
  }
  if (lang === 'python' || universalLang === 'python') {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />;
  }
  if (universalLang === 'css') {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-sky-300" aria-hidden="true" />;
  }
  if (lang === 'html' || universalLang === 'html') {
    return <FileText className="h-3.5 w-3.5 shrink-0 text-orange-400" aria-hidden="true" />;
  }
  return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />;
}

/**
 * Tầng 2 Header (36px): Dải tab các tệp đang mở + cụm chuyển chế độ tiếng Việt đặt sát bên cạnh.
 */
export const FileTabBar: React.FC<FileTabBarProps> = ({
  files,
  openFileIds,
  activeFile,
  isUniversalFile,
  codeViewMode,
  identifierMode,
  isLocalLinked = false,
  dirtyFileIds,
  isSavingLocal = false,
  onSaveActiveToDisk,
  onSelectFile,
  onCloseTab,
  onIdentifierModeChange,
  onCodeViewModeChange,
  onConvertWebVi,
  onConvertWebOrig,
}) => {
  const tabRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!activeFile?.id) return;
    const el = tabRefs.current[activeFile.id];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }, [activeFile?.id]);

  const openFiles = openFileIds
    .map((id) => files.find((f) => f.id === id))
    .filter((f): f is ProjectFile => Boolean(f));

  const showWebConvertButtons = Boolean(
    activeFile && coTheChuyenHtmlCss(activeFile.name, activeFile.content)
  );

  return (
    <div
      data-testid="file-tab-bar"
      className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[#2a2e39] bg-[#171920]"
    >
      {/* Trái: Danh sách tab tệp đang mở */}
      <div
        role="tablist"
        aria-label="Các tệp đang mở"
        className="flex h-full min-w-0 flex-1 items-center overflow-x-auto"
      >
        {openFiles.length === 0 ? (
          <span className="px-3 text-xs text-gray-500">Chưa mở tệp nào</span>
        ) : (
          openFiles.map((file) => {
            const isActive = activeFile?.id === file.id;
            return (
              <div
                key={file.id}
                ref={(node) => {
                  tabRefs.current[file.id] = node;
                }}
                className={`group flex h-full shrink-0 items-center border-r border-[#262a35] transition-colors ${
                  isActive
                    ? 'border-b-2 border-b-blue-500 bg-[#14151a] text-gray-100'
                    : 'bg-[#171920] text-gray-400 hover:bg-[#20232d] hover:text-gray-200'
                }`}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelectFile(file.id)}
                  className="flex h-full items-center gap-1.5 whitespace-nowrap pl-3 pr-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-blue-500"
                >
                  {bieuTuongTab(file.targetLang, file.universalLang)}
                  <span>{file.name}</span>
                  {dirtyFileIds?.has(file.id) && (
                    <span
                      className="h-2 w-2 shrink-0 rounded-full bg-amber-400"
                      title="Chưa lưu ra thư mục cục bộ"
                      aria-label="Chưa lưu"
                    />
                  )}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(file.id);
                  }}
                  aria-label={`Đóng ${file.name}`}
                  className="mr-1.5 rounded p-0.5 text-gray-500 hover:bg-[#2e3342] hover:text-gray-200"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Phải: Cụm chuyển đổi ngôn ngữ & chế độ tiếng Việt gom sát nhau */}
      {activeFile && (
        <div className="flex shrink-0 items-center gap-1.5 border-l border-[#262a35] px-2">
          {isUniversalFile ? (
            <div
              role="group"
              aria-label="Chế độ xem mã nguồn"
              className="flex items-center rounded border border-[#323745] bg-[#14151a] p-0.5"
            >
              <button
                type="button"
                onClick={() => onCodeViewModeChange('vi')}
                aria-pressed={codeViewMode === 'vi'}
                className={`whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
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
                className={`whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  codeViewMode === 'goc'
                    ? 'bg-[#2a3142] text-emerald-300'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                Mã gốc
              </button>
            </div>
          ) : (
            <div
              role="group"
              aria-label="Chế độ chuyển tên biến tiếng Việt"
              className="hidden sm:flex items-center rounded border border-[#323745] bg-[#14151a] p-0.5"
            >
              <button
                type="button"
                onClick={() => onIdentifierModeChange('khong_dau')}
                aria-pressed={identifierMode === 'khong_dau'}
                className={`whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-500 ${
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
                className={`whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-500 ${
                  identifierMode === 'giu_unicode'
                    ? 'bg-[#2a3142] text-blue-300'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                Giữ Unicode
              </button>
            </div>
          )}

          {showWebConvertButtons && (
            <div className="flex shrink-0 items-center gap-1">
              {(!isUniversalFile || codeViewMode === 'goc') && (
                <button
                  type="button"
                  onClick={onConvertWebVi}
                  aria-label="Đổi HTML/CSS sang tiếng Việt"
                  title="Đổi các thẻ và thuộc tính HTML/CSS sang tiếng Việt có dấu"
                  className="inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded border border-blue-500/30 bg-blue-600/20 px-2 text-[11px] font-medium text-blue-300 transition-colors hover:bg-blue-600/30"
                >
                  <Languages className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">Đổi sang TV</span>
                  <span className="md:hidden">TV</span>
                </button>
              )}
              {(!isUniversalFile || codeViewMode === 'vi') && (
                <button
                  type="button"
                  onClick={onConvertWebOrig}
                  aria-label="Chuyển HTML/CSS về mã chuẩn"
                  title="Chuyển HTML/CSS tiếng Việt về mã chuẩn trình duyệt"
                  className="inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded border border-[#323745] bg-[#242731] px-2 text-[11px] font-medium text-gray-300 transition-colors hover:bg-[#2e3240] hover:text-gray-100"
                >
                  <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">Về chuẩn</span>
                </button>
              )}
            </div>
          )}

          {isLocalLinked && onSaveActiveToDisk && (() => {
            const isActiveDirty = Boolean(activeFile && dirtyFileIds?.has(activeFile.id));
            return (
              <button
                type="button"
                data-testid="save-local-file-btn"
                disabled={isSavingLocal}
                onClick={onSaveActiveToDisk}
                title="Ghi trực tiếp tệp đang mở về thư mục cục bộ (Ctrl+S)"
                className={`inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded border px-2 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                  isActiveDirty
                    ? 'border-amber-500/50 bg-amber-600/25 text-amber-200 hover:bg-amber-600/35'
                    : 'border-emerald-500/30 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-900/40'
                }`}
              >
                {isActiveDirty ? (
                  <Save className="h-3 w-3 shrink-0" aria-hidden="true" />
                ) : (
                  <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {isSavingLocal ? 'Đang lưu...' : isActiveDirty ? 'Lưu ra thư mục' : 'Đã lưu'}
                </span>
              </button>
            );
          })()}
        </div>
      )}
    </div>
  );
};
