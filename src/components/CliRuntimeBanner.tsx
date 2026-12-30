import React, { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';
import { layProfileNgonNgu } from '../transpiler/universal/universalEngine';
import type { TargetLang, UniversalLang } from '../types';

interface CliRuntimeBannerProps {
  targetLang: TargetLang;
  isUniversalFile: boolean;
  universalLang?: UniversalLang;
  activeFileName: string;
  pyodideReady: boolean;
  isRunningPython: boolean;
  onOpenCodeTab: () => void;
}

function tenFileDichMau(activeFileName: string, targetLang: TargetLang): string {
  const base = activeFileName.replace(/(\.(py|html|tsx?|rs|cpp|c))?\.vn$/i, '') || 'chuong_trinh';
  if (targetLang === 'typescript') return `${base}.ts`;
  if (targetLang === 'rust') return `${base}.rs`;
  if (targetLang === 'c') return `${base}.c`;
  if (targetLang === 'cpp') return `${base}.cpp`;
  return activeFileName;
}

/**
 * Thẻ thông tin gọn ở đầu Terminal trong chế độ CLI (Python Pyodide hoặc lệnh biên dịch Rust/C/C++).
 */
export const CliRuntimeBanner: React.FC<CliRuntimeBannerProps> = ({
  targetLang,
  isUniversalFile,
  universalLang,
  activeFileName,
  pyodideReady,
  isRunningPython,
  onOpenCodeTab,
}) => {
  const [copiedCmd, setCopiedCmd] = useState(false);

  const profile = isUniversalFile && universalLang
    ? layProfileNgonNgu(universalLang)
    : targetLang === 'rust' || targetLang === 'c' || targetLang === 'cpp'
      ? layProfileNgonNgu(targetLang)
      : null;

  if (profile && profile.runtime === 'external') {
    const targetFile = isUniversalFile ? activeFileName : tenFileDichMau(activeFileName, targetLang);
    const rawCmd = profile.runCommandHint?.replace('{file}', targetFile) ?? '';
    const match = rawCmd.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
    const cleanCmd = match ? match[1].trim() : rawCmd.trim();
    const note = match ? match[2].trim() : '';

    const handleCopy = async () => {
      if (!cleanCmd) return;
      try {
        await navigator.clipboard.writeText(cleanCmd);
        setCopiedCmd(true);
        window.setTimeout(() => setCopiedCmd(false), 1500);
      } catch {
        // Bỏ qua nếu môi trường chặn clipboard
      }
    };

    return (
      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-medium text-gray-200">
            <Terminal className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span>Chạy {profile.label} cục bộ / CI</span>
          </span>
          <button
            type="button"
            onClick={onOpenCodeTab}
            className="text-[11px] font-medium text-blue-300 hover:text-blue-200 hover:underline"
          >
            Xem {isUniversalFile ? 'mã gốc' : 'mã đích'}
          </button>
        </div>
        <div className="flex items-center justify-between gap-2 rounded border border-[#323745] bg-[#14151a] px-2.5 py-1.5">
          <code className="min-w-0 overflow-x-auto whitespace-nowrap font-mono text-[11px] text-emerald-300">
            {cleanCmd}
          </code>
          <button
            type="button"
            onClick={handleCopy}
            className="flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[11px] text-gray-300 hover:bg-[#262a35]"
          >
            {copiedCmd ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                <span>Đã chép</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>Chép lệnh</span>
              </>
            )}
          </button>
        </div>
        {note && <p className="text-[11px] text-gray-500">Gợi ý: {note}</p>}
      </div>
    );
  }

  if (targetLang === 'python') {
    return (
      <div className="flex items-center justify-between gap-2 text-[11px] text-gray-400">
        <span>
          {isRunningPython
            ? 'Đang chạy mã Python qua Pyodide (WebAssembly)...'
            : pyodideReady
              ? 'Pyodide đã nạp sẵn và sẵn sàng chạy offline.'
              : 'Lần chạy Python đầu tiên sẽ tải Pyodide (~15–20MB) và tự lưu đệm offline.'}
        </span>
        <button
          type="button"
          onClick={onOpenCodeTab}
          className="shrink-0 font-medium text-blue-300 hover:text-blue-200 hover:underline"
        >
          Soi mã Python
        </button>
      </div>
    );
  }

  return null;
};
