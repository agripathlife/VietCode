import React from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

/**
 * Hiển thị thanh thông báo gọn khi Service Worker phát hiện phiên bản mới,
 * giúp người dùng chủ động cập nhật mà không bị tải lại trang đột ngột lúc đang code.
 */
export const PWAUpdatePrompt: React.FC = () => {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(err) {
      console.warn('[VietCode PWA] Không đăng ký được Service Worker:', err);
    },
  });

  if (!needRefresh) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="pwa-update-prompt"
      className="fixed bottom-4 left-4 z-50 flex max-w-sm items-center gap-3 rounded-lg border border-blue-500/40 bg-[#1a1c23] px-3.5 py-2.5 text-xs text-gray-100 shadow-xl"
    >
      <RefreshCw className="h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
      <span className="flex-1 leading-snug">
        Đã có phiên bản VietCode mới. Tải lại để áp dụng?
      </span>
      <button
        type="button"
        onClick={() => updateServiceWorker(true)}
        className="shrink-0 rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-blue-500"
      >
        Tải lại
      </button>
      <button
        type="button"
        onClick={() => setNeedRefresh(false)}
        aria-label="Đóng thông báo cập nhật"
        className="shrink-0 rounded p-1 text-gray-400 transition-colors hover:bg-[#262a35] hover:text-gray-100"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};
