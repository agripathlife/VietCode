import React, { useEffect, useMemo } from 'react';
import { BookOpen, Check, Download, FileCode2, FolderOpen, RefreshCw, X } from 'lucide-react';
import { chuanHoaKhoaTepMau, taoDanhMucMau } from '../data/danhMucMau';
import type { ProjectFile } from '../types';

export interface LoadSamplesOptions {
  overwrite?: boolean;
  openFirst?: boolean;
  label?: string;
}

interface SampleLibraryModalProps {
  open: boolean;
  files: ProjectFile[];
  onClose: () => void;
  onLoadSamples: (samples: ProjectFile[], options?: LoadSamplesOptions) => void;
  onOpenExistingFile: (fileId: string) => void;
}

type TrangThaiTepMau =
  | { kind: 'missing' }
  | { kind: 'same'; existingId: string }
  | { kind: 'diff'; existingId: string };

/**
 * Hộp thoại "Nạp mẫu" tập trung duy nhất cho mọi tệp mẫu trong VNCODE:
 * hỗ trợ nạp toàn bộ, nạp từng nhóm, nạp từng tệp và cập nhật bản cũ trong workspace.
 */
export const SampleLibraryModal: React.FC<SampleLibraryModalProps> = ({
  open,
  files,
  onClose,
  onLoadSamples,
  onOpenExistingFile,
}) => {
  const groups = useMemo(() => taoDanhMucMau(), []);

  const existingByPath = useMemo(() => {
    const map = new Map<string, ProjectFile>();
    for (const file of files) {
      map.set(chuanHoaKhoaTepMau(file), file);
    }
    return map;
  }, [files]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const stats = useMemo(() => {
    const missingFiles: ProjectFile[] = [];
    const outdatedFiles: ProjectFile[] = [];
    let total = 0;

    for (const group of groups) {
      for (const sample of group.files) {
        total += 1;
        const existing = existingByPath.get(chuanHoaKhoaTepMau(sample));
        if (!existing) {
          missingFiles.push(sample);
        } else if (existing.content !== sample.content) {
          outdatedFiles.push(sample);
        }
      }
    }

    return { total, missingFiles, outdatedFiles };
  }, [groups, existingByPath]);

  if (!open) return null;

  const layTrangThai = (sample: ProjectFile): TrangThaiTepMau => {
    const existing = existingByPath.get(chuanHoaKhoaTepMau(sample));
    if (!existing) return { kind: 'missing' };
    if (existing.content !== sample.content) return { kind: 'diff', existingId: existing.id };
    return { kind: 'same', existingId: existing.id };
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sample-lib-title"
      data-testid="sample-library-modal"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-lg border border-[#2f3441] bg-[#1a1c23] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2a2e39] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <BookOpen className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="sample-lib-title" className="text-sm font-semibold text-gray-100">
                Kho mẫu VNCODE
              </h2>
              <p className="text-[11px] text-gray-400">
                Toàn bộ {stats.total} tệp mẫu tập trung tại một nơi — nạp lẻ, theo nhóm hoặc cập nhật bản cũ.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {stats.missingFiles.length > 0 && (
              <button
                type="button"
                data-testid="load-all-missing-samples-btn"
                onClick={() => {
                  onLoadSamples(stats.missingFiles, {
                    overwrite: false,
                    openFirst: true,
                    label: `toàn bộ ${stats.missingFiles.length} tệp mẫu còn thiếu`,
                  });
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-500"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nạp tất cả còn thiếu ({stats.missingFiles.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng kho mẫu"
              className="rounded p-1 text-gray-400 hover:bg-[#262a35] hover:text-gray-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {groups.map((group) => {
            const missingInGroup = group.files.filter((s) => layTrangThai(s).kind === 'missing');
            const diffInGroup = group.files.filter((s) => layTrangThai(s).kind === 'diff');

            return (
              <section
                key={group.id}
                className="overflow-hidden rounded-md border border-[#2b303e] bg-[#14161d]"
              >
                {/* Group header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252a36] bg-[#181b24] px-3.5 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-semibold text-gray-100">{group.title}</h3>
                      <span className="text-[11px] tabular-nums text-gray-500">{group.badge}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-gray-400">{group.description}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {diffInGroup.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          onLoadSamples(diffInGroup, {
                            overwrite: true,
                            openFirst: true,
                            label: `cập nhật ${diffInGroup.length} tệp trong nhóm "${group.title}"`,
                          });
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-950/35 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition-colors hover:bg-amber-900/45"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        <span>Cập nhật ({diffInGroup.length})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const target = missingInGroup.length > 0 ? missingInGroup : group.files;
                        onLoadSamples(target, {
                          overwrite: false,
                          openFirst: true,
                          label:
                            missingInGroup.length > 0
                              ? `nhóm "${group.title}" (${missingInGroup.length} tệp mới)`
                              : `nhóm "${group.title}"`,
                        });
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded border border-[#323745] bg-[#222633] px-2.5 py-1 text-[11px] font-medium text-blue-300 transition-colors hover:bg-[#2a3040]"
                    >
                      <FolderOpen className="h-3 w-3" aria-hidden="true" />
                      <span>
                        {missingInGroup.length > 0
                          ? `Nạp nhóm (${missingInGroup.length})`
                          : 'Mở nhóm'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Files list */}
                <div className="divide-y divide-[#1f232f]">
                  {group.files.map((sample) => {
                    const status = layTrangThai(sample);
                    const displayPath = sample.folder
                      ? `${sample.folder}/${sample.name}`
                      : sample.name;

                    return (
                      <div
                        key={sample.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs transition-colors hover:bg-[#1c202b]"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <FileCode2 className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                          <span className="truncate font-mono text-gray-200">{displayPath}</span>
                          {status.kind === 'same' && (
                            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-emerald-400">
                              <Check className="h-3 w-3" aria-hidden="true" />
                              Đã có
                            </span>
                          )}
                          {status.kind === 'diff' && (
                            <span className="shrink-0 text-[11px] text-amber-300">
                              Có bản mới
                            </span>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {status.kind === 'missing' && (
                            <button
                              type="button"
                              onClick={() => {
                                onLoadSamples([sample], {
                                  overwrite: false,
                                  openFirst: true,
                                  label: displayPath,
                                });
                                onClose();
                              }}
                              className="rounded border border-blue-500/40 bg-blue-950/35 px-2.5 py-1 text-[11px] font-medium text-blue-200 transition-colors hover:bg-blue-900/45"
                            >
                              Nạp &amp; mở
                            </button>
                          )}

                          {status.kind === 'diff' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  onLoadSamples([sample], {
                                    overwrite: true,
                                    openFirst: true,
                                    label: `cập nhật ${displayPath}`,
                                  });
                                  onClose();
                                }}
                                className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-950/35 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition-colors hover:bg-amber-900/45"
                              >
                                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                                <span>Cập nhật</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onOpenExistingFile(status.existingId);
                                  onClose();
                                }}
                                className="rounded border border-[#323745] bg-[#222633] px-2.5 py-1 text-[11px] font-medium text-gray-200 transition-colors hover:bg-[#2c3142]"
                              >
                                Mở
                              </button>
                            </>
                          )}

                          {status.kind === 'same' && (
                            <button
                              type="button"
                              onClick={() => {
                                onOpenExistingFile(status.existingId);
                                onClose();
                              }}
                              className="rounded border border-[#323745] bg-[#222633] px-2.5 py-1 text-[11px] font-medium text-gray-200 transition-colors hover:bg-[#2c3142]"
                            >
                              Mở
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2a2e39] px-5 py-3 text-[11px] text-gray-400">
          <span>
            {stats.missingFiles.length === 0 && stats.outdatedFiles.length === 0
              ? 'Tất cả tệp mẫu đã có và đang ở phiên bản mới nhất.'
              : `Còn thiếu ${stats.missingFiles.length} tệp · Có ${stats.outdatedFiles.length} tệp có bản mới hơn.`}
          </span>
          <div className="flex items-center gap-2">
            {stats.outdatedFiles.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onLoadSamples(stats.outdatedFiles, {
                    overwrite: true,
                    openFirst: true,
                    label: `cập nhật ${stats.outdatedFiles.length} tệp mẫu mới nhất`,
                  });
                  onClose();
                }}
                className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-950/35 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition-colors hover:bg-amber-900/45"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Cập nhật tất cả ({stats.outdatedFiles.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-[#323745] px-3 py-1 text-[11px] font-medium text-gray-300 hover:bg-[#242731]"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
