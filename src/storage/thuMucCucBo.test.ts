import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bamNoiDungCucBo,
  chuanHoaDuongDanTuongDoi,
  chuyenDoiDeLuuRaDia,
  doiTenTepTrenDia,
  ghepDuongDanTuongDoi,
  ghiTepVaoDia,
  GIOI_HAN_BYTE_TEP_CUC_BO,
  KhoHandleTep,
  khopQuyTacGitignore,
  laNoiDungNhiPhan,
  nenBoQuaTepCucBo,
  nenBoQuaThuMucCucBo,
  phanTichLoiQuyenTruyCap,
  phanTichQuyTacGitignore,
  quetThuMucCucBo,
  tachThuMucVaTenTep,
  taoHoacLayHandleTep,
  taoProjectFileTuTepCucBo,
  tinhTapTepChuaLuu,
  xoaTepTrenDia,
  type TepCucBoDirHandle,
  type TepCucBoFileHandle,
  type TepCucBoHandle,
} from './thuMucCucBo';
import { chuyenSangTiengViet } from '../transpiler/universal/universalEngine';

function taoMockFileHandle(
  name: string,
  content: string | Uint8Array,
  options: {
    size?: number;
    lastModified?: number;
    queryState?: PermissionState;
    requestState?: PermissionState;
    throwOnRead?: Error;
    onWrite?: (data: string | Uint8Array) => void;
    onClose?: () => void;
  } = {}
): TepCucBoFileHandle {
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content;
  return {
    kind: 'file',
    name,
    async getFile() {
      if (options.throwOnRead) throw options.throwOnRead;
      return {
        size: options.size ?? bytes.byteLength,
        lastModified: options.lastModified ?? 1700000000000,
        async arrayBuffer() {
          return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
        },
      };
    },
    async createWritable() {
      return {
        async write(data) {
          options.onWrite?.(data);
        },
        async close() {
          options.onClose?.();
        },
      };
    },
    queryPermission: options.queryState
      ? async () => options.queryState!
      : undefined,
    requestPermission: options.requestState
      ? async () => options.requestState!
      : undefined,
  };
}

function taoMockDirHandle(name: string, entries: TepCucBoHandle[]): TepCucBoDirHandle {
  return {
    kind: 'directory',
    name,
    async *values() {
      for (const entry of entries) {
        yield entry;
      }
    },
    async getDirectoryHandle(childName: string, opts?: { create?: boolean }) {
      const existing = entries.find(
        (e): e is TepCucBoDirHandle => e.kind === 'directory' && e.name === childName
      );
      if (existing) return existing;
      if (!opts?.create) {
        const err = new Error('Not found');
        err.name = 'NotFoundError';
        throw err;
      }
      const created = taoMockDirHandle(childName, []);
      entries.push(created);
      return created;
    },
    async getFileHandle(childName: string, opts?: { create?: boolean }) {
      const existing = entries.find(
        (e): e is TepCucBoFileHandle => e.kind === 'file' && e.name === childName
      );
      if (existing) return existing;
      if (!opts?.create) {
        const err = new Error('Not found');
        err.name = 'NotFoundError';
        throw err;
      }
      const created = taoMockFileHandle(childName, '');
      entries.push(created);
      return created;
    },
    async removeEntry(childName: string) {
      const idx = entries.findIndex((e) => e.name === childName);
      if (idx < 0) {
        const err = new Error('Not found');
        err.name = 'NotFoundError';
        throw err;
      }
      entries.splice(idx, 1);
    },
  };
}

test('nenBoQuaThuMucCucBo bỏ qua đúng các thư mục nặng mặc định', () => {
  for (const dir of [
    'node_modules',
    '.git',
    'dist',
    'build',
    '.next',
    'target',
    '__pycache__',
    'NODE_MODULES',
    '  .Git  ',
    '',
  ]) {
    assert.equal(nenBoQuaThuMucCucBo(dir), true, `Đáng lẽ phải bỏ qua: ${dir}`);
  }
  for (const dir of ['src', 'components', 'da_ngon_ngu', 'utils', 'tests']) {
    assert.equal(nenBoQuaThuMucCucBo(dir), false, `Không được bỏ qua: ${dir}`);
  }
});

