import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ClipboardPaste,
  FileCode2,
  Globe,
  Loader2,
  Settings2,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type { ProjectFile } from '../types';
import {
  KHOA_CORS_PROXY_STORAGE,
  URL_CAU_NOI_LOCAL_MAC_DINH,
  chuanHoaUrlWebsite,
  kiemTraCauNoiLocal,
  laProxyNoiBo,
  layCorsProxyMacDinh,
  nhapWebsiteTuUrl,
  taoDuAnTuHtml,
  type LoiNhapWebsite,
  type TienDoNhapUrl,
} from '../url/nhapTuUrl';

type ImportTab = 'url' | 'paste' | 'file';

interface UrlImportModalProps {
  open: boolean;
  onClose: () => void;
  onImportFiles: (
    files: ProjectFile[],
    summary: string,
    sourceLabel: string,
    autoRunPreview: boolean
  ) => void;
}

/**
 * Hộp thoại nhập trực tiếp website từ URL (100% client-side, lưu IndexedDB)
 * kèm cấu hình CORS proxy tùy chọn và 2 phương án dự phòng: Dán mã HTML / Tải file .html.
 */
export const UrlImportModal: React.FC<UrlImportModalProps> = ({
  open,
  onClose,
  onImportFiles,
}) => {
  const [activeTab, setActiveTab] = useState<ImportTab>('url');
  const [urlInput, setUrlInput] = useState('');
  const envDefaultProxy = layCorsProxyMacDinh();
  const [proxyInput, setProxyInput] = useState<string>(() => {
    if (typeof window === 'undefined') return envDefaultProxy;
    try {
      return window.localStorage.getItem(KHOA_CORS_PROXY_STORAGE) ?? envDefaultProxy;
    } catch {
      return envDefaultProxy;
    }
  });
  const [showProxySettings, setShowProxySettings] = useState(false);
  const [autoRunPreview, setAutoRunPreview] = useState(true);
  const [stripHmr, setStripHmr] = useState(true);
  const [bridgeStatus, setBridgeStatus] = useState<{
    checking: boolean;
    ok?: boolean;
    message?: string;
  }>({ checking: false });

  const [pastedHtml, setPastedHtml] = useState('');
  const [baseUrlForFallback, setBaseUrlForFallback] = useState('');
  const [fallbackFileName, setFallbackFileName] = useState('index.html');

  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<TienDoNhapUrl | null>(null);
  const [errorInfo, setErrorInfo] = useState<LoiNhapWebsite | null>(null);
  const [generalError, setGeneralError] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const proxyInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      if (proxyInput.trim()) {
        window.localStorage.setItem(KHOA_CORS_PROXY_STORAGE, proxyInput.trim());
      } else {
        window.localStorage.removeItem(KHOA_CORS_PROXY_STORAGE);
      }
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }, [proxyInput]);

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onClose]);

  if (!open) return null;

  const resetErrors = () => {
    setErrorInfo(null);
    setGeneralError('');
  };

  const handleImportFromUrl = async (preferProxy = false, proxyOverride?: string) => {
    if (loading) return;
    resetErrors();

    const parsed = chuanHoaUrlWebsite(urlInput);
    if (!parsed) {
      setErrorInfo({
        ok: false,
        reason: 'invalid',
        message: 'Vui lòng nhập đường dẫn hợp lệ (chỉ hỗ trợ http:// hoặc https://, vd: https://example.com).',
        canTryProxy: false,
      });
      return;
    }

    setLoading(true);
    setProgress({ giaiDoan: 'html', daTai: 0, tong: 1, urlHienTai: parsed.toString() });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await nhapWebsiteTuUrl(urlInput, {
        proxyTemplate: proxyOverride ?? proxyInput,
        preferProxy,
        stripHmr,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });

      if (!result.ok) {
        setErrorInfo(result);
        setBaseUrlForFallback(parsed.toString());
        return;
      }

      onImportFiles(result.files, result.summary, result.folderName, autoRunPreview);
      onClose();
    } catch (err) {
      setGeneralError(err instanceof Error ? err.message : 'Không thể nhập trang web từ URL này.');
    } finally {
      abortRef.current = null;
      setLoading(false);
      setProgress(null);
    }
  };

  const handleSubmitPaste = async (e: React.FormEvent) => {
    e.preventDefault();
    resetErrors();

    const raw = pastedHtml.trim();
    if (!raw) {
      setGeneralError('Hãy dán mã HTML trước khi nhấn Phân tích & Nhập.');
      return;
    }

    setLoading(true);
    try {
      const result = await taoDuAnTuHtml(raw, {
        sourceUrl: baseUrlForFallback.trim() || undefined,
        folderName: baseUrlForFallback.trim() ? undefined : 'web_dan_html',
        entryFileName: fallbackFileName.trim() || 'index.html',
        fetchAssets: false,
        stripHmr,
      });
      onImportFiles(result.files, result.summary, result.folderName, autoRunPreview);
      onClose();
    } catch (err) {
      setGeneralError(err instanceof Error ? err.message : 'Lỗi khi phân tích mã HTML.');
    } finally {
      setLoading(false);
    }
  };

  const handlePickHtmlFile = async (file: File) => {
    resetErrors();
    if (file.size > 2 * 1024 * 1024) {
      setGeneralError('Tệp HTML vượt quá 2 MB. Vui lòng chọn tệp gọn hơn.');
      return;
    }
    setLoading(true);
    try {
      const content = await file.text();
      if (!content.trim()) {
        setGeneralError('Tệp HTML đang trống.');
        return;
      }
      const result = await taoDuAnTuHtml(content, {
        sourceUrl: baseUrlForFallback.trim() || undefined,
        folderName: baseUrlForFallback.trim() ? undefined : 'web_tep_html',
        entryFileName: file.name || 'index.html',
        fetchAssets: false,
        stripHmr,
      });
      onImportFiles(result.files, result.summary, result.folderName, autoRunPreview);
      onClose();
    } catch (err) {
      setGeneralError(err instanceof Error ? err.message : 'Không đọc được tệp HTML.');
    } finally {
      setLoading(false);
    }
  };

  const handleTryProxyAction = () => {
    setShowProxySettings(true);
    if (proxyInput.trim()) {
      void handleImportFromUrl(true);
      return;
    }
    window.setTimeout(() => proxyInputRef.current?.focus(), 60);
  };

  const handleCheckBridge = async (targetProxy?: string) => {
    const candidate = (targetProxy ?? proxyInput).trim() || URL_CAU_NOI_LOCAL_MAC_DINH;
    setBridgeStatus({ checking: true });
    const res = await kiemTraCauNoiLocal(candidate);
    setBridgeStatus({ checking: false, ok: res.ok, message: res.message });
    return res;
  };

  const handleUseLocalBridge = async (retryImmediately: boolean) => {
    setShowProxySettings(true);
    setProxyInput(URL_CAU_NOI_LOCAL_MAC_DINH);
    const status = await handleCheckBridge(URL_CAU_NOI_LOCAL_MAC_DINH);
    if (status.ok && retryImmediately && chuanHoaUrlWebsite(urlInput)) {
      await handleImportFromUrl(true, URL_CAU_NOI_LOCAL_MAC_DINH);
    }
  };

  const switchToPasteFallback = () => {
    resetErrors();
    if (urlInput.trim() && !baseUrlForFallback.trim()) {
      const parsed = chuanHoaUrlWebsite(urlInput);
      if (parsed) setBaseUrlForFallback(parsed.toString());
    }
    setActiveTab('paste');
  };

  const percentDone =
    progress && progress.tong > 0 ? Math.round((progress.daTai / progress.tong) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="url-modal-title"
      data-testid="url-import-modal"
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-xl flex-col rounded-lg border border-[#2f3441] bg-[#1a1c23] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2a2e39] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Globe className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <h2 id="url-modal-title" className="text-sm font-semibold text-gray-100">
              Nhập trang web vào dự án (URL / HTML)
            </h2>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            aria-label="Đóng hộp thoại Nhập URL"
            className="rounded p-1 text-gray-400 hover:bg-[#262a35] hover:text-gray-100 disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Thanh chuyển phương thức */}
        <div
          role="tablist"
          aria-label="Phương thức nhập trang web"
          className="flex border-b border-[#262a35] bg-[#16181f] px-4 pt-1"
        >
          {(
            [
              { id: 'url', label: 'Từ URL', icon: Globe },
              { id: 'paste', label: 'Dán HTML', icon: ClipboardPaste },
              { id: 'file', label: 'Tải file .html', icon: FileCode2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                disabled={loading}
                onClick={() => {
                  resetErrors();
                  setActiveTab(tab.id);
                }}
                className={`flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition-colors disabled:opacity-50 ${
                  selected
                    ? 'border-cyan-400 text-cyan-200'
                    : 'border-transparent text-gray-400 hover:text-gray-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Nội dung chính */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Tab 1: Nhập từ URL */}
          {activeTab === 'url' && (
            <div className="space-y-3.5">
              <p className="text-xs leading-relaxed text-gray-400">
                Nhập địa chỉ web và bấm <strong className="text-gray-200">Nhập &amp; Chạy</strong>:
                hệ thống tự tải HTML/tài nguyên cùng nguồn, gỡ overlay HMR/dev &amp; meta CSP, mở mã{' '}
                <strong className="text-gray-200">Tiếng Việt</strong> và chạy Live Preview ngay.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleImportFromUrl(false);
                }}
                className="flex items-center gap-2"
              >
                <label htmlFor="url-import-input" className="sr-only">
                  Địa chỉ website cần nhập
                </label>
                <input
                  id="url-import-input"
                  type="text"
                  autoFocus
                  disabled={loading}
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://example.com"
                  className="min-w-0 flex-1 rounded-md border border-[#323745] bg-[#14151a] px-3 py-2 text-xs text-gray-100 placeholder:text-gray-500 focus:border-cyan-500 focus:outline-none disabled:opacity-60"
                />
                {loading ? (
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    className="h-[34px] shrink-0 rounded-md border border-rose-500/45 bg-rose-950/35 px-3.5 text-xs font-medium text-rose-200 hover:bg-rose-900/40"
                  >
                    Hủy
                  </button>
                ) : (
                  <button
                    type="submit"
                    data-testid="url-import-submit-btn"
                    className="flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-cyan-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-cyan-500"
                  >
                    <span>Nhập &amp; Chạy</span>
                  </button>
                )}
              </form>

              {/* Tiến độ tải */}
              {loading && progress && (
                <div className="space-y-1.5 rounded-md border border-[#2a2f3d] bg-[#14161d] px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="flex min-w-0 items-center gap-1.5 text-gray-300">
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-cyan-400" aria-hidden="true" />
                      <span className="truncate font-mono">
                        {progress.giaiDoan === 'html'
                          ? `Đang tải HTML: ${progress.urlHienTai}`
                          : `Đang tải tài nguyên ${progress.daTai}/${progress.tong}: ${progress.urlHienTai}`}
                      </span>
                    </span>
                    {progress.giaiDoan === 'assets' && (
                      <span className="shrink-0 tabular-nums text-cyan-300">{percentDone}%</span>
                    )}
                  </div>
                  {progress.giaiDoan === 'assets' && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#242836]">
                      <div
                        className="h-full rounded-full bg-cyan-500 transition-[width] duration-150"
                        style={{ width: `${percentDone}%` }}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Thông báo lỗi CORS/CSP + phương án dự phòng tức thì */}
              {errorInfo && (
                <div
                  role="alert"
                  data-testid="url-import-error"
                  className={`space-y-2.5 rounded-md border px-3.5 py-3 text-xs ${
                    errorInfo.reason === 'cors'
                      ? 'border-amber-500/40 bg-amber-950/25 text-amber-100'
                      : 'border-rose-500/40 bg-rose-950/30 text-rose-200'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        errorInfo.reason === 'cors' ? 'text-amber-400' : 'text-rose-400'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="space-y-1">
                      <p className="leading-relaxed">{errorInfo.message}</p>
                      {errorInfo.reason === 'cors' && (
                        <p className="text-[11px] text-amber-200/80">
                          Bạn có thể thử qua CORS Proxy do bạn tự cấu hình, hoặc dùng ngay phương án
                          ngoại tuyến Dán mã HTML / Tải file .html.
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      data-testid="use-local-bridge-error-btn"
                      onClick={() => void handleUseLocalBridge(true)}
                      className="rounded border border-cyan-400/45 bg-cyan-500/20 px-2.5 py-1 text-[11px] font-medium text-cyan-100 hover:bg-cyan-500/30"
                    >
                      Dùng Cầu nối local
                    </button>
                    {errorInfo.canTryProxy && (
                      <button
                        type="button"
                        onClick={handleTryProxyAction}
                        className="rounded border border-amber-400/40 bg-amber-500/20 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-500/30"
                      >
                        {proxyInput.trim()
                          ? laProxyNoiBo(proxyInput)
                            ? 'Thử lại qua Cầu nối local'
                            : 'Thử lại bằng CORS Proxy'
                          : 'Cấu hình Cầu nối / Proxy'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={switchToPasteFallback}
                      className="rounded border border-[#3a4052] bg-[#242836] px-2.5 py-1 text-[11px] font-medium text-gray-100 hover:bg-[#2f3547]"
                    >
                      Dán mã HTML
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetErrors();
                        setActiveTab('file');
                      }}
                      className="rounded border border-[#3a4052] bg-[#242836] px-2.5 py-1 text-[11px] font-medium text-gray-100 hover:bg-[#2f3547]"
                    >
                      Tải file .html
                    </button>
                  </div>
                </div>
              )}

              {/* Cấu hình Cầu nối localhost / CORS Proxy tùy chọn */}
              <div className="rounded-md border border-[#2a2e39] bg-[#16181f]">
                <button
                  type="button"
                  onClick={() => setShowProxySettings((s) => !s)}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-[11px] font-medium text-gray-300 hover:text-white"
                >
                  <span className="flex items-center gap-1.5">
                    <Settings2 className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
                    <span>Cầu nối localhost / CORS Proxy (tùy chọn)</span>
                  </span>
                  <span className="text-gray-500">
                    {proxyInput.trim()
                      ? laProxyNoiBo(proxyInput)
                        ? 'Cầu nối local'
                        : 'Đã cấu hình'
                      : showProxySettings
                        ? 'Ẩn'
                        : 'Mở'}
                  </span>
                </button>
                {showProxySettings && (
                  <div className="space-y-2.5 border-t border-[#262a35] px-3 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-gray-300">
                        Không muốn phụ thuộc proxy ngoài? Chạy{' '}
                        <code className="rounded bg-[#14151a] px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                          npm run bridge
                        </code>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="use-local-bridge-btn"
                          onClick={() => void handleUseLocalBridge(false)}
                          className="rounded border border-cyan-500/40 bg-cyan-950/35 px-2 py-1 text-[10px] font-medium text-cyan-200 hover:bg-cyan-900/45"
                        >
                          Dùng Cầu nối local
                        </button>
                        <button
                          type="button"
                          data-testid="check-local-bridge-btn"
                          disabled={bridgeStatus.checking}
                          onClick={() => void handleCheckBridge()}
                          className="rounded border border-[#3a4052] bg-[#242836] px-2 py-1 text-[10px] font-medium text-gray-200 hover:bg-[#2f3547] disabled:opacity-50"
                        >
                          {bridgeStatus.checking ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}
                        </button>
                      </div>
                    </div>

                    {bridgeStatus.message && (
                      <div
                        data-testid="local-bridge-status"
                        className={`rounded border px-2.5 py-1.5 text-[10px] leading-snug ${
                          bridgeStatus.ok
                            ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
                            : 'border-amber-500/35 bg-amber-950/25 text-amber-200'
                        }`}
                      >
                        {bridgeStatus.message}
                      </div>
                    )}

                    <label htmlFor="cors-proxy-input" className="block text-[11px] text-gray-400">
                      Mẫu URL cầu nối / proxy (hỗ trợ <code className="text-cyan-300">{'{url}'}</code>{' '}
                      hoặc nối tham số cuối URL, tự lưu trên máy bạn):
                    </label>
                    <input
                      ref={proxyInputRef}
                      id="cors-proxy-input"
                      type="text"
                      value={proxyInput}
                      onChange={(e) => {
                        setProxyInput(e.target.value);
                        setBridgeStatus({ checking: false });
                      }}
                      placeholder="vd: http://127.0.0.1:4321/?url={url}"
                      className="w-full rounded border border-[#323745] bg-[#14151a] px-2.5 py-1.5 font-mono text-[11px] text-gray-100 placeholder:text-gray-500 focus:border-cyan-500 focus:outline-none"
                    />
                    <p className="flex items-start gap-1.5 text-[10px] leading-snug text-gray-500">
                      <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" aria-hidden="true" />
                      <span>
                        {envDefaultProxy
                          ? 'Đã có URL relay mặc định từ biến VITE_CORS_PROXY_URL. '
                          : 'VietCode không tự gửi URL của bạn qua proxy bên thứ ba khi chưa cấu hình. '}
                        Địa chỉ nội bộ (localhost / IP LAN) chỉ được chuyển tiếp khi bạn dùng Cầu nối localhost trên chính máy mình.
                      </span>
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Dán mã HTML dự phòng */}
          {activeTab === 'paste' && (
            <form onSubmit={handleSubmitPaste} className="space-y-3">
              <p className="text-xs leading-relaxed text-gray-400">
                Mở trang web → nhấn <kbd className="rounded border border-[#323745] bg-[#14151a] px-1 font-mono text-[10px] text-gray-300">Ctrl+U</kbd>{' '}
                (Xem nguồn trang) → sao chép và dán vào đây để chuyển sang tiếng Việt & xem trước ngay.
              </p>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="fallback-base-url" className="mb-1 block text-[11px] text-gray-400">
                    URL gốc để chuẩn hóa link CSS/ảnh (tùy chọn)
                  </label>
                  <input
                    id="fallback-base-url"
                    type="text"
                    value={baseUrlForFallback}
                    onChange={(e) => setBaseUrlForFallback(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full rounded border border-[#323745] bg-[#14151a] px-2.5 py-1.5 text-xs text-gray-100 placeholder:text-gray-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="fallback-file-name" className="mb-1 block text-[11px] text-gray-400">
                    Tên tệp chính
                  </label>
                  <input
                    id="fallback-file-name"
                    type="text"
                    value={fallbackFileName}
                    onChange={(e) => setFallbackFileName(e.target.value)}
                    placeholder="index.html"
                    className="w-full rounded border border-[#323745] bg-[#14151a] px-2.5 py-1.5 font-mono text-xs text-gray-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="paste-html-textarea" className="mb-1 flex justify-between text-[11px] text-gray-400">
                  <span>Mã nguồn HTML</span>
                  <span className="tabular-nums text-gray-500">{pastedHtml.length} ký tự</span>
                </label>
                <textarea
                  id="paste-html-textarea"
                  rows={8}
                  autoFocus
                  value={pastedHtml}
                  onChange={(e) => setPastedHtml(e.target.value)}
                  placeholder={'<!doctype html>\n<html>\n  <head><title>Trang mẫu</title></head>\n  <body><h1>Xin chào!</h1></body>\n</html>'}
                  className="w-full resize-y rounded-md border border-[#323745] bg-[#14151a] p-2.5 font-mono text-xs text-gray-100 placeholder:text-gray-600 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  <span>Nhập &amp; Chạy</span>
                </button>
              </div>
            </form>
          )}

          {/* Tab 3: Tải file .html dự phòng */}
          {activeTab === 'file' && (
            <div className="space-y-3.5">
              <div>
                <label htmlFor="file-base-url" className="mb-1 block text-[11px] text-gray-400">
                  URL gốc của trang (tùy chọn — giúp chuẩn hóa đường dẫn CSS/JS/ảnh tương đối)
                </label>
                <input
                  id="file-base-url"
                  type="text"
                  value={baseUrlForFallback}
                  onChange={(e) => setBaseUrlForFallback(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full rounded border border-[#323745] bg-[#14151a] px-2.5 py-1.5 text-xs text-gray-100 placeholder:text-gray-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#3b4254] bg-[#14161d] px-4 py-8 text-center transition-colors hover:border-cyan-500/70 hover:bg-[#191d28] disabled:opacity-60"
              >
                <Upload className="h-6 w-6 text-cyan-400" aria-hidden="true" />
                <span className="text-xs font-medium text-gray-200">
                  Chọn tệp .html hoặc .htm từ máy của bạn
                </span>
                <span className="text-[11px] text-gray-500">
                  Phân tích cục bộ, tự động lưu IndexedDB và mở ở chế độ Tiếng Việt (tối đa 2 MB)
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".html,.htm,text/html"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handlePickHtmlFile(file);
                  e.target.value = '';
                }}
              />
            </div>
          )}

          {generalError && (
            <div
              role="alert"
              className="rounded-md border border-rose-500/40 bg-rose-950/35 px-3 py-2 text-xs text-rose-200"
            >
              {generalError}
            </div>
          )}

          {/* Tùy chọn tự làm sạch HMR & chạy Live Preview ngay */}
          <div className="space-y-2 border-t border-[#262a35] pt-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-gray-300">
              <input
                type="checkbox"
                checked={stripHmr}
                onChange={(e) => setStripHmr(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-gray-600 bg-[#14151a] text-cyan-500 focus:ring-cyan-500"
              />
              <span>Tự động gỡ overlay HMR / dev &amp; thẻ meta CSP</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-gray-300">
              <input
                type="checkbox"
                checked={autoRunPreview}
                onChange={(e) => setAutoRunPreview(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-gray-600 bg-[#14151a] text-cyan-500 focus:ring-cyan-500"
              />
              <span>Tự động mở Live Preview ngay sau khi nhập xong</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
