import React from 'react';
import { BookOpen, FolderOpen, Search, Zap } from 'lucide-react';

export type SidebarTab = 'explorer' | 'search' | 'dictionary';

interface ActivityRailProps {
  activeTab: SidebarTab;
  isOpen: boolean;
  onSelectTab: (tab: SidebarTab) => void;
  onOpenQuickOpen: () => void;
}

/**
 * Thanh icon hẹp bên trái (Desktop >= 1024px) theo phong cách VS Code.
 * Mặc định ngăn bên cạnh thu gọn để tối đa chiều ngang soạn thảo và xem trước.
 */
export const ActivityRail: React.FC<ActivityRailProps> = ({
  activeTab,
  isOpen,
  onSelectTab,
  onOpenQuickOpen,
}) => {
  const items: Array<{ id: SidebarTab; label: string; title: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'explorer', label: 'Tệp', title: 'Tệp dự án (bấm để bung/thu gọn)', icon: FolderOpen },
    { id: 'search', label: 'Tìm kiếm', title: 'Tìm kiếm toàn dự án (Ctrl+Shift+F)', icon: Search },
    { id: 'dictionary', label: 'Từ điển', title: 'Từ điển từ khóa tiếng Việt', icon: BookOpen },
  ];

  return (
    <nav
      aria-label="Thanh công cụ nhanh bên trái"
      data-testid="activity-rail"
      className="hidden w-11 shrink-0 flex-col items-center justify-between border-r border-[#2a2e39] bg-[#171920] py-1.5 lg:flex"
    >
      <div className="flex w-full flex-col items-center gap-1">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isOpen && activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-label={item.label}
              aria-pressed={active}
              title={item.title}
              className={`relative flex h-9 w-9 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-blue-500 ${
                active
                  ? 'bg-[#252a37] text-blue-300'
                  : 'text-gray-400 hover:bg-[#222631] hover:text-gray-100'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute -left-1 top-1.5 bottom-1.5 w-0.5 rounded-r bg-blue-500"
                />
              )}
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onOpenQuickOpen}
        aria-label="Mở nhanh tệp (Ctrl+P)"
        title="Mở nhanh tệp (Ctrl+P)"
        className="flex h-9 w-9 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-[#222631] hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-blue-500"
      >
        <Zap className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
};
