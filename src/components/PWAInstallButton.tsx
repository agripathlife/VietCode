import React, { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

/**
 * Nút cài đặt PWA ngay trong giao diện.
 * Tự ẩn khi đã chạy ở chế độ standalone và hiển thị hướng dẫn riêng cho iOS Safari.
 */
export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide]);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title="Cài đặt VietCode PWA về máy để mở offline"
        className="flex items-center gap-1.5 rounded-md border border-[#323745] bg-[#242731] px-2.5 py-1.5 text-xs font-medium text-gray-200 transition-colors hover:bg-[#2e3240] focus-visible:outline-2 focus-visible:outline-blue-500 whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Cài app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Hướng dẫn cài đặt trên iPhone / iPad"
          className="flex items-center gap-1.5 rounded-md border border-[#323745] bg-[#242731] px-2.5 py-1.5 text-xs font-medium text-gray-200 transition-colors hover:bg-[#2e3240] focus-visible:outline-2 focus-visible:outline-blue-500 whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Cài iOS</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-lg border border-[#2f3441] bg-[#1b1d24] p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 id="ios-install-title" className="text-base font-semibold text-gray-100">
                  Cài VietCode trên iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Đóng hướng dẫn"
                  className="rounded p-1 text-gray-400 hover:bg-[#262a35] hover:text-gray-200"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-gray-300">
                <li>1. Nhấn nút <strong>Chia sẻ</strong> trên thanh công cụ Safari.</li>
                <li>2. Cuộn xuống chọn <strong>Thêm vào Màn hình chính</strong>.</li>
                <li>3. Xác nhận <strong>Thêm</strong> để mở VietCode như app gốc và dùng offline.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-md bg-blue-600 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
