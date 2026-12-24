import React from 'react';
import { Redo2, Undo2 } from 'lucide-react';

interface MobileSymbolBarProps {
  onInsert: (text: string) => void;
  onUndo: () => void;
  onRedo: () => void;
}

const KY_HIEU_NHANH: Array<{ label: string; value: string; aria: string }> = [
  { label: 'Tab', value: '  ', aria: 'Chèn 2 dấu cách thụt lề' },
  { label: '{', value: '{', aria: 'Chèn ngoặc nhọn mở' },
  { label: '}', value: '}', aria: 'Chèn ngoặc nhọn đóng' },
  { label: '(', value: '(', aria: 'Chèn ngoặc đơn mở' },
  { label: ')', value: ')', aria: 'Chèn ngoặc đơn đóng' },
  { label: '[', value: '[', aria: 'Chèn ngoặc vuông mở' },
  { label: ']', value: ']', aria: 'Chèn ngoặc vuông đóng' },
  { label: ';', value: ';', aria: 'Chèn dấu chấm phẩy' },
  { label: '_', value: '_', aria: 'Chèn dấu gạch dưới' },
  { label: '=', value: '=', aria: 'Chèn dấu bằng' },
  { label: ':', value: ':', aria: 'Chèn dấu hai chấm' },
  { label: '"', value: '"', aria: 'Chèn dấu ngoặc kép' },
  { label: "'", value: "'", aria: 'Chèn dấu nháy đơn' },
  { label: '<', value: '<', aria: 'Chèn dấu nhỏ hơn' },
  { label: '>', value: '>', aria: 'Chèn dấu lớn hơn' },
  { label: '/', value: '/', aria: 'Chèn dấu gạch chéo' },
  { label: '.', value: '.', aria: 'Chèn dấu chấm' },
  { label: ',', value: ',', aria: 'Chèn dấu phẩy' },
];

/**
 * Thanh nút ký hiệu nhanh chỉ hiện trên điện thoại (< 768px, md:hidden) giúp gõ code đỡ vất vả.
 * Dùng onMouseDown preventDefault để không làm mất focus hoặc đóng bàn phím ảo.
 */
export const MobileSymbolBar: React.FC<MobileSymbolBarProps> = ({
  onInsert,
  onUndo,
  onRedo,
}) => {
  const preventBlur = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
  };

  return (
    <div
      role="toolbar"
      aria-label="Thanh ký hiệu gõ nhanh trên di động"
      data-testid="mobile-symbol-bar"
      className="flex h-9 shrink-0 items-center gap-1 border-t border-[#262a35] bg-[#171920] px-1.5 md:hidden"
    >
      <div className="flex shrink-0 items-center gap-0.5 border-r border-[#262a35] pr-1">
        <button
          type="button"
          onMouseDown={preventBlur}
          onClick={onUndo}
          aria-label="Hoàn tác"
          className="flex h-7 w-7 items-center justify-center rounded bg-[#22252f] text-gray-300 active:bg-[#323745]"
        >
          <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onMouseDown={preventBlur}
          onClick={onRedo}
          aria-label="Làm lại"
          className="flex h-7 w-7 items-center justify-center rounded bg-[#22252f] text-gray-300 active:bg-[#323745]"
        >
          <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-0.5">
        {KY_HIEU_NHANH.map((item) => (
          <button
            key={item.label}
            type="button"
            onMouseDown={preventBlur}
            onClick={() => onInsert(item.value)}
            aria-label={item.aria}
            className="flex h-7 min-w-[28px] shrink-0 items-center justify-center rounded border border-[#2c303d] bg-[#22252f] px-2 font-mono text-xs font-medium text-gray-100 active:border-blue-500 active:bg-blue-600/25 whitespace-nowrap"
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
};
