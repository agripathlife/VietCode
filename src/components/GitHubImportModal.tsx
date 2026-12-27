import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, FolderGit2, Layers, Loader2, Search, X } from 'lucide-react';
import {
  parseGitHubUrl,
  taiCayThuMucGitHub,
  taiNoiDungFileGitHub,
  taoDanhSachTepGitHubLazy,
  type GitHubFileItem,
  type GitHubLoadProgress,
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

const LARGE_SELECTION_THRESHOLD = 80;

/**
 * Hộp thoại mở dự án từ GitHub công khai (100% client-side, không giới hạn số tệp)
 * kèm lọc tệp, chọn cả repo, tiến độ tải theo batch và hủy giữa chừng.
 */
export const GitHubImportModal: React.FC<GitHubImportModalProps> = ({
  open,
  onClose,
  onImportFiles,
  onLoadOfflineSamples,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  const [loadingTree, setLoadingTree] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [progress, setProgress] = useState<GitHubLoadProgress | null>(null);
  const [error, setError] = useState('');
  const [tree, setTree] = useState<LoadedGitHubTree | null>(null);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [lazyMode, setLazyMode] = useState(true);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loadingFiles) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loadingFiles, onClose]);

  const filteredFiles = useMemo(() => {
    if (!tree) return [];
    const q = filterQuery.trim().toLowerCase();
    if (!q) return tree.files;
    return tree.files.filter((item) => item.path.toLowerCase().includes(q));
  }, [tree, filterQuery]);

  if (!open) return null;

  const handleFetchTree = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setTree(null);
    setFilterQuery('');
    setProgress(null);
    setSelectedPaths(new Set());

    const parsed = parseGitHubUrl(urlInput);
    if (!parsed) {
      setError(
        'Vui lòng nhập đúng đường dẫn GitHub (ví dụ: owner/repo hoặc https://github.com/owner/repo).'
      );
      return;
    }

    setLoadingTree(true);
    try {
      const loaded = await taiCayThuMucGitHub(parsed);
      if (loaded.files.length === 0) {
        const extra =
          loaded.skippedLargeCount > 0
            ? ` (đã bỏ qua ${loaded.skippedLargeCount} tệp lớn hơn 1 MB)`
            : '';
        setError(
          `Không tìm thấy tệp mã nguồn được hỗ trợ (JS/TS/HTML/CSS/Python/Rust/C/C++/SQL/Go/Shell/Kotlin) trong repo này${extra}.`
        );
        return;
      }
      setTree(loaded);
      // Chọn sẵn toàn bộ nếu repo nhỏ (<= 25 tệp), hoặc chọn sẵn 10 tệp đầu kèm nút "Chọn cả repo"
      const defaultSelection =
        loaded.files.length <= 25 ? loaded.files : loaded.files.slice(0, 10);
      setSelectedPaths(new Set(defaultSelection.map((f) => f.path)));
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
      else next.add(path);
      return next;
    });
  };

  const handleSelectAllFiltered = () => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      for (const item of filteredFiles) {
        next.add(item.path);
      }
      return next;
    });
  };

  const handleClearFiltered = () => {
    if (!filterQuery.trim()) {
      setSelectedPaths(new Set());
      return;
    }
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      for (const item of filteredFiles) {
        next.delete(item.path);
      }
      return next;
    });
  };

  const handleCancelLoad = () => {
    abortRef.current?.abort();
  };

  const handleImportSelected = async () => {
    if (!tree || selectedPaths.size === 0 || loadingFiles) return;
    setError('');
    setLoadingFiles(true);
    const paths = Array.from(selectedPaths);
    if (lazyMode) {
      const selectedItems = tree.files.filter((f) => selectedPaths.has(f.path));
      const lazyFiles = taoDanhSachTepGitHubLazy(
        tree.owner,
        tree.repo,
        tree.branch,
        selectedItems
      );
      const skippedNote =
        tree.skippedLargeCount > 0 ? ` (bỏ qua ${tree.skippedLargeCount} tệp > 1 MB)` : '';
      onImportFiles(
        lazyFiles,
        `Đã gắn ${lazyFiles.length} tệp từ ${tree.owner}/${tree.repo} (${tree.branch}) ở chế độ mở theo yêu cầu — bấm tệp nào sẽ tải tệp đó${skippedNote}.`
      );
      setLoadingFiles(false);
      onClose();
      return;
    }

    setProgress({ loaded: 0, total: paths.length, failed: 0, currentPath: '' });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await taiNoiDungFileGitHub(tree.owner, tree.repo, tree.branch, paths, {
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });

      if (result.files.length === 0) {
        if (result.cancelled) {
          setError('Đã hủy tải tệp từ GitHub.');
        } else {
          setError(
            `Không tải được tệp nào từ ${tree.owner}/${tree.repo} (${result.failedPaths.length} tệp lỗi).`
          );
        }
        return;
      }

      const extras: string[] = [];
      if (result.cancelled) extras.push('đã dừng giữa chừng');
      if (result.failedPaths.length > 0) extras.push(`${result.failedPaths.length} tệp lỗi`);
      if (tree.skippedLargeCount > 0) {
        extras.push(`bỏ qua ${tree.skippedLargeCount} tệp > 1 MB`);
      }
      const suffix = extras.length > 0 ? ` (${extras.join(', ')})` : '';
      onImportFiles(
        result.files,
        `Đã mở ${result.files.length}/${paths.length} tệp từ ${tree.owner}/${tree.repo} (${tree.branch}) ở chế độ Tiếng Việt${suffix}.`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi khi tải nội dung tệp từ GitHub.');
    } finally {
      abortRef.current = null;
      setLoadingFiles(false);
      setProgress(null);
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
          disabled={loadingFiles}
          onChange={() => toggleFile(item.path)}
          className="h-3.5 w-3.5 rounded border-gray-600 bg-[#14151a] text-blue-500 focus:ring-blue-500"
        />
        <span className="min-w-0 flex-1 truncate font-mono">{item.path}</span>
        <span className="shrink-0 text-[11px] tabular-nums text-gray-500">
          {profile.shortLabel} · {Math.max(1, Math.round(item.size / 1024))} KB
        </span>
      </label>
    );
  };

  const percentDone =
    progress && progress.total > 0 ? Math.round((progress.loaded / progress.total) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gh-modal-title"
      onClick={() => {
        if (!loadingFiles) onClose();
      }}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-lg border border-[#2f3441] bg-[#1a1c23] shadow-2xl"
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
            disabled={loadingFiles}
            onClick={onClose}
            aria-label="Đóng hộp thoại GitHub"
            className="rounded p-1 text-gray-400 hover:bg-[#262a35] hover:text-gray-100 disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Nội dung */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <p className="text-xs leading-relaxed text-gray-400">
            Dán đường dẫn repo GitHub công khai bất kỳ để nạp cả repo (không giới hạn 25 tệp). Mọi
            mã <strong className="text-gray-200">Web (JS/TS/HTML/CSS), Python, Rust, C, C++, SQL, Go, Shell, Kotlin</strong>{' '}
            được hiển thị 2 chiều bằng tiếng Việt có dấu; mã gốc vẫn giữ nguyên 100%.
          </p>

          <form onSubmit={handleFetchTree} className="flex items-center gap-2">
            <label htmlFor="gh-repo-url" className="sr-only">
              Đường dẫn GitHub repository
            </label>
            <input
              id="gh-repo-url"
              type="text"
              autoFocus
              disabled={loadingFiles}
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="vd: owner/repo hoặc https://github.com/owner/repo"
              className="min-w-0 flex-1 rounded-md border border-[#323745] bg-[#14151a] px-3 py-2 text-xs text-gray-100 placeholder:text-gray-500 focus:border-blue-500 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loadingTree || loadingFiles}
              className="flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-blue-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
            >
              {loadingTree && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              <span>{loadingTree ? 'Đang quét...' : 'Quét repo'}</span>
            </button>
          </form>

          {error && (
            <div className="rounded-md border border-rose-500/40 bg-rose-950/35 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          {tree && (
            <div className="overflow-hidden rounded-md border border-[#2c313f] bg-[#14151a]">
              {/* Thanh thông tin repo + nút chọn nhanh */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262a35] bg-[#181a22] px-3 py-2 text-xs text-gray-300">
                <span className="truncate font-medium">
                  {tree.owner}/{tree.repo} · nhánh {tree.branch}
                </span>
                <span className="tabular-nums text-gray-400">
                  Đã chọn {selectedPaths.size} / {tree.files.length} tệp
                </span>
              </div>

              {/* Thanh lọc & chọn cả repo */}
              <div className="flex flex-wrap items-center gap-2 border-b border-[#222633] bg-[#161820] px-3 py-2">
                <div className="relative min-w-[160px] flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-gray-500"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={filterQuery}
                    onChange={(e) => setFilterQuery(e.target.value)}
                    disabled={loadingFiles}
                    placeholder="Lọc đường dẫn tệp..."
                    aria-label="Lọc đường dẫn tệp trong repo"
                    className="w-full rounded border border-[#2c313f] bg-[#12141a] py-1 pr-2.5 pl-8 text-xs text-gray-100 placeholder:text-gray-500 focus:border-blue-500 focus:outline-none disabled:opacity-60"
                  />
                </div>
                <button
                  type="button"
                  disabled={loadingFiles || filteredFiles.length === 0}
                  onClick={handleSelectAllFiltered}
                  className="rounded border border-[#323745] bg-[#212531] px-2.5 py-1 text-[11px] font-medium text-blue-300 transition-colors hover:bg-[#2a3040] disabled:opacity-50"
                >
                  {filterQuery.trim()
                    ? `Chọn kết quả (${filteredFiles.length})`
                    : `Chọn cả repo (${tree.files.length})`}
                </button>
                <button
                  type="button"
                  disabled={loadingFiles || selectedPaths.size === 0}
                  onClick={handleClearFiltered}
                  className="rounded border border-[#323745] px-2.5 py-1 text-[11px] font-medium text-gray-300 transition-colors hover:bg-[#242836] disabled:opacity-50"
                >
                  Bỏ chọn
                </button>
              </div>

              <label className="flex cursor-pointer items-center gap-2 border-b border-[#222633] bg-[#141720] px-3 py-1.5 text-[11px] text-emerald-200/90">
                <input
                  type="checkbox"
                  checked={lazyMode}
                  disabled={loadingFiles}
                  onChange={(e) => setLazyMode(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-gray-600 bg-[#14151a] text-emerald-500 focus:ring-emerald-500"
                />
                <span>
                  Chỉ lập chỉ mục cây tệp — mở tệp nào tải tệp đó (khuyên dùng, tránh đơ máy)
                </span>
              </label>

              {/* Cảnh báo trung thực cho repo rất lớn / tệp > 1 MB */}
              {(tree.truncated ||
                tree.skippedLargeCount > 0 ||
                selectedPaths.size > LARGE_SELECTION_THRESHOLD) && (
                <div className="space-y-1 border-b border-amber-500/25 bg-amber-950/20 px-3 py-2 text-[11px] text-amber-200/90">
                  {tree.truncated && (
                    <p>
                      Repo rất lớn nên GitHub API tự cắt bớt danh sách cây thư mục trả về. Bạn có
                      thể nhập link thư mục/nhánh cụ thể hoặc dùng nút lọc để tải theo phần.
                    </p>
                  )}
                  {tree.skippedLargeCount > 0 && (
                    <p>
                      Đã bỏ qua {tree.skippedLargeCount} tệp vượt quá 1 MB để tránh nặng trình duyệt.
                    </p>
                  )}
                  {selectedPaths.size > LARGE_SELECTION_THRESHOLD && (
                    <p>
                      Đang chọn {selectedPaths.size} tệp — tải theo đợt 6 kết nối song song, bạn có
                      thể hủy giữa chừng bất cứ lúc nào.
                    </p>
                  )}
                </div>
              )}

              <div className="max-h-60 divide-y divide-[#1e212b] overflow-y-auto">
                {filteredFiles.length > 0 ? (
                  filteredFiles.map(renderFileItem)
                ) : (
                  <p className="px-3 py-6 text-center text-xs text-gray-500">
                    Không có tệp nào khớp bộ lọc &ldquo;{filterQuery}&rdquo;.
                  </p>
                )}
              </div>

              {/* Thanh tiến độ tải tệp */}
              {loadingFiles && progress && (
                <div className="space-y-1.5 border-t border-[#262a35] bg-[#161922] px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-mono text-gray-300">
                      Đang tải {progress.loaded}/{progress.total}: {progress.currentPath || '...'}
                    </span>
                    <span className="shrink-0 tabular-nums text-blue-300">{percentDone}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#242836]">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-[width] duration-150"
                      style={{ width: `${percentDone}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Bộ mẫu ngoại tuyến Rust / C / C++ / TypeScript */}
          <div className="border-t border-[#262a35] pt-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-medium text-gray-200">Thử ngay không cần mạng</p>
                <p className="text-[11px] text-gray-500">
                  Nạp thư mục mẫu gồm Rust, C, C++, TS, SQL, Go, Shell và Kotlin để kiểm chứng chuyển đổi 2 chiều.
                </p>
              </div>
              <button
                type="button"
                disabled={loadingFiles}
                onClick={() => {
                  onLoadOfflineSamples();
                  onClose();
                }}
                className="flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-[#323745] bg-[#242731] px-3 py-1.5 text-xs font-medium text-gray-200 transition-colors hover:bg-[#2f3442] disabled:opacity-50"
              >
                <Layers className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Nạp 8 tệp mẫu ngoại tuyến</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        {tree && (
          <div className="flex items-center justify-end gap-2 border-t border-[#2a2e39] px-5 py-3">
            {loadingFiles ? (
              <button
                type="button"
                onClick={handleCancelLoad}
                className="rounded-md border border-rose-500/45 bg-rose-950/30 px-3.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-900/40"
              >
                Hủy tải
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-[#323745] px-3.5 py-1.5 text-xs font-medium text-gray-300 hover:bg-[#242731]"
              >
                Đóng
              </button>
            )}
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
                {loadingFiles
                  ? `Đang nạp ${progress?.loaded ?? 0}/${progress?.total ?? selectedPaths.size}...`
                  : `Mở ${selectedPaths.size} tệp đã chọn`}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
