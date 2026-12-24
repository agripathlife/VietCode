import {createRoot} from 'react-dom/client';
import {ErrorBoundary} from './components/ErrorBoundary';
import {khoiTaoMonacoNoiBo} from './editor/monacoSetup';
import App from './App.tsx';
import './index.css';

// Khởi tạo Monaco cục bộ và MonacoEnvironment trước khi bất kỳ component <Editor> nào mount
khoiTaoMonacoNoiBo();

// Dọn dev-sw.js cũ nếu trình duyệt từng đăng ký từ phiên dev trước
if (import.meta.env.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const reg of regs) {
      const url = reg.active?.scriptURL ?? reg.installing?.scriptURL ?? reg.waiting?.scriptURL ?? '';
      if (url.includes('dev-sw.js')) {
        reg.unregister().catch(() => undefined);
      }
    }
  }).catch(() => undefined);
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
