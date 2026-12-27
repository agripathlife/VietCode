import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseGitHubUrl,
  taiCayThuMucGitHub,
  taiNoiDungFileGitHub,
  taoDanhSachTepGitHubLazy,
} from './githubLoader';

test('parseGitHubUrl tách đúng owner, repo và nhánh chứa dấu /', () => {
  assert.deepEqual(parseGitHubUrl('torvalds/linux'), { owner: 'torvalds', repo: 'linux' });
  assert.deepEqual(parseGitHubUrl('https://github.com/vietcode/demo.git'), {
    owner: 'vietcode',
    repo: 'demo',
    branch: undefined,
  });
  assert.deepEqual(parseGitHubUrl('https://github.com/vietcode/demo/tree/feat/ui-moi'), {
    owner: 'vietcode',
    repo: 'demo',
    branch: 'feat/ui-moi',
  });
  assert.equal(parseGitHubUrl('https://example.com/owner/repo'), null);
});

test('taiCayThuMucGitHub không cắt 120 tệp, nhận .css, giữ thư mục rebuild và báo tệp > 1MB', async () => {
  const originalFetch = globalThis.fetch;
  try {
    const fakeTree: Array<{ path: string; type: string; size?: number }> = [];
    for (let i = 0; i < 150; i += 1) {
      fakeTree.push({ path: `src/file_${i}.ts`, type: 'blob', size: 1024 });
    }
    fakeTree.push({ path: 'src/styles/main.css', type: 'blob', size: 2048 });
    fakeTree.push({ path: 'src/rebuild/helper.js', type: 'blob', size: 512 });
    fakeTree.push({ path: 'node_modules/pkg/index.js', type: 'blob', size: 512 });
    fakeTree.push({ path: 'dist/bundle.js', type: 'blob', size: 512 });
    fakeTree.push({ path: 'src/huge.js', type: 'blob', size: 1_500_000 });

    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith('/repos/acme/big-repo')) {
        return new Response(JSON.stringify({ default_branch: 'main' }), { status: 200 });
      }
      return new Response(JSON.stringify({ truncated: true, tree: fakeTree }), { status: 200 });
    }) as typeof fetch;

    const result = await taiCayThuMucGitHub({ owner: 'acme', repo: 'big-repo' });
    assert.equal(result.branch, 'main');
    assert.equal(result.truncated, true);
    assert.equal(result.skippedLargeCount, 1);
    // 150 file .ts + 1 .css + 1 rebuild/helper.js = 152 (không bị cắt ở 120)
    assert.equal(result.files.length, 152);
    assert.ok(result.files.some((f) => f.path === 'src/styles/main.css'));
    assert.ok(result.files.some((f) => f.path === 'src/rebuild/helper.js'));
    assert.ok(!result.files.some((f) => f.path.startsWith('node_modules/')));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('taiNoiDungFileGitHub giới hạn đồng thời, báo tiến độ và chịu lỗi từng tệp', async () => {
  const originalFetch = globalThis.fetch;
  try {
    let active = 0;
    let peak = 0;
    const progressEvents: number[] = [];

    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input);
      active += 1;
      if (active > peak) peak = active;
      await new Promise((r) => setTimeout(r, 15));
      active -= 1;

      if (url.includes('broken.ts')) {
        return new Response('not found', { status: 404 });
      }
      return new Response(`// content of ${url}`, { status: 200 });
    }) as typeof fetch;

    const paths = Array.from({ length: 10 }, (_, i) =>
      i === 4 ? 'src/broken.ts' : `src/mod_${i}.ts`
    );

    const res = await taiNoiDungFileGitHub('acme', 'big-repo', 'feat/all', paths, {
      concurrency: 3,
      onProgress: (p) => progressEvents.push(p.loaded),
    });

    assert.equal(res.cancelled, false);
    assert.equal(res.files.length, 9);
    assert.deepEqual(res.failedPaths, ['src/broken.ts']);
    assert.ok(peak <= 3, `Số request song song vượt giới hạn: ${peak}`);
    assert.equal(progressEvents.length, 10);
    assert.equal(progressEvents[progressEvents.length - 1], 10);
    assert.equal(res.files[0].folder, 'big-repo/src');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('taiNoiDungFileGitHub dừng gọn khi AbortSignal được kích hoạt', async () => {
  const originalFetch = globalThis.fetch;
  try {
    const controller = new AbortController();
    globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, 40);
        init?.signal?.addEventListener('abort', () => {
          clearTimeout(timer);
          const err = new Error('Aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
      return new Response('ok', { status: 200 });
    }) as typeof fetch;

    const paths = Array.from({ length: 8 }, (_, i) => `src/f_${i}.js`);
    setTimeout(() => controller.abort(), 10);

    const res = await taiNoiDungFileGitHub('acme', 'repo', 'main', paths, {
      concurrency: 2,
      signal: controller.signal,
    });
    assert.equal(res.cancelled, true);
    assert.ok(res.files.length < paths.length);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('taoDanhSachTepGitHubLazy tạo metadata đầy đủ mà không cần tải nội dung trước', () => {
  const lazyFiles = taoDanhSachTepGitHubLazy('acme', 'seek2mp4', 'main', [
    { path: 'src/convert.py', size: 4096, lang: 'python' },
    { path: 'arduino/ctrl.ino', size: 1024, lang: 'cpp' },
  ]);
  assert.equal(lazyFiles.length, 2);
  assert.equal(lazyFiles[0].lazy, true);
  assert.equal(lazyFiles[0].content, '');
  assert.equal(lazyFiles[0].sizeBytes, 4096);
  assert.equal(lazyFiles[0].folder, 'seek2mp4/src');
  assert.deepEqual(lazyFiles[0].githubMeta, {
    owner: 'acme',
    repo: 'seek2mp4',
    branch: 'main',
    path: 'src/convert.py',
  });
  assert.equal(lazyFiles[1].universalLang, 'cpp');
});
