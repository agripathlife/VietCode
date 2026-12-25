import { useEffect, useState } from 'react';
import type React from 'react';
import {
  CAU_HINH_BO_CUC_MAC_DINH,
  KHOA_BO_CUC_STORAGE,
  chuanHoaCauHinhBoCuc,
  type CauHinhBoCuc,
} from '../utils/boCuc';

function docCauHinhBoCuc(): CauHinhBoCuc {
  try {
    const raw = window.localStorage.getItem(KHOA_BO_CUC_STORAGE);
    if (!raw) return CAU_HINH_BO_CUC_MAC_DINH;
    return chuanHoaCauHinhBoCuc(JSON.parse(raw) as Partial<CauHinhBoCuc>);
  } catch {
    return CAU_HINH_BO_CUC_MAC_DINH;
  }
}

interface UseSplitResizeOptions {
  isWebMode: boolean;
  sidebarOpen: boolean;
  mainRowRef: React.RefObject<HTMLDivElement | null>;
  workspaceRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * Quản lý kích thước các khung kéo chia tỷ lệ trên desktop (Sidebar, Split View phải, Terminal đáy)
 * và tự lưu cấu hình vào localStorage.
 */
export function useSplitResize({
  isWebMode,
  sidebarOpen,
  mainRowRef,
  workspaceRef,
}: UseSplitResizeOptions) {
  const [layoutSizes, setLayoutSizes] = useState<CauHinhBoCuc>(() => docCauHinhBoCuc());

  useEffect(() => {
    try {
      window.localStorage.setItem(KHOA_BO_CUC_STORAGE, JSON.stringify(layoutSizes));
    } catch {
      // Bỏ qua nếu môi trường chặn localStorage
    }
  }, [layoutSizes]);

  const bindPointerDrag = (onMove: (ev: PointerEvent) => void) => {
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startResizeSidebar = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = layoutSizes.sidebarWidth;
    bindPointerDrag((ev) => {
      const next = Math.min(440, Math.max(200, startWidth + (ev.clientX - startX)));
      setLayoutSizes((prev) => ({ ...prev, sidebarWidth: next }));
    });
  };

  const startResizeRightPane = (e: React.PointerEvent) => {
    e.preventDefault();
    const row = mainRowRef.current;
    if (!row) return;
    const startX = e.clientX;
    const rect = row.getBoundingClientRect();
    const railAndDrawer = 44 + (sidebarOpen ? layoutSizes.sidebarWidth : 0);
    const available = rect.width - railAndDrawer;
    const startRatio = isWebMode ? layoutSizes.webRightRatio : layoutSizes.cliRightRatio;
    bindPointerDrag((ev) => {
      if (available <= 300) return;
      const delta = (startX - ev.clientX) / available;
      const minR = isWebMode ? 0.25 : 0.28;
      const next = Math.min(0.7, Math.max(minR, startRatio + delta));
      setLayoutSizes((prev) =>
        isWebMode ? { ...prev, webRightRatio: next } : { ...prev, cliRightRatio: next }
      );
    });
  };

  const startResizeTerminal = (e: React.PointerEvent) => {
    e.preventDefault();
    const ws = workspaceRef.current;
    if (!ws) return;
    const startY = e.clientY;
    const startHeight = layoutSizes.terminalHeight;
    const maxH = Math.max(220, ws.getBoundingClientRect().height * 0.65);
    bindPointerDrag((ev) => {
      const next = Math.min(maxH, Math.max(110, startHeight + (startY - ev.clientY)));
      setLayoutSizes((prev) => ({ ...prev, terminalHeight: next }));
    });
  };

  return {
    layoutSizes,
    setLayoutSizes,
    startResizeSidebar,
    startResizeRightPane,
    startResizeTerminal,
  };
}
