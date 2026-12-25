import { tachSoDongLoiPython } from './taoSrcDoc';

const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
const PYODIDE_MODULE_URL = `${PYODIDE_INDEX_URL}pyodide.mjs`;

interface PyodideInstance {
  setStdout: (options: { batched: (msg: string) => void }) => void;
  setStderr: (options: { batched: (msg: string) => void }) => void;
  runPythonAsync: (code: string) => Promise<unknown>;
}

interface PyodideModule {
  loadPyodide: (config: { indexURL: string }) => Promise<PyodideInstance>;
}

export type PyodideWorkerRequest = {
  type: 'run';
  runId: string;
  code: string;
};

export type PyodideWorkerResponse =
  | { type: 'status'; runId: string; message: string }
  | { type: 'ready'; runId: string }
  | { type: 'stdout'; runId: string; line: string }
  | { type: 'stderr'; runId: string; line: string; vnLine?: number }
  | { type: 'done'; runId: string }
  | { type: 'error'; runId: string; message: string; vnLine?: number };

let pyodideInstance: PyodideInstance | null = null;
let loadingPromise: Promise<PyodideInstance> | null = null;

function post(msg: PyodideWorkerResponse): void {
  self.postMessage(msg);
}

async function ensurePyodide(runId: string): Promise<PyodideInstance> {
  if (pyodideInstance) return pyodideInstance;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    post({
      type: 'status',
      runId,
      message:
        'Đang nạp Pyodide (WebAssembly Python) trong luồng nền lần đầu (bản build PWA sẽ tự cache cho lần sau)...',
    });

    const mod = (await import(/* @vite-ignore */ PYODIDE_MODULE_URL)) as PyodideModule;
    if (typeof mod.loadPyodide !== 'function') {
      throw new Error('Pyodide đã tải nhưng không tìm thấy hàm loadPyodide.');
    }
    const instance = await mod.loadPyodide({ indexURL: PYODIDE_INDEX_URL });
    pyodideInstance = instance;
    post({ type: 'ready', runId });
    post({
      type: 'status',
      runId,
      message: 'Pyodide đã sẵn sàng trên Web Worker! Nút Dừng giờ có thể ngắt cả vòng lặp vô hạn.',
    });
    return instance;
  })();

  try {
    return await loadingPromise;
  } catch (err) {
    loadingPromise = null;
    throw err;
  }
}

self.addEventListener('message', async (ev: MessageEvent<PyodideWorkerRequest>) => {
  const data = ev.data;
  if (!data || data.type !== 'run') return;

  const { runId, code } = data;
  try {
    const py = await ensurePyodide(runId);

    py.setStdout({
      batched: (msg: string) => {
        post({ type: 'stdout', runId, line: msg });
      },
    });

    py.setStderr({
      batched: (msg: string) => {
        post({ type: 'stderr', runId, line: msg, vnLine: tachSoDongLoiPython(msg) });
      },
    });

    await py.runPythonAsync(code);
    post({ type: 'done', runId });
  } catch (err) {
    const text = err instanceof Error ? err.message : String(err);
    post({ type: 'error', runId, message: text, vnLine: tachSoDongLoiPython(text) });
  }
});
