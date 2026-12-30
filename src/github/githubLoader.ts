import { nhanDienNgonNguTuTenFile } from '../transpiler/universal/universalEngine';
import type { GitHubMeta, ProjectFile, TargetLang, UniversalLang } from '../types';

export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  branch?: string;
}

export interface GitHubFileItem {
  path: string;
  size: number;
  lang: UniversalLang;
}

export interface LoadedGitHubTree {
  owner: string;
  repo: string;
  branch: string;
  files: GitHubFileItem[];
  skippedLargeCount: number;
  truncated: boolean;
}

export interface GitHubLoadProgress {
  loaded: number;
  total: number;
  failed: number;
  currentPath: string;
}

export interface GitHubBatchResult {
  files: ProjectFile[];
  failedPaths: string[];
  cancelled: boolean;
}

export interface TaiNoiDungOptions {
  concurrency?: number;
  signal?: AbortSignal;
  onProgress?: (progress: GitHubLoadProgress) => void;
}

/** Giới hạn kích thước mỗi tệp văn bản (1 MB) để tránh treo Monaco / đầy IndexedDB. */
export const MAX_GITHUB_FILE_BYTES = 1_000_000;

/** Số kết nối tải song song mặc định khi nạp nhiều tệp từ raw.githubusercontent.com. */
export const DEFAULT_GITHUB_CONCURRENCY = 6;

const SUPPORTED_EXTS = [
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.ts',
  '.tsx',
  '.html',
  '.htm',
  '.css',
  '.py',
  '.rs',
  '.c',
  '.h',
  '.cpp',
  '.cc',
  '.cxx',
  '.hpp',
  '.sql',
  '.go',
  '.sh',
  '.bash',
  '.zsh',
  '.kt',
  '.kts',
  '.ino',
  '.pde',
];

// Chỉ bỏ qua đúng thư mục phụ thuộc/build theo ranh giới '/', tránh loại nhầm "src/rebuild/..."
const IGNORED_PATH_REGEX =
  /(?:^|\/)(?:node_modules|dist|build|target|\.git|vendor|__pycache__)\//i;

