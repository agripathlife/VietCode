import { useCallback, useEffect, useRef, useState } from 'react';
import {
  capNhatBadgeChuaDoc,
  chuoiNhanBadge,
  taoBadgeRong,
  type BadgeLogChuaDoc,
} from '../utils/boCuc';
import type { LogEntry } from '../types';

function taoThoiGian(): string {
  return new Date().toLocaleTimeString('vi-VN', { hour12: false });
}

function taoLogId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Quản lý nhật ký Terminal (tối đa 300 dòng), badge thông báo chưa đọc và nhịp nháy UI.
 */
export function useTerminalLog(isTerminalVisible: boolean) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [unreadBadge, setUnreadBadge] = useState<BadgeLogChuaDoc>(() => taoBadgeRong());
  const [badgePulseKey, setBadgePulseKey] = useState(0);

  // Ref để kiểm tra Terminal hiện có đang hiển thị hay thu gọn mà không gây re-subscribe listener
  const terminalVisibleRef = useRef(false);
  useEffect(() => {
    terminalVisibleRef.current = isTerminalVisible;
  }, [isTerminalVisible]);

  // Xóa badge chưa đọc khi người dùng chủ động mở Terminal
  useEffect(() => {
    if (isTerminalVisible && unreadBadge.total > 0) {
      setUnreadBadge(taoBadgeRong());
    }
  }, [isTerminalVisible, unreadBadge.total]);

  const themLog = useCallback(
    (level: LogEntry['level'], message: string, vnLine?: number, sourceFile?: string) => {
      setLogs((prev) => [
        ...prev.slice(-299),
        {
          id: taoLogId(),
          level,
          message,
          timestamp: taoThoiGian(),
          vnLine,
          sourceFile,
        },
      ]);
      if (!terminalVisibleRef.current) {
        setUnreadBadge((prev) => capNhatBadgeChuaDoc(prev, level, false));
        setBadgePulseKey((k) => k + 1);
      }
    },
    []
  );

  const resetLogsWithSystemMessage = useCallback((message: string) => {
    setLogs([
      {
        id: taoLogId(),
        level: 'system',
        message,
        timestamp: taoThoiGian(),
      },
    ]);
  }, []);

  const clearLogs = useCallback(() => setLogs([]), []);

  const badgeText = chuoiNhanBadge(unreadBadge);

  return {
    logs,
    setLogs,
    unreadBadge,
    badgePulseKey,
    badgeText,
    themLog,
    resetLogsWithSystemMessage,
    clearLogs,
  };
}
