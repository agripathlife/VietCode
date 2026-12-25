import { useEffect } from 'react';

interface UseGlobalShortcutsOptions {
  onRun: () => void;
  onQuickOpen: () => void;
  onGlobalSearch: () => void;
}

/**
 * Đăng ký các phím tắt toàn cục: Ctrl+Enter / F5 (Chạy), Ctrl+P (Mở nhanh tệp), Ctrl+Shift+F (Tìm toàn dự án).
 */
export function useGlobalShortcuts({
  onRun,
  onQuickOpen,
  onGlobalSearch,
}: UseGlobalShortcutsOptions): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === 'Enter') {
        e.preventDefault();
        onRun();
      } else if (e.key === 'F5') {
        e.preventDefault();
        onRun();
      } else if (mod && !e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        onQuickOpen();
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        onGlobalSearch();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onRun, onQuickOpen, onGlobalSearch]);
}