test('nenBoQuaTepCucBo và laNoiDungNhiPhan lọc tệp rác, nhị phân và tệp quá lớn', () => {
  assert.deepEqual(nenBoQuaTepCucBo('.DS_Store', 100), { skip: true, reason: 'system' });
  assert.deepEqual(nenBoQuaTepCucBo('Thumbs.db', 100), { skip: true, reason: 'system' });
  assert.deepEqual(nenBoQuaTepCucBo('anh.PNG', 500), { skip: true, reason: 'binary' });
  assert.deepEqual(nenBoQuaTepCucBo('module.wasm', 500), { skip: true, reason: 'binary' });
  assert.deepEqual(nenBoQuaTepCucBo('archive.zip', 500), { skip: true, reason: 'binary' });
  assert.deepEqual(nenBoQuaTepCucBo('big.ts', GIOI_HAN_BYTE_TEP_CUC_BO + 1), {
    skip: true,
    reason: 'too_large',
  });
  assert.deepEqual(nenBoQuaTepCucBo('main.ts', 1024), { skip: false });
  assert.deepEqual(nenBoQuaTepCucBo('chao.py.vn', 512), { skip: false });

  assert.equal(laNoiDungNhiPhan(new Uint8Array([0x89, 0x50, 0x00, 0x47])), true);
  assert.equal(laNoiDungNhiPhan(new TextEncoder().encode('xin chào Việt Nam!')), false);
});

test('chuanHoaDuongDanTuongDoi, tachThuMucVaTenTep và ghepDuongDanTuongDoi xử lý an toàn', () => {
  assert.equal(chuanHoaDuongDanTuongDoi('./src\\components//App.tsx'), 'src/components/App.tsx');
  assert.equal(chuanHoaDuongDanTuongDoi('/src/main.ts/'), 'src/main.ts');
  assert.equal(chuanHoaDuongDanTuongDoi('../bi-mat.env'), '');
  assert.equal(chuanHoaDuongDanTuongDoi('src/../../etc/passwd'), '');

  assert.deepEqual(tachThuMucVaTenTep('src/utils/ham.ts'), {
    folder: 'src/utils',
    name: 'ham.ts',
  });
  assert.deepEqual(tachThuMucVaTenTep('README.md'), { folder: '', name: 'README.md' });
  assert.equal(ghepDuongDanTuongDoi('src/utils', 'ham.ts'), 'src/utils/ham.ts');
  assert.equal(ghepDuongDanTuongDoi('', 'index.html'), 'index.html');
});

test('KhoHandleTep ánh xạ, đổi tên, thay thế và chặn đường dẫn vượt cấp', () => {
  const store = new KhoHandleTep();
  const h1 = taoMockFileHandle('app.ts', 'export const a = 1;');
  const h2 = taoMockFileHandle('style.css', 'body {}');

  assert.equal(store.set('../secret.ts', h1), false);
  assert.equal(store.set('./src\\app.ts', h1), true);
  assert.equal(store.has('src/app.ts'), true);
  assert.equal(store.get('src/app.ts'), h1);
  assert.equal(store.size, 1);

  assert.equal(store.renamePath('src/app.ts', 'src/main.ts'), true);
  assert.equal(store.has('src/app.ts'), false);
  assert.equal(store.get('src/main.ts'), h1);
  assert.equal(store.renamePath('src/main.ts', '../bad.ts'), false);
  assert.equal(store.has('src/main.ts'), true);

  store.replaceAll(new Map([['styles/main.css', h2]]));
  assert.deepEqual(store.paths(), ['styles/main.css']);
  assert.equal(store.delete('styles/main.css'), true);
  assert.equal(store.size, 0);

  store.set('a.ts', h1);
  store.clear();
  assert.equal(store.size, 0);
});

