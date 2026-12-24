import React, { useEffect, useState } from 'react';
import { Check, FolderGit2, Layers, Loader2, X } from 'lucide-react';
import {
  parseGitHubUrl,
  taiCayThuMucGitHub,
  taiNoiDungFileGitHub,
  type GitHubFileItem,
  type LoadedGitHubTree,
} from '../github/githubLoader';
import { layProfileNgonNgu } from '../transpiler/universal/universalEngine';
import type { ProjectFile } from '../types';

interface GitHubImportModalProps {
  open: boolean;
  onClose: () => void;
  onImportFiles: (files: ProjectFile[], summary: string) => void;
  onLoadOfflineSamples: () => void;
}

/**
 * Hộp thoại mở dự án từ GitHub công khai (100% client-side)
 * kèm nút nạp nhanh bộ mẫu Rust, C, C++, TypeScript để thử ngoại tuyến.
 */
export const GitHubImportModal: React.FC<GitHubImportModalProps> = ({
  open,
  onClose,
  onImportFiles,
  onLoadOfflineSamples,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [loadingTree, setLoadingTree] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [error, setError] = useState('');
  const [tree, setTree] = useState<LoadedGitHubTree | null>(null);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleFetchTree = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setTree(null);
    setSelectedPaths(new Set());

    const parsed = parseGitHubUrl(urlInput);
    if (!parsed) {
      setError('Vui lòng nhập đúng đường dẫn GitHub (ví dụ: owner/repo hoặc https://github.com/owner/repo).');
      return;
    }

    setLoadingTree(true);
    try {
      const loaded = await taiCayThuMucGitHub(parsed);
      if (loaded.files.length === 0) {
        setError('Không tìm thấy tệp mã nguồn được hỗ trợ (JS/TS/HTML/Python/Rust/C/C++) trong repo này.');
        return;
      }
      setTree(loaded);
      // Chọn sẵn tối đa 5 tệp đầu để tiện mở nhanh
      setSelectedPaths(new Set(loaded.files.slice(0, 5).map((f) => f.path)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không kết nối được tới GitHub API.');
    } finally {
      setLoadingTree(false);
    }
  };

  const toggleFile = (path: string) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else if (next.size < 25) next.add(path);
      return next;
    });
  };

  const handleImportSelected = async () => {
    if (!tree || selectedPaths.size === 0) return;
    setError('');
    setLoadingFiles(true);
    try {
      const imported = await taiNoiDungFileGitHub(
        tree.owner,
        tree.repo,
        tree.branch,
        Array.from(selectedPaths)
      );
      onImportFiles(imported, `Đã mở ${imported.length} tệp từ ${tree.owner}/${tree.repo} (${tree.branch}) ở chế độ Tiếng Việt.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi khi tải nội dung tệp từ GitHub.');
    } finally {
      setLoadingFiles(false);
    }
  };

  const renderFileItem = (item: GitHubFileItem) => {
    const checked = selectedPaths.has(item.path);
    const profile = layProfileNgonNgu(item.lang);
    return (
      <label
        key={item.path}
        className={`flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs transition-colors hover:bg-[#232734] ${
          checked ? 'bg-[#1f2636] text-gray-100' : 'text-gray-300'
        }`}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={() => toggleFile(item.path)}
          className="h-3.5 w-3.5 rounded border-gray-600 bg-[#14151a] text-blue-500 focus:ring-blue-500"
        />
        <span className="min-w-0 flex-1 truncate font-mono">{item.path}</span>
        <span className="shrink-0 text-[11px] text-gray-500">
          {profile.shortLabel} · {Math.max(1, Math.round(item.size / 1024))} KB
        </span>
      </label>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gh-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-xl flex-col rounded-lg border border-[#2f3441] bg-[#1a1c23] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2a2e39] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <FolderGit2 className="h-4 w-4 text-blue-400" aria-hidden="true" />
            <h2 id="gh-modal-title" className="text-sm font-semibold text-gray-100">
              Mở dự án GitHub bằng tiếng Việt
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại GitHub"
            className="rounded p-1 text-gray-400 hover:bg-[#262a35] hover:text-gray-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Nội dung */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <p className="text-xs leading-relaxed text-gray-400">
            Dán đường dẫn repo GitHub công khai bất kỳ. Mọi mã <strong className="text-gray-200">Web (JS/TS/HTML), Python, Rust, C, C++</strong> sẽ
            được hiển thị 2 chiều bằng tiếng Việt có dấu; mã gốc vẫn giữ nguyên 100% khi bấm Chạy hoặc xuất ZIP.
          </p>

          <form onSubmit={handleFetchTree} className="flex items-center gap-2">
            <label htmlFor="gh-repo-url" className="sr-only">
              Đường dẫn GitHub repository
            </label>
            <input
              id="gh-repo-url"
              type="text"
              autoFocus
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="vd: owner/repo hoặc https://github.com/owner/repo"
              className="min-w-0 flex-1 rounded-md border border-[#323745] bg-[#14151a] px-3 py-2 text-xs text-gray-100 placeholder:text-gray-500 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loadingTree}
              className="flex h-[34px] items-center gap-1.5 rounded-md bg-blue-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {loadingTree && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              <span>{loadingTree ? 'Đang tải...' : 'Quét repo'}</span>
            </button>
          </form>

          {error && (
            <div className="rounded-md border border-rose-500/40 bg-rose-950/35 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          {tree && (
            <div className="overflow-hidden rounded-md border border-[#2c313f] bg-[#14151a]">
              <div className="flex items-center justify-between border-b border-[#262a35] bg-[#181a22] px-3 py-2 text-xs text-gray-300">
                <span>
                  {tree.owner}/{tree.repo} · nhánh {tree.branch}
                </span>
                <span className="tabular-nums text-gray-500">
                  Đã chọn {selectedPaths.size} / {tree.files.length} tệp (tối đa 25)
                </span>
              </div>
              <div className="max-h-56 divide-y divide-[#1e212b] overflow-y-auto">
                {tree.files.map(renderFileItem)}
              </div>
            </div>
          )}

          {/* Bộ mẫu ngoại tuyến Rust / C / C++ / TypeScript */}
          <div className="border-t border-[#262a35] pt-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-medium text-gray-200">Thử ngay không cần mạng</p>
                <p className="text-[11px] text-gray-500">
                  Nạp thư mục mẫu gồm Rust, C, C++ và TypeScript để kiểm chứng chuyển đổi 2 chiều.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onLoadOfflineSamples();
                  onClose();
                }}
                className="flex items-center justify-center gap-1.5 rounded-md border border-[#323745] bg-[#242731] px-3 py-1.5 text-xs font-medium text-gray-200 transition-colors hover:bg-[#2f3442] whitespace-nowrap shrink-0"
              >
                <Layers className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Nạp mẫu Rust, C, C++, TS</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        {tree && (
          <div className="flex items-center justify-end gap-2 border-t border-[#2a2e39] px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#323745] px-3.5 py-1.5 text-xs font-medium text-gray-300 hover:bg-[#242731]"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={selectedPaths.size === 0 || loadingFiles}
              onClick={handleImportSelected}
              className="flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
            >
              {loadingFiles ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {loadingFiles ? 'Đang nạp...' : `Mở ${selectedPaths.size} tệp đã chọn`}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
