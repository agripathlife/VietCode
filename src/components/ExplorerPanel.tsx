import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  FileCode2,
  FilePlus2,
  FileText,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  GitBranch,
  Globe,
  HardDrive,
  Pencil,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Unplug,
  Upload,
} from 'lucide-react';
import type { IdentifierMode, ProjectFile, TargetLang, UniversalLang } from '../types';

interface ExplorerPanelProps {
  files: ProjectFile[];
  activeFileId: string;
  identifierMode: IdentifierMode;
  localFolderName?: string | null;
  dirtyFileIds?: ReadonlySet<string>;
  isSyncingLocal?: boolean;
  isSavingLocal?: boolean;
  onOpenLocalFolder: () => void;
  onSaveAllLocal?: () => void;
  onSyncLocalFolder?: () => void;
  onDisconnectLocalFolder?: () => void;
  onSelectFile: (id: string) => void;
  onCreateFile: (name: string, folder: string) => void;
  onRenameFile: (id: string, newName: string) => void;
  onRequestDeleteFile: (file: ProjectFile) => void;
  onImportFiles: (files: File[]) => void;
  onOpenGitHub: () => void;
  onOpenUrlImport: () => void;
  onOpenSampleLibrary: () => void;
  onRequestClearProject: () => void;
  onRestoreSamples: () => void;
  onIdentifierModeChange: (mode: IdentifierMode) => void;
}