test('taoProjectFileTuTepCucBo phân loại đúng .vn, mã nguồn song ánh và văn bản thuần', () => {
  const vnFile = taoProjectFileTuTepCucBo('bai_1/xin_chao.py.vn', 'in("chào")');
  assert.equal(vnFile.origin, 'vn');
  assert.equal(vnFile.targetLang, 'python');
  assert.equal(vnFile.folder, 'bai_1');
  assert.equal(vnFile.localPath, 'bai_1/xin_chao.py.vn');

  const ktFile = taoProjectFileTuTepCucBo('shared/App.kt', 'fun main() {}', 123, 'id-cu');
  assert.equal(ktFile.id, 'id-cu');
  assert.equal(ktFile.origin, 'universal');
  assert.equal(ktFile.universalLang, 'kotlin');
  assert.equal(ktFile.localPath, 'shared/App.kt');

  const sqlFile = taoProjectFileTuTepCucBo('db/init.sql', 'SELECT 1;');
  assert.equal(sqlFile.origin, 'universal');
  assert.equal(sqlFile.universalLang, 'sql');

  const jsonFile = taoProjectFileTuTepCucBo('package.json', '{"name":"demo"}');
  assert.equal(jsonFile.origin, 'universal');
  assert.equal(jsonFile.universalLang, undefined);
});

test('chuyenDoiDeLuuRaDia tự chuyển từ chế độ Tiếng Việt về mã gốc chuẩn', () => {
  const goc = 'export function add(a: number, b: number) { return a + b; }';
  const file = taoProjectFileTuTepCucBo('src/math.ts', goc);
  const banViet = chuyenSangTiengViet(goc, 'typescript').code;

  const daChuyen = chuyenDoiDeLuuRaDia(file, banViet, 'vi');
  assert.equal(daChuyen, goc);

  const giuNguyenGoc = chuyenDoiDeLuuRaDia(file, 'const x = 42;', 'goc');
  assert.equal(giuNguyenGoc, 'const x = 42;');

  const jsonFile = taoProjectFileTuTepCucBo('data.json', '{"function": "giữ nguyên"}');
  assert.equal(
    chuyenDoiDeLuuRaDia(jsonFile, '{"function": "giữ nguyên"}', 'vi'),
    '{"function": "giữ nguyên"}'
  );

  const vnFile = taoProjectFileTuTepCucBo('demo.js.vn', 'hàm chào() {}');
  assert.equal(chuyenDoiDeLuuRaDia(vnFile, 'hàm chào() {}', 'vi'), 'hàm chào() {}');
});

test('tinhTapTepChuaLuu đánh dấu chính xác tệp đã sửa và xóa cờ khi lưu xong', () => {
  const f1 = taoProjectFileTuTepCucBo('src/a.ts', 'const a = 1;');
  const f2 = taoProjectFileTuTepCucBo('src/b.ts', 'const b = 2;');
  const unlinked = {
    id: 'local-only',
    name: 'nhap.ts',
    folder: '',
    content: 'const c = 3;',
    targetLang: 'javascript' as const,
    origin: 'universal' as const,
    updatedAt: 1,
  };

  const signatures = new Map<string, string>([
    [f1.id, bamNoiDungCucBo('const a = 1;')],
    [f2.id, bamNoiDungCucBo('const b = 999;')],
  ]);

  const dirty = tinhTapTepChuaLuu([f1, f2, unlinked], signatures);
  assert.equal(dirty.has(f1.id), false);
  assert.equal(dirty.has(f2.id), true);
  assert.equal(dirty.has(unlinked.id), false);

  signatures.set(f2.id, bamNoiDungCucBo(f2.content));
  assert.equal(tinhTapTepChuaLuu([f1, f2, unlinked], signatures).size, 0);
});

