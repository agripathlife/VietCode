import React, { useEffect, useRef } from 'react';
import {
  ClipboardCopy,
  ClipboardPaste,
  Play,
  Redo2,
  Scissors,
  Search,
  TextSelect,
  Undo2,
} from 'lucide-react';

export interface ContextMenuState {
  open: boolean;
  x: number;
  y: number;
}

interface VietnameseContextMenuProps {
  menu: ContextMenuState;
  readOnly?: boolean;
  onClose: () => void;
  onCopy: () => void;
  onCut?: () => void;
  onPaste?: () => void;
  onSelectAll: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onFind: () => void;
  onRun?: () => void;
}

interface MenuItemDef {
  id: string;
  label: string;
  shortcut?: string;
  icon: React.FC<{ className?: string }>;
  action: () => void;
  dividerBefore?: boolean;
}

/**
 * Menu chuột phải / nhấn giữ tiếng Việt thay thế hoàn toàn popup tiếng Anh mặc định của Monaco.
 * Tự động canh tọa độ để không tràn khỏi màn hình điện thoại hẹp.
 */
export const VietnameseContextMenu: React.FC<VietnameseContextMenuProps> = ({
  menu,
  readOnly = false,
  onClose,
  onCopy,
  onCut,
  onPaste,
  onSelectAll,
  onUndo,
  onRedo,
  onFind,
  onRun,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu.open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleScroll = () => onClose();

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [menu.open, onClose]);

  if (!menu.open) return null;

  const items: MenuItemDef[] = [];

  if (!readOnly && onCut) {
    items.push({ id: 'cut', label: 'Cắt', shortcut: 'Ctrl+X', icon: Scissors, action: onCut });
  }
  items.push({ id: 'copy', label: 'Sao chép', shortcut: 'Ctrl+C', icon: ClipboardCopy, action: onCopy });
  if (!readOnly && onPaste) {
    items.push({ id: 'paste', label: 'Dán', shortcut: 'Ctrl+V', icon: ClipboardPaste, action: onPaste });
  }
  items.push({
    id: 'select-all',
    label: 'Chọn tất cả',
    shortcut: 'Ctrl+A',
    icon: TextSelect,
    action: onSelectAll,
  });

  if (!readOnly && onUndo && onRedo) {
    items.push({
      id: 'undo',
      label: 'Hoàn tác',
      shortcut: 'Ctrl+Z',
      icon: Undo2,
      action: onUndo,
      dividerBefore: true,
    });
    items.push({ id: 'redo', label: 'Làm lại', shortcut: 'Ctrl+Y', icon: Redo2, action: onRedo });
  }

  items.push({
    id: 'find',
    label: 'Tìm kiếm',
    shortcut: 'Ctrl+F',
    icon: Search,
    action: onFind,
    dividerBefore: true,
  });

  if (!readOnly && onRun) {
    items.push({
      id: 'run',
      label: 'Chạy mã',
      shortcut: 'Ctrl+Enter',
      icon: Play,
      action: onRun,
      dividerBefore: true,
    });
  }

  // Giới hạn vị trí để menu không bao giờ tràn mép phải/dưới trên mobile
  const estWidth = 216;
  const estHeight = items.length * 36 + 16;
  const clampedX = Math.max(8, Math.min(menu.x, (typeof window !== 'undefined' ? window.innerWidth : 1024) - estWidth - 8));
  const clampedY = Math.max(8, Math.min(menu.y, (typeof window !== 'undefined' ? window.innerHeight : 768) - estHeight - 8));

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Menu thao tác trình soạn thảo"
      style={{ left: `${clampedX}px`, top: `${clampedY}px` }}
      className="fixed z-50 w-52 overflow-hidden rounded-lg border border-[#323745] bg-[#1e212b] py-1.5 shadow-2xl"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <React.Fragment key={item.id}>
            {item.dividerBefore && <div className="my-1 border-t border-[#2d3240]" />}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onClose();
                item.action();
              }}
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs text-gray-200 transition-colors hover:bg-[#2a3142] hover:text-white active:bg-[#323a4e]"
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
                <span>{item.label}</span>
              </span>
              {item.shortcut && (
                <span className="hidden sm:inline font-mono text-[10px] text-gray-500">
                  {item.shortcut}
                </span>
              )}
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
};
