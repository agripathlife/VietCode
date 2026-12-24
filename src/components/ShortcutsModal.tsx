import React, { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const PHIM_TAT: Array<{ keys: string; desc: string }> = [
  { keys: 'Ctrl+Enter / F5', desc: 'Chạy chương trình hiện tại' },
  { keys: 'Ctrl+P', desc: 'Mở nhanh tệp trong dự án' },
  { keys: 'Ctrl+Shift+F', desc: 'Tìm kiếm nội dung toàn dự án' },
  { keys: 'Ctrl+F', desc: 'Tìm trong tệp đang mở (Monaco)' },
  { keys: 'Esc', desc: 'Đóng hộp thoại hoặc menu đang mở' },
  { keys: '← / → / ↑ / ↓', desc: 'Chỉnh độ rộng / chiều cao thanh chia khi focus' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg border border-[#323745] bg-[#1a1c23] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#2a2e39] pb-3">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-blue-400" aria-hidden="true" />
            <h2 id="shortcuts-modal-title" className="text-sm font-semibold text-gray-100">
              Phím tắt & Trợ giúp nhanh
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng phím tắt"
            className="rounded p-1 text-gray-400 hover:bg-[#262a35] hover:text-gray-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="mt-3 divide-y divide-[#262a35]">
          {PHIM_TAT.map((item) => (
            <li key={item.keys} className="flex items-center justify-between gap-3 py-2 text-xs">
              <span className="text-gray-300">{item.desc}</span>
              <kbd className="shrink-0 rounded border border-[#323745] bg-[#14151a] px-2 py-0.5 font-mono text-[11px] text-gray-200">
                {item.keys}
              </kbd>
            </li>
          ))}
        </ul>

        <p className="mt-3 text-[11px] leading-relaxed text-gray-500">
          Dữ liệu dự án được lưu tự động trên máy bằng IndexedDB v2. Chế độ HTML/JS tự giữ Terminal
          thu gọn và chỉ nháy badge khi có log mới; chế độ Python/CLI mở song song Soạn thảo +
          Terminal để đọc traceback rộng rãi.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-md bg-blue-600 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500"
        >
          Đã hiểu
        </button>
      </div>
    </div>
  );
};