test('quetThuMucCucBo quét đệ quy, bỏ qua thư mục nặng/nhị phân/lớn và giữ ID cũ khi đồng bộ', async () => {
  const root = taoMockDirHandle('du-an-cua-toi', [
    taoMockDirHandle('node_modules', [taoMockFileHandle('pkg.js', 'module.exports = 1;')]),
    taoMockDirHandle('.git', [taoMockFileHandle('HEAD', 'ref: refs/heads/main')]),
    taoMockDirHandle('__pycache__', [taoMockFileHandle('cache.pyc', 'abc')]),
    taoMockFileHandle('.DS_Store', 'junk'),
    taoMockFileHandle('logo.png', new Uint8Array([0x89, 0x50, 0x4e, 0x47])),
    taoMockFileHandle('huge.txt', 'x', { size: GIOI_HAN_BYTE_TEP_CUC_BO + 10 }),
    taoMockFileHandle('binary.dat', new Uint8Array([1, 2, 0, 4])),
    taoMockDirHandle('src', [
      taoMockFileHandle('main.ts', 'export const x = 1;'),
      taoMockFileHandle('loi.ts', 'skip me', {
        throwOnRead: Object.assign(new Error('denied'), { name: 'NotAllowedError' }),
      }),
    ]),
    taoMockFileHandle('README.md', '# Xin chào'),
  ]);

  const existingIds = new Map([['src/main.ts', 'kept-id-1']]);
  const res = await quetThuMucCucBo(root, { existingIdsByPath: existingIds });

  assert.equal(res.folderName, 'du-an-cua-toi');
  assert.equal(res.skippedDirs, 3);
  assert.equal(res.skippedSystem, 1);
  assert.equal(res.skippedBinary, 2); // logo.png + binary.dat
  assert.equal(res.skippedTooLarge, 1);
  assert.equal(res.truncated, false);
  assert.equal(res.warnings.length, 1);
  assert.match(res.warnings[0], /src\/loi\.ts/);

  assert.deepEqual(
    res.files.map((f) => f.localPath),
    ['README.md', 'src/main.ts']
  );
  assert.equal(res.files.find((f) => f.localPath === 'src/main.ts')?.id, 'kept-id-1');
  assert.equal(res.handleMap.has('src/main.ts'), true);
  assert.equal(res.handleMap.has('README.md'), true);
});

test('quetThuMucCucBo giới hạn số tệp tối đa để bảo vệ trình duyệt', async () => {
  const root = taoMockDirHandle('big', [
    taoMockFileHandle('a.ts', '1'),
    taoMockFileHandle('b.ts', '2'),
    taoMockFileHandle('c.ts', '3'),
  ]);
  const res = await quetThuMucCucBo(root, { maxFiles: 2 });
  assert.equal(res.files.length, 2);
  assert.equal(res.truncated, true);
  assert.equal(res.warnings.length, 1);
});

test('ghiTepVaoDia xin quyền readwrite và ghi đè nội dung trực tiếp', async () => {
  let written: string | Uint8Array = '';
  let closed = false;
  const writableHandle = taoMockFileHandle('index.ts', 'old', {
    queryState: 'prompt',
    requestState: 'granted',
    onWrite: (data) => {
      written = data;
    },
    onClose: () => {
      closed = true;
    },
  });

  await ghiTepVaoDia(writableHandle, 'const ok = true;');
  assert.equal(written, 'const ok = true;');
  assert.equal(closed, true);

  const deniedHandle = taoMockFileHandle('locked.ts', 'old', {
    queryState: 'prompt',
    requestState: 'denied',
  });
  await assert.rejects(
    () => ghiTepVaoDia(deniedHandle, 'nope'),
    (err: unknown) => err instanceof Error && err.name === 'NotAllowedError'
  );
});

