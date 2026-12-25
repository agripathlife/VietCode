import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chuanHoaDuongDanTep,
  getPlatformAdapter,
  ghepDuongDanGocVaTuongDoi,
  laDuongDanTuyetDoiHopLe,
  layTenThuMucTuDuongDan,
  phatHienRuntimeTauri,
  tachDuongDanCwd,
  taoTauriAdapter,
  taoWebAdapter,
  type TauriInvokeFn,
  type TauriListenFn,
} from './index';

test('phatHienRuntimeTauri và getPlatformAdapter nhận diện đúng runtime web và Tauri', () => {
  assert.equal(phatHienRuntimeTauri({}), false);
  assert.equal(phatHienRuntimeTauri(null), false);
  assert.equal(phatHienRuntimeTauri({ __TAURI_INTERNALS__: {} }), true);
  assert.equal(phatHienRuntimeTauri({ __TAURI__: {} }), true);

  // Trong môi trường Node / trình duyệt thường phải fallback về webAdapter
  assert.equal(getPlatformAdapter({}).kind, 'web');
  assert.equal(getPlatformAdapter({}).isDesktop(), false);
  assert.equal(getPlatformAdapter({}).supportsPty(), false);
  assert.equal(getPlatformAdapter({ __TAURI_INTERNALS__: {} }).kind, 'tauri');
});

test('chuanHoaDuongDanTep và laDuongDanTuyetDoiHopLe chặn đường dẫn vượt cấp và đường dẫn không an toàn', () => {
  assert.equal(chuanHoaDuongDanTep('./src\\app.ts'), 'src/app.ts');
  assert.equal(chuanHoaDuongDanTep('../secret.env'), '');
  assert.equal(chuanHoaDuongDanTep('src/../../etc/passwd'), '');
  assert.equal(chuanHoaDuongDanTep('/etc/passwd'), '');
  assert.equal(chuanHoaDuongDanTep('C:\\Windows\\System32\\cmd.exe'), '');
  assert.equal(chuanHoaDuongDanTep('src/bad\0.ts'), '');

  assert.equal(laDuongDanTuyetDoiHopLe('/home/minh/du-an'), true);
  assert.equal(laDuongDanTuyetDoiHopLe('C:\\Projects\\vietcode'), true);
  assert.equal(laDuongDanTuyetDoiHopLe('relative/path'), false);
  assert.equal(laDuongDanTuyetDoiHopLe('/bad\0/path'), false);
});

test('layTenThuMucTuDuongDan, ghepDuongDanGocVaTuongDoi và tachDuongDanCwd xử lý cả POSIX lẫn Windows', () => {
  assert.equal(layTenThuMucTuDuongDan('/home/minh/vietcode-demo/'), 'vietcode-demo');
  assert.equal(layTenThuMucTuDuongDan('C:\\Users\\Minh\\du-an-rust\\'), 'du-an-rust');

  assert.equal(
    ghepDuongDanGocVaTuongDoi('/home/minh/demo/', 'src/main.rs'),
    '/home/minh/demo/src/main.rs'
  );
  assert.equal(
    ghepDuongDanGocVaTuongDoi('C:\\Demo', 'src/main.rs'),
    'C:\\Demo\\src\\main.rs'
  );
  assert.equal(ghepDuongDanGocVaTuongDoi('/home/minh/demo', '../escape.rs'), '');

  assert.equal(tachDuongDanCwd('/home/minh/demo', null), '/home/minh/demo');
  assert.equal(tachDuongDanCwd('/home/minh/demo', 'src/utils'), '/home/minh/demo/src/utils');
  assert.equal(tachDuongDanCwd('/home/minh/demo', '../ngoai'), '/home/minh/demo');
  assert.equal(tachDuongDanCwd(null, 'src'), undefined);
});

test('webAdapter giữ fallback an toàn trên web và từ chối mở PTY với thông báo rõ ràng', async () => {
  const adapter = taoWebAdapter();
  assert.equal(adapter.kind, 'web');
  assert.equal(adapter.isDesktop(), false);
  assert.equal(adapter.supportsPty(), false);
  assert.equal(adapter.getCurrentDirectory(), null);
  assert.equal(await adapter.syncDirectory(), null);

  await assert.rejects(() => adapter.readFile('../bi-mat.txt'), /không hợp lệ/i);
  await assert.rejects(() => adapter.writeFile('a.ts', 'x'), /Chưa gắn thư mục/);
  await assert.rejects(() => adapter.spawnPty(), /Tauri v2/);
  await assert.rejects(() => adapter.writePty('s1', 'ls\n'), /Tauri v2/);
  await assert.rejects(() => adapter.resizePty('s1', 80, 24), /Tauri v2/);
  await assert.rejects(() => adapter.closePty('s1'), /Tauri v2/);
});

