import { tachSoDongLoiPython } from './taoSrcDoc';

const PYODIDE_CDN = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';

interface PyodideInstance {
  setStdout: (options: { batched: (msg: string) => void }) => void;
  setStderr: (options: { batched: (msg: string) => void }) => void;
  runPythonAsync: (code: string) => Promise<unknown>;
}

declare global {
  interface Window {
    loadPyodide?: (config: { indexURL: string }) => Promise<PyodideInstance>;
  }
}

let pyodideInstance: PyodideInstance | null = null;
let loadingPromise: Promise<PyodideInstance> | null = null;

function napScriptPyodide(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.loadPyodide) {
      resolve();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${PYODIDE_CDN}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Không thể tải Pyodide từ CDN')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = PYODIDE_CDN;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(
        new Error(
          'Không tải được Pyodide từ CDN. Hãy kiểm tra kết nối mạng (lần đầu cần online để nạp Python WebAssembly).'
        )
      );
    document.head.appendChild(script);
  });
}

export async function layPyodide(onStatus?: (msg: string) => void): Promise<PyodideInstance> {
  if (pyodideInstance) return pyodideInstance;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    onStatus?.('Đang nạp Pyodide (WebAssembly Python) lần đầu từ CDN (bản build PWA sẽ tự cache cho lần sau)...');
    await napScriptPyodide();
    if (!window.loadPyodide) {
      throw new Error('Pyodide đã tải nhưng không tìm thấy hàm loadPyodide.');
    }
    const instance = await window.loadPyodide({
      indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/',
    });
    pyodideInstance = instance;
    onStatus?.('Pyodide đã sẵn sàng! Từ giờ chạy Python sẽ gần như tức thì.');
    return instance;
  })();

  try {
    return await loadingPromise;
  } catch (err) {
    loadingPromise = null;
    throw err;
  }
}

export interface RunPythonCallbacks {
  onStdout: (line: string) => void;
  onStderr: (line: string, vnLine?: number) => void;
  onStatus?: (msg: string) => void;
}

export function daNapPyodide(): boolean {
  return pyodideInstance !== null;
}

export async function chayCodePython(code: string, cb: RunPythonCallbacks): Promise<void> {
  const py = await layPyodide(cb.onStatus);

  py.setStdout({
    batched: (msg: string) => {
      cb.onStdout(msg);
    },
  });

  py.setStderr({
    batched: (msg: string) => {
      cb.onStderr(msg, tachSoDongLoiPython(msg));
    },
  });

  try {
    await py.runPythonAsync(code);
  } catch (err) {
    const text = err instanceof Error ? err.message : String(err);
    cb.onStderr(text, tachSoDongLoiPython(text));
  }
}