function encodePathSegments(rawPath: string): string {
  return rawPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

/**
 * Tách owner/repo/branch từ URL GitHub bất kỳ (hỗ trợ cả dạng ngắn "owner/repo").
 */
export function parseGitHubUrl(input: string): ParsedGitHubRepo | null {
  const trimmed = input.trim().replace(/\.git$/i, '').replace(/\/+$/, '');
  if (!trimmed) return null;

  // Dạng ngắn: owner/repo
  const shortMatch = trimmed.match(/^([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)$/);
  if (shortMatch) {
    return { owner: shortMatch[1], repo: shortMatch[2] };
  }

  // Dạng đầy đủ: https://github.com/owner/repo(/tree/branch)
  try {
    const url = new URL(trimmed);
    if (!url.hostname.endsWith('github.com')) return null;
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return null;
    const owner = parts[0];
    const repo = parts[1];
    let branch: string | undefined;
    if (parts[2] === 'tree' && parts[3]) {
      branch = parts.slice(3).join('/');
    }
    return { owner, repo, branch };
  } catch {
    return null;
  }
}

/**
 * Đọc toàn bộ cây thư mục tệp mã nguồn của repo GitHub công khai qua GitHub REST API (chạy 100% client-side).
 * Không giới hạn số lượng tệp; chỉ lọc thư mục build/vendor và bỏ qua tệp vượt quá 1 MB.
 */
export async function taiCayThuMucGitHub(repoInfo: ParsedGitHubRepo): Promise<LoadedGitHubTree> {
  let branch = repoInfo.branch;

  if (!branch) {
    const metaRes = await fetch(
      `https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}`,
      { headers: { Accept: 'application/vnd.github+json' } }
    );
    if (metaRes.status === 404) {
      throw new Error(
        'Không tìm thấy repo công khai này trên GitHub (hoặc repo đang ở chế độ riêng tư).'
      );
    }
    if (metaRes.status === 403) {
      throw new Error(
        'Đã chạm giới hạn lượt gọi GitHub API ẩn danh (60 lần/giờ). Bạn thử lại sau ít phút nhé.'
      );
    }
    if (!metaRes.ok) {
      throw new Error(`Lỗi GitHub API (HTTP ${metaRes.status}).`);
    }
    const metaJson = (await metaRes.json()) as { default_branch?: string };
    branch = metaJson.default_branch || 'main';
  }

  const treeRes = await fetch(
    `https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}/git/trees/${encodeURIComponent(
      branch
    )}?recursive=1`,
    { headers: { Accept: 'application/vnd.github+json' } }
  );

  if (treeRes.status === 404) {
    throw new Error(`Không tìm thấy nhánh "${branch}" trong repo ${repoInfo.owner}/${repoInfo.repo}.`);
  }
  if (treeRes.status === 403) {
    throw new Error(
      'Đã chạm giới hạn lượt gọi GitHub API ẩn danh (60 lần/giờ). Bạn thử lại sau ít phút nhé.'
    );
  }
  if (!treeRes.ok) {
    throw new Error(`Không đọc được cây thư mục nhánh "${branch}" (HTTP ${treeRes.status}).`);
  }

  const treeJson = (await treeRes.json()) as {
    truncated?: boolean;
    tree?: Array<{ path: string; type: string; size?: number }>;
  };

  const items: GitHubFileItem[] = [];
  let skippedLargeCount = 0;

  for (const node of treeJson.tree ?? []) {
    if (node.type !== 'blob') continue;
    if (IGNORED_PATH_REGEX.test(node.path)) continue;
    const lower = node.path.toLowerCase();
    if (!SUPPORTED_EXTS.some((ext) => lower.endsWith(ext))) continue;

    const size = node.size ?? 0;
    if (size > MAX_GITHUB_FILE_BYTES) {
      skippedLargeCount += 1;
      continue;
    }

    items.push({
      path: node.path,
      size,
      lang: nhanDienNgonNguTuTenFile(node.path),
    });
  }

  items.sort((a, b) => a.path.localeCompare(b.path));
  return {
    owner: repoInfo.owner,
    repo: repoInfo.repo,
    branch,
    files: items,
    skippedLargeCount,
    truncated: Boolean(treeJson.truncated),
  };
}

function mapTargetLang(lang: UniversalLang): TargetLang {
  if (lang === 'python') return 'python';
  if (lang === 'typescript') return 'typescript';
  if (lang === 'html' || lang === 'css') return 'html';
  return 'javascript';
}

/**
 * Tạo danh sách tệp GitHub dạng lazy (chỉ lưu metadata đường dẫn + dung lượng + githubMeta),
 * không tải nội dung trước để mở cả repo lớn tức thì mà không làm đơ trình duyệt.
 */
export function taoDanhSachTepGitHubLazy(
  owner: string,
  repo: string,
  branch: string,
  items: GitHubFileItem[]
): ProjectFile[] {
  const now = Date.now();
  const rootFolder = `${repo}`;
  return items.map((item, idx) => {
    const parts = item.path.split('/');
    const name = parts.pop() || item.path;
    const folder = parts.length > 0 ? `${rootFolder}/${parts.join('/')}` : rootFolder;
    const universalLang = item.lang || nhanDienNgonNguTuTenFile(name);
    return {
      id: `gh-${now}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      folder,
      content: '',
      targetLang: mapTargetLang(universalLang),
      universalLang,
      origin: 'universal',
      githubMeta: { owner, repo, branch, path: item.path },
      lazy: true,
      sizeBytes: item.size,
      updatedAt: now,
    };
  });
}

/**
 * Tải nội dung của đúng 1 tệp từ raw.githubusercontent.com khi người dùng mở tệp lazy.
 */
export async function taiMotFileGitHub(
  meta: GitHubMeta,
  signal?: AbortSignal
): Promise<string> {
  const encodedBranch = encodePathSegments(meta.branch);
  const rawUrl = `https://raw.githubusercontent.com/${meta.owner}/${meta.repo}/${encodedBranch}/${encodePathSegments(
    meta.path
  )}`;
  const res = await fetch(rawUrl, { signal });
  if (!res.ok) {
    throw new Error(`Không tải được "${meta.path}" từ GitHub (HTTP ${res.status}).`);
  }
  return res.text();
}

/**
 * Tải nội dung gốc của danh sách tệp từ raw.githubusercontent.com theo hàng đợi giới hạn đồng thời.
 * Hỗ trợ báo tiến độ, hủy giữa chừng qua AbortSignal và giữ lại các tệp đã tải thành công nếu vài tệp lỗi.
 */
export async function taiNoiDungFileGitHub(
  owner: string,
  repo: string,
  branch: string,
  paths: string[],
  options: TaiNoiDungOptions = {}
): Promise<GitHubBatchResult> {
  const total = paths.length;
  if (total === 0) {
    return { files: [], failedPaths: [], cancelled: false };
  }

  const concurrency = Math.max(1, Math.min(12, options.concurrency ?? DEFAULT_GITHUB_CONCURRENCY));
  const signal = options.signal;
  const now = Date.now();
  const rootFolder = `${repo}`;
  const encodedBranch = encodePathSegments(branch);

  const orderedFiles: Array<ProjectFile | null> = new Array(total).fill(null);
  const failedPaths: string[] = [];
  let nextIndex = 0;
  let loaded = 0;
  let failed = 0;
  let cancelled = false;

  const worker = async () => {
    while (true) {
      if (signal?.aborted) {
        cancelled = true;
        return;
      }
      const idx = nextIndex;
      nextIndex += 1;
      if (idx >= total) return;

      const filePath = paths[idx];
      const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${encodedBranch}/${encodePathSegments(
        filePath
      )}`;

      try {
        const res = await fetch(rawUrl, { signal });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const content = await res.text();
        const parts = filePath.split('/');
        const name = parts.pop() || filePath;
        const folder = parts.length > 0 ? `${rootFolder}/${parts.join('/')}` : rootFolder;
        const universalLang = nhanDienNgonNguTuTenFile(name);

        orderedFiles[idx] = {
          id: `gh-${now}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          name,
          folder,
          content,
          targetLang: mapTargetLang(universalLang),
          universalLang,
          origin: 'universal',
          githubMeta: { owner, repo, branch, path: filePath },
          updatedAt: now,
        };
      } catch (err) {
        if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
          cancelled = true;
          return;
        }
        failed += 1;
        failedPaths.push(filePath);
      } finally {
        if (!signal?.aborted) {
          loaded += 1;
          options.onProgress?.({ loaded, total, failed, currentPath: filePath });
        }
      }
    }
  };

  const workerCount = Math.min(concurrency, total);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  return {
    files: orderedFiles.filter((f): f is ProjectFile => f !== null),
    failedPaths,
    cancelled,
  };
}
