import { phatHienRuntimeTauri } from './detect';
import { tauriAdapter } from './tauriAdapter';
import type { PlatformAdapter } from './types';
import { webAdapter } from './webAdapter';

export * from './detect';
export * from './tauriAdapter';
export * from './types';
export * from './webAdapter';

/**
 * Chọn adapter phù hợp theo runtime:
 * - Trong Tauri v2 desktop: trả về `tauriAdapter` (filesystem native + PTY thật).
 * - Trên trình duyệt web / PWA / GitHub Pages: trả về `webAdapter` (giữ nguyên toàn bộ luồng cũ).
 */
export function getPlatformAdapter(win?: unknown): PlatformAdapter {
  return phatHienRuntimeTauri(win) ? tauriAdapter : webAdapter;
}