test('taoHoacLayHandleTep tự tạo thư mục con và từ chối đường dẫn không hợp lệ', async () => {
  const root = taoMockDirHandle('workspace', []);
  const handle = await taoHoacLayHandleTep(root, 'src/moi/bai_tap.ts');
  assert.equal(handle.name, 'bai_tap.ts');

  await assert.rejects(() => taoHoacLayHandleTep(root, '../ngoai.ts'));
});

test('phanTichLoiQuyenTruyCap trả về mã và thông báo tiếng Việt rõ ràng', () => {
  assert.equal(
    phanTichLoiQuyenTruyCap(Object.assign(new Error('abort'), { name: 'AbortError' })).code,
    'cancelled'
  );
  assert.equal(
    phanTichLoiQuyenTruyCap(Object.assign(new Error('denied'), { name: 'NotAllowedError' })).code,
    'permission_denied'
  );
  assert.equal(
    phanTichLoiQuyenTruyCap(Object.assign(new Error('sec'), { name: 'SecurityError' })).code,
    'permission_denied'
  );
  assert.equal(
    phanTichLoiQuyenTruyCap(Object.assign(new Error('missing'), { name: 'NotFoundError' })).code,
    'not_found'
  );
  const notSupported = phanTichLoiQuyenTruyCap(
    Object.assign(new Error('window.showDirectoryPicker is not a function'), { name: 'TypeError' })
  );
  assert.equal(notSupported.code, 'not_supported');
  assert.match(notSupported.message, /Tải tệp \/ ZIP/);

  assert.equal(phanTichLoiQuyenTruyCap(new Error('lỗi lạ')).code, 'unknown');
});

test('taoProjectFileTuTepCucBo nhận diện Arduino .ino/.pde là C++', () => {
  const ino = taoProjectFileTuTepCucBo('arduino/blink.ino', 'void setup() {}');
  assert.equal(ino.origin, 'universal');
  assert.equal(ino.universalLang, 'cpp');
  assert.equal(ino.targetLang, 'cpp');

  const pde = taoProjectFileTuTepCucBo('sketch.pde', 'void loop() {}');
  assert.equal(pde.universalLang, 'cpp');
  assert.equal(pde.targetLang, 'cpp');
});

test('phanTichQuyTacGitignore và khopQuyTacGitignore xử lý comment, thư mục, glob, neo gốc và phủ định', () => {
  const rules = phanTichQuyTacGitignore(`
    # Bỏ qua log và thư mục tạm
    *.log
    !keep.log
    logs/
    /secret.env
  `);

  assert.equal(khopQuyTacGitignore('debug.log', false, rules), true);
  assert.equal(khopQuyTacGitignore('src/debug.log', false, rules), true);
  assert.equal(khopQuyTacGitignore('keep.log', false, rules), false);
  assert.equal(khopQuyTacGitignore('logs', true, rules), true);
  assert.equal(khopQuyTacGitignore('logs/error.txt', false, rules), true);
  assert.equal(khopQuyTacGitignore('secret.env', false, rules), true);
  assert.equal(khopQuyTacGitignore('src/secret.env', false, rules), false);
  assert.equal(khopQuyTacGitignore('src/main.ts', false, rules), false);
});

test('quetThuMucCucBo tôn trọng .gitignore ở thư mục gốc nhưng vẫn giữ tệp .gitignore', async () => {
  const root = taoMockDirHandle('arduino-app', [
    taoMockFileHandle('.gitignore', '*.log\n!keep.log\ntmp_out/\n'),
    taoMockFileHandle('trace.log', 'skip'),
    taoMockFileHandle('keep.log', 'keep me'),
    taoMockDirHandle('tmp_out', [taoMockFileHandle('out.bin', 'skip')]),
    taoMockFileHandle('blink.ino', 'void setup() {}'),
  ]);

  const res = await quetThuMucCucBo(root);
  assert.deepEqual(
    res.files.map((f) => f.localPath),
    ['.gitignore', 'blink.ino', 'keep.log']
  );
  assert.equal(res.skippedDirs, 1);
  assert.equal(res.skippedSystem, 1);
});