test('tauriAdapter mở/đọc/ghi/đồng bộ thư mục và chặn đường dẫn vượt cấp', async () => {
  const calls: Array<{ cmd: string; args?: Record<string, unknown> }> = [];
  let scanCount = 0;

  const mockInvoke: TauriInvokeFn = async <T>(cmd: string, args?: Record<string, unknown>) => {
    calls.push({ cmd, args });
    if (cmd === 'fs_open_directory') return '/workspace/du-an' as T;
    if (cmd === 'fs_scan_directory') {
      scanCount += 1;
      return {
        rootPath: '/workspace/du-an',
        folderName: 'du-an',
        entries:
          scanCount === 1
            ? [
                { relativePath: 'src/main.rs', content: 'fn main() {}', lastModified: 100 },
                { relativePath: 'README.md', content: '# Demo', lastModified: 101 },
              ]
            : [
                { relativePath: 'src/main.rs', content: 'fn main() { println!("ok"); }', lastModified: 200 },
                { relativePath: 'src/moi.py', content: 'print(1)', lastModified: 201 },
              ],
        skippedDirs: 2,
        skippedBinary: 1,
        skippedTooLarge: 0,
        skippedSystem: 0,
        truncated: false,
        warnings: [],
      } as T;
    }
    if (cmd === 'fs_read_file') return 'fn main() {}' as T;
    if (cmd === 'fs_write_file') return undefined as T;
    if (cmd === 'fs_delete_file') return undefined as T;
    if (cmd === 'fs_rename_file') return undefined as T;
    throw new Error(`Unexpected command: ${cmd}`);
  };

  const mockListen: TauriListenFn = async () => () => {};
  const adapter = taoTauriAdapter({
    invoke: mockInvoke,
    listen: mockListen,
    isTauriRuntime: () => true,
  });

  assert.equal(adapter.isDesktop(), true);
  assert.equal(adapter.supportsPty(), true);

  const opened = await adapter.openDirectory();
  assert.ok(opened);
  assert.equal(opened.rootPath, '/workspace/du-an');
  assert.equal(opened.folderName, 'du-an');
  assert.equal(opened.files.length, 2);
  assert.equal(opened.files.find((f) => f.localPath === 'src/main.rs')?.universalLang, 'rust');
  assert.deepEqual(adapter.getCurrentDirectory(), {
    folderName: 'du-an',
    rootPath: '/workspace/du-an',
  });

  assert.equal(await adapter.readFile('src/main.rs'), 'fn main() {}');
  await adapter.writeFile('src/main.rs', 'fn main() { println!("hi"); }');
  await assert.rejects(() => adapter.readFile('../etc/passwd'), /không hợp lệ/i);
  await assert.rejects(() => adapter.writeFile('../../evil.sh', 'echo x'), /không hợp lệ/i);
  await assert.rejects(() => adapter.deleteFile('../secret.env'), /không hợp lệ/i);
  await assert.rejects(() => adapter.renameFile('src/main.rs', '../evil.rs'), /không hợp lệ/i);

  const synced = await adapter.syncDirectory(new Map([['src/main.rs', 'kept-rust-id']]));
  assert.ok(synced);
  assert.equal(synced.addedCount, 1);
  assert.equal(synced.removedCount, 1);
  assert.equal(synced.files.find((f) => f.localPath === 'src/main.rs')?.id, 'kept-rust-id');

  await adapter.renameFile('src/moi.py', 'src/doi_ten.py');
  await adapter.deleteFile('src/doi_ten.py');

  const writeCall = calls.find((c) => c.cmd === 'fs_write_file');
  assert.deepEqual(writeCall?.args, {
    rootPath: '/workspace/du-an',
    relativePath: 'src/main.rs',
    content: 'fn main() { println!("hi"); }',
  });
  const renameCall = calls.find((c) => c.cmd === 'fs_rename_file');
  assert.deepEqual(renameCall?.args, {
    rootPath: '/workspace/du-an',
    oldRelativePath: 'src/moi.py',
    newRelativePath: 'src/doi_ten.py',
  });
  const deleteCall = calls.find((c) => c.cmd === 'fs_delete_file');
  assert.deepEqual(deleteCall?.args, {
    rootPath: '/workspace/du-an',
    relativePath: 'src/doi_ten.py',
  });

  adapter.disconnectDirectory();
  assert.equal(adapter.getCurrentDirectory(), null);
});

test('tauriAdapter quản lý vòng đời PTY đúng theo session_id và hủy listener khi đóng', async () => {
  const calls: Array<{ cmd: string; args?: Record<string, unknown> }> = [];
  const listeners = new Map<string, Array<(event: { payload: unknown }) => void>>();
  let unlistenCount = 0;

  const mockInvoke: TauriInvokeFn = async <T>(cmd: string, args?: Record<string, unknown>) => {
    calls.push({ cmd, args });
    if (cmd === 'pty_open') {
      return { sessionId: 'sess-1', cwd: '/workspace/du-an', shell: '/bin/bash' } as T;
    }
    return undefined as T;
  };

  const mockListen: TauriListenFn = async (event, handler) => {
    const arr = listeners.get(event) ?? [];
    arr.push(handler as (event: { payload: unknown }) => void);
    listeners.set(event, arr);
    return () => {
      unlistenCount += 1;
    };
  };

  const adapter = taoTauriAdapter({
    invoke: mockInvoke,
    listen: mockListen,
    isTauriRuntime: () => true,
  });

  const outputs: string[] = [];
  const exits: Array<number | null> = [];
  const session = await adapter.spawnPty(
    { cwd: '/workspace/du-an', cols: 100, rows: 30 },
    {
      onOutput: (data) => outputs.push(data),
      onExit: (code) => exits.push(code),
    }
  );

  assert.equal(session.sessionId, 'sess-1');
  assert.equal(session.shell, '/bin/bash');

  // Bắn event thuộc phiên khác phải bị bỏ qua
  for (const fn of listeners.get('pty-output') ?? []) {
    fn({ payload: { session_id: 'other', data: 'ignored' } });
    fn({ payload: { session_id: 'sess-1', data: 'xin chào PTY\r\n' } });
  }
  assert.deepEqual(outputs, ['xin chào PTY\r\n']);

  await session.write('cargo run\n');
  await session.resize(120, 40);

  for (const fn of listeners.get('pty-exit') ?? []) {
    fn({ payload: { session_id: 'sess-1', exit_code: 0 } });
  }
  assert.deepEqual(exits, [0]);
  assert.equal(unlistenCount, 2);

  await session.close();
  assert.deepEqual(
    calls.map((c) => c.cmd),
    ['pty_open', 'pty_write', 'pty_resize', 'pty_close']
  );
});
