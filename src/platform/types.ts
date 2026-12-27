import type { ProjectFile } from '../types';

export interface OpenedDirectoryResult {
  folderName: string;
  /** Đường dẫn gốc trên hệ điều hành (chỉ có trên Tauri desktop; trên web là null). */
  rootPath: string | null;
  files: ProjectFile[];
  skippedDirs: number;
  skippedBinary: number;
  skippedTooLarge: number;
  skippedSystem: number;
  truncated: boolean;
  warnings: string[];
}

export interface SyncedDirectoryResult extends OpenedDirectoryResult {
  addedCount: number;
  removedCount: number;
}

export interface PtySessionOptions {
  cwd?: string | null;
  cols?: number;
  rows?: number;
}

export interface PtyEventHandlers {
  onOutput?: (data: string) => void;
  onExit?: (exitCode: number | null) => void;
}

export interface PtySession {
  sessionId: string;
  cwd: string;
  shell: string;
  write: (data: string) => Promise<void>;
  resize: (cols: number, rows: number) => Promise<void>;
  close: () => Promise<void>;
}

export interface CurrentDirectoryInfo {
  folderName: string;
  rootPath: string | null;
}

/**
 * Interface lớp trừu tượng nền tảng giúp VNCODE chạy cùng một mã nguồn UI
 * trên cả Web/PWA tĩnh (GitHub Pages) và ứng dụng desktop Tauri v2 (PTY thật).
 */
export interface PlatformAdapter {
  readonly kind: 'web' | 'tauri';
  isDesktop(): boolean;
  getCurrentDirectory(): CurrentDirectoryInfo | null;
  disconnectDirectory(): void;
  openDirectory(): Promise<OpenedDirectoryResult | null>;
  readFile(relativePath: string): Promise<string>;
  writeFile(relativePath: string, content: string): Promise<void>;
  deleteFile(relativePath: string): Promise<void>;
  renameFile(oldRelativePath: string, newRelativePath: string): Promise<void>;
  syncDirectory(existingIdsByPath?: ReadonlyMap<string, string>): Promise<SyncedDirectoryResult | null>;
  supportsPty(): boolean;
  spawnPty(options?: PtySessionOptions, handlers?: PtyEventHandlers): Promise<PtySession>;
  writePty(sessionId: string, data: string): Promise<void>;
  resizePty(sessionId: string, cols: number, rows: number): Promise<void>;
  closePty(sessionId: string): Promise<void>;
}

export type TauriInvokeFn = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;

export type TauriUnlistenFn = () => void;

export type TauriListenFn = <T>(
  event: string,
  handler: (event: { payload: T }) => void
) => Promise<TauriUnlistenFn>;

export interface TauriFsScanEntry {
  relativePath: string;
  content?: string;
  lazy?: boolean;
  sizeBytes?: number;
  lastModified?: number;
}

export interface TauriFsScanResult {
  rootPath: string;
  folderName: string;
  entries: TauriFsScanEntry[];
  skippedDirs: number;
  skippedBinary: number;
  skippedTooLarge: number;
  skippedSystem: number;
  truncated: boolean;
  warnings: string[];
}

export interface TauriPtyOpenResult {
  sessionId: string;
  cwd: string;
  shell: string;
}

export interface TauriPtyOutputPayload {
  session_id: string;
  data: string;
}

export interface TauriPtyExitPayload {
  session_id: string;
  exit_code: number | null;
}
