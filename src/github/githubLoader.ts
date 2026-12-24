import { nhanDienNgonNguTuTenFile } from '../transpiler/universal/universalEngine';
import type { ProjectFile, TargetLang, UniversalLang } from '../types';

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

const SUPPORTED_EXTS = [
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.ts',
  '.tsx',
  '.html',
  '.htm',
  '.py',
  '.rs',
  '.c',
  '.h',
  '.cpp',
  '.cc',
  '.cxx',
  '.hpp',
];

const IGNORED_SEGMENTS = ['node_modules/', 'dist/', 'build/', 'target/', '.git/', 'vendor/', '__pycache__/'];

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

export interface LoadedGitHubTree {
  owner: string;
  repo: string;
  branch: string;
  files: GitHubFileItem[];
}

/**
 * Đọc cây thư mục tệp mã nguồn của repo GitHub công khai qua GitHub REST API (chạy 100% client-side).
 */
export async function taiCayThuMucGitHub(repoInfo: ParsedGitHubRepo): Promise<LoadedGitHubTree> {
  let branch = repoInfo.branch;

  if (!branch) {
    const metaRes = await fetch(
      `https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}`,
      { headers: { Accept: 'application/vnd.github+json' } }
    );
    if (metaRes.status === 404) {
      throw new Error('Không tìm thấy repo công khai này trên GitHub (hoặc repo đang ở chế độ riêng tư).');
    }
    if (metaRes.status === 403) {
      throw new Error('Đã chạm giới hạn lượt gọi GitHub API ẩn danh (60 lần/giờ). Bạn thử lại sau ít phút nhé.');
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

  if (!treeRes.ok) {
    throw new Error(`Không đọc được cây thư mục nhánh "${branch}" (HTTP ${treeRes.status}).`);
  }

  const treeJson = (await treeRes.json()) as {
    tree?: Array<{ path: string; type: string; size?: number }>;
  };

  const items: GitHubFileItem[] = [];
  for (const node of treeJson.tree ?? []) {
    if (node.type !== 'blob') continue;
    const lower = node.path.toLowerCase();
    if (IGNORED_SEGMENTS.some((seg) => lower.includes(seg))) continue;
    if (!SUPPORTED_EXTS.some((ext) => lower.endsWith(ext))) continue;
    if ((node.size ?? 0) > 250_000) continue; // Bỏ qua file quá nặng (>250KB)

    items.push({
      path: node.path,
      size: node.size ?? 0,
      lang: nhanDienNgonNguTuTenFile(node.path),
    });
  }

  items.sort((a, b) => a.path.localeCompare(b.path));
  return {
    owner: repoInfo.owner,
    repo: repoInfo.repo,
    branch,
    files: items.slice(0, 120),
  };
}

function mapTargetLang(lang: UniversalLang): TargetLang {
  if (lang === 'python') return 'python';
  if (lang === 'html') return 'html';
  return 'javascript';
}

/**
 * Tải nội dung gốc của một danh sách tệp từ raw.githubusercontent.com và tạo ProjectFile universal.
 */
export async function taiNoiDungFileGitHub(
  owner: string,
  repo: string,
  branch: string,
  paths: string[]
): Promise<ProjectFile[]> {
  const now = Date.now();
  const rootFolder = `${repo}`;

  const results = await Promise.all(
    paths.map(async (filePath) => {
      const encodedPath = filePath
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/');
      const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(
        branch
      )}/${encodedPath}`;
      const res = await fetch(rawUrl);
      if (!res.ok) {
        throw new Error(`Không tải được tệp ${filePath} (HTTP ${res.status}).`);
      }
      const content = await res.text();
      const parts = filePath.split('/');
      const name = parts.pop() || filePath;
      const folder = parts.length > 0 ? `${rootFolder}/${parts.join('/')}` : rootFolder;
      const universalLang = nhanDienNgonNguTuTenFile(name);

      const file: ProjectFile = {
        id: `gh-${now}-${Math.random().toString(36).slice(2, 7)}`,
        name,
        folder,
        content,
        targetLang: mapTargetLang(universalLang),
        universalLang,
        origin: 'universal',
        githubMeta: { owner, repo, branch, path: filePath },
        updatedAt: now,
      };
      return file;
    })
  );

  return results;
}
