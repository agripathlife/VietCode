import assert from 'node:assert/strict';
import test from 'node:test';
import type { LogEntry } from '../types';
import {
  demLogTheoMuc,
  dinhDangLogDeSaoChep,
  locLogTerminal,
} from './terminalFilter';

const SAMPLE_LOGS: LogEntry[] = [
  { id: '1', level: 'system', message: 'Sẵn sàng', timestamp: '10:00:00' },
  { id: '2', level: 'log', message: 'Xin chào', timestamp: '10:00:01' },
  { id: '3', level: 'info', message: 'Gợi ý lệnh', timestamp: '10:00:02' },
  { id: '4', level: 'warn', message: 'Cẩn thận vòng lặp', timestamp: '10:00:03' },
  { id: '5', level: 'error', message: 'Biến chưa khai báo', timestamp: '10:00:04', vnLine: 12 },
];

test('demLogTheoMuc và locLogTerminal phân loại đúng theo từng mức', () => {
  const counts = demLogTheoMuc(SAMPLE_LOGS);
  assert.deepEqual(counts, { all: 5, error: 1, warn: 1, log: 2, system: 1 });

  assert.equal(locLogTerminal(SAMPLE_LOGS, 'all').length, 5);
  assert.equal(locLogTerminal(SAMPLE_LOGS, 'error').length, 1);
  assert.equal(locLogTerminal(SAMPLE_LOGS, 'warn').length, 1);
  assert.equal(locLogTerminal(SAMPLE_LOGS, 'log').length, 2);
  assert.equal(locLogTerminal(SAMPLE_LOGS, 'system').length, 1);
});

test('dinhDangLogDeSaoChep xuất đúng thời gian, nhãn mức và số dòng', () => {
  const text = dinhDangLogDeSaoChep(locLogTerminal(SAMPLE_LOGS, 'error'));
  assert.equal(text, '[10:00:04] LỖI [Dòng 12]: Biến chưa khai báo');
});