function layBieuTuongFile(lang: TargetLang, universalLang?: UniversalLang) {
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
 * Cột quản lý tệp ảo (CRUD lưu tự động trong IndexedDB) và nhập/xuất ZIP.
 */
export const ExplorerPanel: React.FC<ExplorerPanelProps> = ({
  files,
  activeFileId,
  identifierMode,
  localFolderName = null,
  dirtyFileIds,
  isSyncingLocal = false,
  isSavingLocal = false,
  onOpenLocalFolder,
  onSaveAllLocal,
  onSyncLocalFolder,
  onDisconnectLocalFolder,
  onSelectFile,
  onCreateFile,
  onRenameFile,
  onRequestDeleteFile,
  onImportFiles,
  onOpenGitHub,
  onOpenUrlImport,
  onOpenSampleLibrary,
  onRequestClearProject,
  onRestoreSamples,
  onIdentifierModeChange,
}) => {
  const [creatingMode, setCreatingMode] = useState<'file' | 'folder' | null>(null);
  const [newName, setNewName] = useState('');
  const [activeFolder, setActiveFolder] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (files.length === 0) {
      setActiveFolder('');
      setCollapsedFolders({});
      setEditingId(null);
      setEditingName('');
    }
  }, [files.length]);

  const grouped = useMemo(() => {
    const folders = new Map<string, ProjectFile[]>();
    const rootFiles: ProjectFile[] = [];

    const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    for (const file of sorted) {
      const cleanFolder = file.folder.trim().replace(/^\/+|\/+$/g, '');
      if (!cleanFolder) {
        rootFiles.push(file);
      } else {
        const list = folders.get(cleanFolder) ?? [];
        list.push(file);
        folders.set(cleanFolder, list);
      }
    }

    return {
      rootFiles,
      folders: Array.from(folders.entries()).sort((a, b) => a[0].localeCompare(b[0], 'vi')),
    };
  }, [files]);

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newName.trim().replace(/^\/+|\/+$/g, '');
    if (!cleaned) return;

    if (creatingMode === 'folder') {
      onCreateFile('chinh.vn', cleaned);
      setActiveFolder(cleaned);
    } else {
      onCreateFile(cleaned, activeFolder);
    }

    setNewName('');
    setCreatingMode(null);
  };

  const handleSubmitRename = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const cleaned = editingName.trim();
    if (cleaned) {
      onRenameFile(id, cleaned);
    }
    setEditingId(null);
    setEditingName('');
  };

  const renderFileRow = (file: ProjectFile, indented = false) => {
    const isActive = file.id === activeFileId;
    const isEditing = editingId === file.id;

    return (
      <div
        key={file.id}
        className={`group flex items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors ${
          indented ? 'ml-4' : ''
        } ${
          isActive
            ? 'bg-[#252b3b] text-gray-100'
            : 'text-gray-300 hover:bg-[#20232d] hover:text-gray-100'
        }`}
      >
        {isEditing ? (
          <form onSubmit={(e) => handleSubmitRename(e, file.id)} className="flex flex-1 items-center gap-1">
            {layBieuTuongFile(file.targetLang, file.universalLang)}
            <input
              type="text"
              autoFocus
              aria-label="Tên tệp mới"
              value={editingName}
              onChange={(e) => setEditingName(e.target.value)}
              onBlur={() => {
                setEditingId(null);
                setEditingName('');
              }}
              className="w-full rounded border border-blue-500 bg-[#14151a] px-1.5 py-0.5 text-xs text-gray-100 focus:outline-none"
            />
          </form>
        ) : (
          <button
            type="button"
            onClick={() => onSelectFile(file.id)}
            className="flex flex-1 items-center gap-2 min-w-0 text-left focus-visible:outline-2 focus-visible:outline-blue-500 rounded"
          >
            {layBieuTuongFile(file.targetLang, file.universalLang)}
            <span className="truncate">{file.name}</span>
            {dirtyFileIds?.has(file.id) && (
              <span
                className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
                title="Chưa lưu ra thư mục cục bộ"
                aria-label="Chưa lưu"
              />
            )}
          </button>
        )}

        {!isEditing && (
          <div className="flex items-center gap-0.5 opacity-80 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 transition-opacity shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingId(file.id);
                setEditingName(file.name);
              }}
              aria-label={`Đổi tên ${file.name}`}
              title="Đổi tên"
              className="rounded p-1 text-gray-400 hover:bg-[#2f3546] hover:text-gray-100"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onRequestDeleteFile(file)}
              aria-label={`Xóa ${file.name}`}
              title="Xóa tệp"
              className="rounded p-1 text-gray-400 hover:bg-rose-950/60 hover:text-rose-300"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col">
      {/* Thanh hành động Explorer */}
      <div className="flex items-center justify-between border-b border-[#262a35] px-3 py-2">
        <span className="text-xs font-medium text-gray-400">
          Dự án <span aria-hidden="true">·</span>{' '}
          <span className="tabular-nums">{files.length}</span> tệp
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setCreatingMode('file');
              setNewName('');
            }}
            aria-label="Tạo tệp mới"
            title="Tạo tệp mới"
            className="rounded p-1 text-gray-400 transition-colors hover:bg-[#262a35] hover:text-gray-100"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setCreatingMode('folder');
              setNewName('');
            }}
            aria-label="Tạo thư mục mới"
            title="Tạo thư mục mới"
            className="rounded p-1 text-gray-400 transition-colors hover:bg-[#262a35] hover:text-gray-100"
          >
            <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenLocalFolder}
            aria-label="Mở thư mục cục bộ trên máy tính"
            data-testid="open-local-folder-btn"
            title="Mở thư mục cục bộ (đọc/ghi trực tiếp bằng File System Access API)"
            className="rounded p-1 text-emerald-400 transition-colors hover:bg-[#262a35] hover:text-emerald-300"
          >
            <FolderInput className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenUrlImport}
            aria-label="Nhập trực tiếp từ URL website"
            data-testid="open-url-import-btn"
            title="Nhập URL website / Dán HTML"
            className="rounded p-1 text-cyan-400 transition-colors hover:bg-[#262a35] hover:text-cyan-300"
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenSampleLibrary}
            aria-label="Mở kho mẫu (Nạp mẫu)"
            data-testid="open-sample-library-btn"
            title="Nạp mẫu (Cơ bản .vn, 8 ngôn ngữ gốc, Web nhiều tệp, Gói học tập)"
            className="rounded p-1 text-amber-400 transition-colors hover:bg-[#262a35] hover:text-amber-300"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenGitHub}
            aria-label="Mở dự án từ GitHub"
            title="Mở repo GitHub công khai"
            className="rounded p-1 text-blue-400 transition-colors hover:bg-[#262a35] hover:text-blue-300"
          >
            <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Tải tệp hoặc file ZIP từ thiết bị"
            title="Tải tệp hoặc ZIP (HTML, CSS, JS, Python, ZIP...)"
            className="rounded p-1 text-gray-400 transition-colors hover:bg-[#262a35] hover:text-gray-100"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={files.length === 0}
            onClick={onRequestClearProject}
            aria-label="Dọn sạch toàn bộ tệp để tải dự án mới"
            data-testid="clear-project-btn"
            title={
              files.length === 0
                ? 'Dự án đang trống'
                : 'Dọn sạch toàn bộ tệp để tải dự án mới'
            }
            className="rounded p-1 text-gray-400 transition-colors hover:bg-rose-950/60 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-gray-400"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            data-testid="upload-files-input"
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files ? Array.from(e.target.files) : [];
              if (selected.length > 0) onImportFiles(selected);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Thanh trạng thái khi đang kết nối Thư mục cục bộ */}
      {localFolderName && (
        <div
          data-testid="local-folder-banner"
          className="border-b border-emerald-500/25 bg-emerald-950/25 px-2.5 py-2 text-[11px]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5 text-emerald-200">
              <HardDrive className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
              <span className="truncate font-medium" title={`Thư mục cục bộ: ${localFolderName}`}>
                {localFolderName}
              </span>
            </div>
            <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
              Thư mục cục bộ
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-1">
            <span className="text-[10px] tabular-nums text-gray-400">
              {(dirtyFileIds?.size ?? 0) > 0
                ? `${dirtyFileIds?.size} tệp chưa lưu`
                : 'Đã khớp ổ đĩa'}
            </span>
            <div className="flex items-center gap-1">
              {(dirtyFileIds?.size ?? 0) > 0 && onSaveAllLocal && (
                <button
                  type="button"
                  data-testid="save-all-local-btn"
                  disabled={isSavingLocal}
                  onClick={onSaveAllLocal}
                  title="Lưu toàn bộ tệp chưa lưu ra ổ đĩa"
                  className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-600/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-200 hover:bg-amber-600/35 disabled:opacity-50"
                >
                  <Save className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>{isSavingLocal ? 'Đang lưu' : 'Lưu hết'}</span>
                </button>
              )}
              {onSyncLocalFolder && (
                <button
                  type="button"
                  data-testid="sync-local-folder-btn"
                  disabled={isSyncingLocal}
                  onClick={onSyncLocalFolder}
                  aria-label="Đồng bộ lại thư mục từ ổ đĩa"
                  title="Đồng bộ lại thư mục"
                  className="inline-flex items-center gap-1 rounded border border-[#323745] bg-[#1b1f29] px-1.5 py-0.5 text-[10px] text-gray-300 hover:bg-[#262c3a] hover:text-white disabled:opacity-50"
                >
                  <RefreshCw className={`h-2.5 w-2.5 ${isSyncingLocal ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>Đồng bộ</span>
                </button>
              )}
              {onDisconnectLocalFolder && (
                <button
                  type="button"
                  data-testid="disconnect-local-folder-btn"
                  onClick={onDisconnectLocalFolder}
                  aria-label="Ngắt kết nối thư mục cục bộ"
                  title="Ngắt kết nối thư mục (quay về IndexedDB)"
                  className="rounded border border-[#323745] bg-[#1b1f29] p-1 text-gray-400 hover:border-rose-500/40 hover:bg-rose-950/50 hover:text-rose-300"
                >
                  <Unplug className="h-2.5 w-2.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Form tạo nhanh tệp / thư mục */}
      {creatingMode && (
        <form onSubmit={handleSubmitCreate} className="border-b border-[#262a35] bg-[#16181f] p-2.5">
          <label className="mb-1 block text-[11px] text-gray-400" htmlFor="new-entry-input">
            {creatingMode === 'folder'
              ? 'Tên thư mục mới (tự tạo tệp chinh.vn bên trong):'
              : `Tên tệp mới${activeFolder ? ` trong ${activeFolder}/` : ''} (.vn, .py.vn, .html.vn):`}
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id="new-entry-input"
              type="text"
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={creatingMode === 'folder' ? 'bai_tap_1' : 'thu_nghiem.vn'}
              className="min-w-0 flex-1 rounded border border-[#323745] bg-[#14151a] px-2 py-1 text-xs text-gray-100 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-500 whitespace-nowrap shrink-0"
            >
              Tạo
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingMode(null);
                setNewName('');
              }}
              className="rounded border border-[#323745] px-2 py-1 text-xs text-gray-300 hover:bg-[#242731] whitespace-nowrap shrink-0"
            >
              Hủy
            </button>
          </div>
        </form>
      )}

      {/* Cây thư mục và tệp */}
      <nav aria-label="Danh sách tệp dự án" className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {grouped.folders.map(([folderName, folderFiles]) => {
          const isCollapsed = Boolean(collapsedFolders[folderName]);
          return (
            <div key={folderName} className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setActiveFolder(folderName);
                  setCollapsedFolders((prev) => ({ ...prev, [folderName]: !prev[folderName] }));
                }}
                aria-expanded={!isCollapsed}
                className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                  activeFolder === folderName
                    ? 'text-gray-100 hover:bg-[#20232d]'
                    : 'text-gray-300 hover:bg-[#20232d]'
                }`}
              >
                {isCollapsed ? (
                  <Folder className="h-3.5 w-3.5 shrink-0 text-blue-400" aria-hidden="true" />
                ) : (
                  <FolderOpen className="h-3.5 w-3.5 shrink-0 text-blue-400" aria-hidden="true" />
                )}
                <span className="truncate">{folderName}</span>
                <span className="ml-auto text-[11px] tabular-nums text-gray-500">
                  {folderFiles.length}
                </span>
              </button>
              {!isCollapsed && folderFiles.map((f) => renderFileRow(f, true))}
            </div>
          );
        })}

        {grouped.rootFiles.length > 0 && (
          <div className="space-y-0.5">
            {activeFolder && grouped.folders.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveFolder('')}
                className="px-2 pt-2 pb-1 text-[11px] text-gray-500 hover:text-gray-300"
              >
                Thư mục gốc
              </button>
            )}
            {grouped.rootFiles.map((f) => renderFileRow(f, false))}
          </div>
        )}

        {files.length === 0 && (
          <div className="space-y-3 p-4 text-center text-xs text-gray-400" data-testid="explorer-empty-state">
            <p className="leading-relaxed">
              Dự án đang trống — sẵn sàng nạp dự án mới từ URL, GitHub hoặc thiết bị.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onOpenLocalFolder}
                className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-950/30 px-2.5 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-900/40"
              >
                <FolderInput className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mở thư mục</span>
              </button>
              <button
                type="button"
                onClick={onOpenUrlImport}
                className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-950/30 px-2.5 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-900/40"
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nhập URL</span>
              </button>
              <button
                type="button"
                onClick={onOpenGitHub}
                className="inline-flex items-center gap-1.5 rounded-md border border-blue-500/40 bg-blue-950/30 px-2.5 py-1.5 text-xs font-medium text-blue-200 hover:bg-blue-900/40"
              >
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                <span>GitHub</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#323745] bg-[#242731] px-2.5 py-1.5 text-xs font-medium text-gray-100 hover:bg-[#2e3240]"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tải tệp / ZIP</span>
              </button>
            </div>
            <button
              type="button"
              data-testid="restore-samples-btn"
              onClick={onRestoreSamples}
              className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-[11px] text-amber-300 transition-colors hover:bg-[#20232d] hover:text-amber-200"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Mở kho Nạp mẫu</span>
            </button>
          </div>
        )}
      </nav>

      {/* Công tắc tên biến tiếng Việt cho màn hình nhỏ (mobile/tablet) */}
      <div className="border-t border-[#262a35] p-3 md:hidden">
        <p className="mb-2 text-xs text-gray-400">Chế độ tên biến tiếng Việt</p>
        <div className="flex items-center rounded-md border border-[#323745] bg-[#14151a] p-0.5">
          <button
            type="button"
            onClick={() => onIdentifierModeChange('khong_dau')}
            aria-pressed={identifierMode === 'khong_dau'}
            className={`flex-1 rounded py-1.5 text-xs font-medium ${
              identifierMode === 'khong_dau' ? 'bg-[#2a3142] text-blue-300' : 'text-gray-400'
            }`}
          >
            Không dấu
          </button>
          <button
            type="button"
            onClick={() => onIdentifierModeChange('giu_unicode')}
            aria-pressed={identifierMode === 'giu_unicode'}
            className={`flex-1 rounded py-1.5 text-xs font-medium ${
              identifierMode === 'giu_unicode' ? 'bg-[#2a3142] text-blue-300' : 'text-gray-400'
            }`}
          >
            Giữ Unicode
          </button>
        </div>
      </div>

      {/* Ghi chú lưu trữ cục bộ */}
      <div className="border-t border-[#262a35] px-3 py-2 text-[11px] text-gray-500">
        {localFolderName
          ? 'Đang gắn thư mục cục bộ · Ctrl+S lưu ra đĩa'
          : 'Tự lưu cục bộ trên trình duyệt (IndexedDB)'}
      </div>
    </div>
  );
};