test('doiTenTepTrenDia và xoaTepTrenDia đồng bộ trực tiếp trên handle giả lập và chặn vượt cấp', async () => {
  const writtenMap = new Map<string, string>();
  const makeDir = (name: string, entries: TepCucBoHandle[]): TepCucBoDirHandle => ({
    kind: 'directory',
    name,
    async *values() {
      for (const e of entries) yield e;
    },
    async getDirectoryHandle(childName: string, opts?: { create?: boolean }) {
      const found = entries.find(
        (e): e is TepCucBoDirHandle => e.kind === 'directory' && e.name === childName
      );
      if (found) return found;
      if (!opts?.create) throw Object.assign(new Error('missing'), { name: 'NotFoundError' });
      const created = makeDir(childName, []);
      entries.push(created);
      return created;
    },
    async getFileHandle(childName: string, opts?: { create?: boolean }) {
      const found = entries.find(
        (e): e is TepCucBoFileHandle => e.kind === 'file' && e.name === childName
      );
      if (found) return found;
      if (!opts?.create) throw Object.assign(new Error('missing'), { name: 'NotFoundError' });
      const created = taoMockFileHandle(childName, '', {
        onWrite: (d) => writtenMap.set(childName, String(d)),
      });
      entries.push(created);
      return created;
    },
    async removeEntry(childName: string) {
      const idx = entries.findIndex((e) => e.name === childName);
      if (idx < 0) throw Object.assign(new Error('missing'), { name: 'NotFoundError' });
      entries.splice(idx, 1);
    },
  });

  const srcEntries: TepCucBoHandle[] = [taoMockFileHandle('old.ino', 'void setup() {}')];
  const root = makeDir('workspace', [makeDir('src', srcEntries)]);

  const renamed = await doiTenTepTrenDia(root, 'src/old.ino', 'src/new.ino');
  assert.equal(renamed.name, 'new.ino');
  assert.equal(writtenMap.get('new.ino'), 'void setup() {}');
  assert.deepEqual(
    srcEntries.map((e) => e.name),
    ['new.ino']
  );

  await xoaTepTrenDia(root, 'src/new.ino');
  assert.equal(srcEntries.length, 0);

  await assert.rejects(() => xoaTepTrenDia(root, '../ngoai.txt'));
  await assert.rejects(() => doiTenTepTrenDia(root, 'src/a.ts', '../ngoai.ts'));
});

test('quetThuMucCucBo(lazy: true) chỉ lập chỉ mục metadata, không đọc nội dung và không báo dirty nhầm', async () => {
  let readCount = 0;
  const lazyFile: TepCucBoFileHandle = {
    kind: 'file',
    name: 'app.ts',
    async getFile() {
      return {
        size: 1234,
        lastModified: 1000,
        async arrayBuffer() {
          readCount += 1;
          return new TextEncoder().encode('export const x = 1;').buffer;
        },
      };
    },
    async createWritable() {
      return { async write() {}, async close() {} };
    },
  };
  const root = taoMockDirHandle('repo-lon', [taoMockDirHandle('src', [lazyFile])]);

  const res = await quetThuMucCucBo(root, { lazy: true });
  assert.equal(readCount, 0, 'Không được đọc arrayBuffer của tệp khi quét chế độ lazy');
  assert.equal(res.files.length, 1);
  assert.equal(res.files[0].lazy, true);
  assert.equal(res.files[0].content, '');
  assert.equal(res.files[0].sizeBytes, 1234);
  assert.equal(res.handleMap.has('src/app.ts'), true);

  // Tệp lazy chưa tải không bao giờ được đánh dấu là chưa lưu (dirty)
  const dirty = tinhTapTepChuaLuu(res.files, new Map());
  assert.equal(dirty.size, 0);
});
