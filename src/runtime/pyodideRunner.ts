import PyodideWorker from './pyodideWorker?worker';
import type { PyodideWorkerRequest, PyodideWorkerResponse } from './pyodideWorker';
import { chuanHoaPythonVisual, type PythonVisualScene } from './pythonVisualSchema';

export interface RunPythonCallbacks {
  onStdout: (line: string) => void;
  onStderr: (line: string, vnLine?: number) => void;
  onStatus?: (msg: string) => void;
  onVisual?: (scene: PythonVisualScene) => void;
}

interface ActivePythonRun {
  runId: string;
  resolve: () => void;
  callbacks: RunPythonCallbacks;
}

let worker: Worker | null = null;
let readyFlag = false;
let activeRun: ActivePythonRun | null = null;
let runSeq = 0;

function huyPhienHienTai(): void {
  if (!activeRun) return;
  const finish = activeRun.resolve;
  activeRun = null;
  finish();
}

function taoWorkerNeuCan(): Worker {
  if (worker) return worker;

  const next = new PyodideWorker();
  next.addEventListener('message', (ev: MessageEvent<PyodideWorkerResponse>) => {
    const msg = ev.data;
    if (!msg) return;
    if (msg.type === 'ready') {
      readyFlag = true;
      return;
    }
    if (!activeRun || msg.runId !== activeRun.runId) return;

    if (msg.type === 'status') {
      activeRun.callbacks.onStatus?.(msg.message);
      return;
    }
    if (msg.type === 'stdout') {
      activeRun.callbacks.onStdout(msg.line);
      return;
    }
    if (msg.type === 'stderr') {
      activeRun.callbacks.onStderr(msg.line, msg.vnLine);
      return;
    }
    if (msg.type === 'visual') {
      const scene = chuanHoaPythonVisual(msg.scene);
      if (scene) activeRun.callbacks.onVisual?.(scene);
      return;
    }
    if (msg.type === 'error') {
      activeRun.callbacks.onStderr(msg.message, msg.vnLine);
      huyPhienHienTai();
      return;
    }
    if (msg.type === 'done') {
      huyPhienHienTai();
    }
  });

  next.addEventListener('error', (ev) => {
    ev.preventDefault();
    const message = ev.message || 'Web Worker Python gặp sự cố khi khởi chạy hoặc thực thi.';
    if (activeRun) {
      activeRun.callbacks.onStderr(message);
      huyPhienHienTai();
    }
    next.terminate();
    if (worker === next) {
      worker = null;
      readyFlag = false;
    }
  });

  worker = next;
  return next;
}

export function daNapPyodide(): boolean {
  return readyFlag;
}

/**
 * Ngắt ngay lập tức tiến trình Python đang chạy bằng cách terminate Web Worker
 * (cắt được cả vòng lặp vô hạn `while True:` mà không treo giao diện).
 */
export function dungPythonNgay(): boolean {
  const hadWorker = worker !== null || activeRun !== null;
  if (worker) {
    worker.terminate();
    worker = null;
    readyFlag = false;
  }
  huyPhienHienTai();
  return hadWorker;
}

export function chayCodePython(code: string, cb: RunPythonCallbacks): Promise<void> {
  // Nếu phiên trước vẫn còn chạy thì dừng cứng trước khi mở phiên mới
  if (activeRun) {
    dungPythonNgay();
  }

  return new Promise<void>((resolve) => {
    const pyWorker = taoWorkerNeuCan();
    runSeq += 1;
    const runId = `py-${Date.now()}-${runSeq}`;
    activeRun = { runId, resolve, callbacks: cb };

    const payload: PyodideWorkerRequest = {
      type: 'run',
      runId,
      code,
    };
    pyWorker.postMessage(payload);
  });
}
