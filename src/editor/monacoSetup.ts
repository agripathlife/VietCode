import { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/editor/editor.worker.js?worker';
import cssWorker from 'monaco-editor/language/css/css.worker.js?worker';
import htmlWorker from 'monaco-editor/language/html/html.worker.js?worker';
import jsonWorker from 'monaco-editor/language/json/json.worker.js?worker';
import tsWorker from 'monaco-editor/language/typescript/ts.worker.js?worker';
import { dangKyNgonNguVietCode } from './vnlangConfig';

let daKhoiTao = false;

function taoWorkerAnToan(WorkerCtor: new () => Worker, label: string): Worker {
  const worker = new WorkerCtor();
  // Nếu worker phát ra Event lỗi không có stack (thường gặp khi proxy/offline/SW chặn module worker),
  // ngăn Monaco đưa thẳng [object Event] vào unexpectedErrorHandler làm crash ứng dụng.
  worker.addEventListener('error', (ev) => {
    const detail = ev instanceof ErrorEvent ? ev.message : `Không tải được worker (${label})`;
    console.warn(`[VietCode Monaco] ${detail}`);
    ev.preventDefault();
    ev.stopImmediatePropagation();
  });
  return worker;
}

/**
 * Cấu hình Monaco Editor chạy 100% cục bộ bằng worker nội bộ của Vite,
 * không tải jsDelivr CDN để đảm bảo hoạt động ổn định cả khi mất mạng (PWA offline).
 */
export function khoiTaoMonacoNoiBo(): void {
  if (daKhoiTao) return;
  daKhoiTao = true;

  const env = {
    getWorker(_moduleId: string, label: string): Worker {
      if (label === 'json') {
        return taoWorkerAnToan(jsonWorker, label);
      }
      if (label === 'css' || label === 'scss' || label === 'less') {
        return taoWorkerAnToan(cssWorker, label);
      }
      if (label === 'html' || label === 'handlebars' || label === 'razor') {
        return taoWorkerAnToan(htmlWorker, label);
      }
      if (label === 'typescript' || label === 'javascript') {
        return taoWorkerAnToan(tsWorker, label);
      }
      return taoWorkerAnToan(editorWorker, label);
    },
  };

  (globalThis as unknown as { MonacoEnvironment: unknown }).MonacoEnvironment = env;
  loader.config({ monaco });
  dangKyNgonNguVietCode(monaco);
}
