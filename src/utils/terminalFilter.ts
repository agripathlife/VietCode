import type { LogEntry } from '../types';

export type LogFilter = 'all' | 'error' | 'warn' | 'log' | 'system';

export function nhanMucLog(level: LogEntry['level']): string {
  if (level === 'error') return 'LỖI';
  if (level === 'warn') return 'CẢNH BÁO';
  if (level === 'system') return 'HỆ THỐNG';
  if (level === 'info') return 'INFO';
  return 'OUT';
}

export function locLogTerminal(logs: LogEntry[], filter: LogFilter): LogEntry[] {
  if (filter === 'all') return logs;
  if (filter === 'log') {
    return logs.filter((entry) => entry.level === 'log' || entry.level === 'info');
  }
  return logs.filter((entry) => entry.level === filter);
}

export function demLogTheoMuc(logs: LogEntry[]): Record<LogFilter, number> {
  let error = 0;
  let warn = 0;
  let log = 0;
  let system = 0;
  for (const entry of logs) {
    if (entry.level === 'error') error += 1;
    else if (entry.level === 'warn') warn += 1;
    else if (entry.level === 'system') system += 1;
    else log += 1;
  }
  return { all: logs.length, error, warn, log, system };
}

export function dinhDangLogDeSaoChep(logs: LogEntry[]): string {
  return logs
    .map((entry) => {
      const lineTag =
        typeof entry.vnLine === 'number' && entry.vnLine > 0 ? ` [Dòng ${entry.vnLine}]` : '';
      return `[${entry.timestamp}] ${nhanMucLog(entry.level)}${lineTag}: ${entry.message}`;
    })
    .join('\n');
}
