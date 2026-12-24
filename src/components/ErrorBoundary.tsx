import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Lưới an toàn toàn ứng dụng: nếu một thành phần con bị lỗi render bất ngờ,
 * hiển thị thông báo tiếng Việt rõ ràng kèm nút tải lại thay vì màn hình trắng.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Đã xảy ra lỗi hiển thị không mong muốn.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[VietCode ErrorBoundary]', error, info.componentStack);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="flex min-h-[100dvh] w-full items-center justify-center bg-[#14151a] p-6 text-gray-100"
      >
        <div className="w-full max-w-md space-y-4 rounded-xl border border-[#2e323e] bg-[#1b1d24] p-6 shadow-xl">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <h1 className="text-base font-semibold text-gray-100">
                VietCode gặp sự cố hiển thị
              </h1>
              <p className="text-xs leading-relaxed text-gray-400">
                Dự án của bạn vẫn được lưu an toàn trên trình duyệt (IndexedDB). Bạn có thể tải lại
                ứng dụng để tiếp tục làm việc.
              </p>
            </div>
          </div>

          <pre className="max-h-32 overflow-auto rounded-lg border border-[#262a34] bg-[#111217] p-3 font-mono text-[11px] text-rose-300 whitespace-pre-wrap break-words">
            {this.state.message}
          </pre>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="rounded-md border border-[#323745] bg-[#242731] px-3 py-1.5 text-xs font-medium text-gray-200 transition-colors hover:bg-[#2e3240]"
            >
              Thử lại
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tải lại trang</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
