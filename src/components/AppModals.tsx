import React from 'react';
import { ConfirmDialog } from './ConfirmDialog';
import { GitHubImportModal } from './GitHubImportModal';
import { ImportConflictDialog } from './ImportConflictDialog';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAUpdatePrompt } from './PWAUpdatePrompt';
import { QuickOpenModal } from './QuickOpenModal';
import { SampleLibraryModal, type LoadSamplesOptions } from './SampleLibraryModal';
import { ShortcutsModal } from './ShortcutsModal';
import { UrlImportModal } from './UrlImportModal';
import type { ChienLuocGopTep } from '../storage/khoDuAn';
import type { ProjectFile } from '../types';

export interface PendingImportState {
  files: ProjectFile[];
  summary: string;
  sourceLabel: string;
  duplicatePaths: string[];
  switchToVi: boolean;
  autoRunPreview?: boolean;
}

interface AppModalsProps {
  files: ProjectFile[];
  activeId: string;
  localFolderName: string | null;
  dirtyFileCount: number;
  quickOpenOpen: boolean;
  shortcutsOpen: boolean;
  githubModalOpen: boolean;
  sampleLibraryOpen: boolean;
  urlModalOpen: boolean;
  pendingImport: PendingImportState | null;
  deleteTarget: ProjectFile | null;
  syncConfirmOpen: boolean;
  clearProjectConfirmOpen: boolean;
  onCloseQuickOpen: () => void;
  onCloseShortcuts: () => void;
  onCloseGitHub: () => void;
  onCloseSampleLibrary: () => void;
  onCloseUrl: () => void;
  onSelectFile: (id: string) => void;
  onOpenExistingSampleFile: (id: string) => void;
  onImportUniversalFiles: (incoming: ProjectFile[], summary: string) => void;
  onImportUrlFiles: (
    incoming: ProjectFile[],
    summary: string,
    sourceLabel: string,
    autoRunPreview: boolean
  ) => void;
  onLoadOfflineSamples: () => void;
  onLoadSamples: (selectedFiles: ProjectFile[], options?: LoadSamplesOptions) => void;
  onResolveImport: (strategy: ChienLuocGopTep) => void;
  onCancelImport: () => void;
  onConfirmDeleteFile: () => void;
  onCancelDeleteFile: () => void;
  onConfirmSyncLocal: () => void;
  onCancelSyncLocal: () => void;
  onConfirmClearProject: () => void;
  onCancelClearProject: () => void;
}

/**
 * Gom toàn bộ hộp thoại, modal và thông báo PWA/offline ra khỏi thân App.tsx.
 */
export const AppModals: React.FC<AppModalsProps> = ({
  files,
  activeId,
  localFolderName,
  dirtyFileCount,
  quickOpenOpen,
  shortcutsOpen,
  githubModalOpen,
  sampleLibraryOpen,
  urlModalOpen,
  pendingImport,
  deleteTarget,
  syncConfirmOpen,
  clearProjectConfirmOpen,
  onCloseQuickOpen,
  onCloseShortcuts,
  onCloseGitHub,
  onCloseSampleLibrary,
  onCloseUrl,
  onSelectFile,
  onOpenExistingSampleFile,
  onImportUniversalFiles,
  onImportUrlFiles,
  onLoadOfflineSamples,
  onLoadSamples,
  onResolveImport,
  onCancelImport,
  onConfirmDeleteFile,
  onCancelDeleteFile,
  onConfirmSyncLocal,
  onCancelSyncLocal,
  onConfirmClearProject,
  onCancelClearProject,
}) => (
  <>
    <QuickOpenModal
      open={quickOpenOpen}
      files={files}
      activeFileId={activeId}
      onSelectFile={onSelectFile}
      onClose={onCloseQuickOpen}
    />

    <ShortcutsModal open={shortcutsOpen} onClose={onCloseShortcuts} />

    <GitHubImportModal
      open={githubModalOpen}
      onClose={onCloseGitHub}
      onImportFiles={onImportUniversalFiles}
      onLoadOfflineSamples={onLoadOfflineSamples}
    />

    <SampleLibraryModal
      open={sampleLibraryOpen}
      files={files}
      onClose={onCloseSampleLibrary}
      onLoadSamples={onLoadSamples}
      onOpenExistingFile={onOpenExistingSampleFile}
    />

    <UrlImportModal
      open={urlModalOpen}
      onClose={onCloseUrl}
      onImportFiles={onImportUrlFiles}
    />

    <ImportConflictDialog
      open={Boolean(pendingImport)}
      sourceLabel={pendingImport?.sourceLabel ?? ''}
      totalIncoming={pendingImport?.files.length ?? 0}
      duplicatePaths={pendingImport?.duplicatePaths ?? []}
      onResolve={onResolveImport}
      onCancel={onCancelImport}
    />

    <ConfirmDialog
      open={Boolean(deleteTarget)}
      title="Xóa tệp khỏi dự án?"
      description={
        deleteTarget
          ? localFolderName && deleteTarget.localPath
            ? `Bạn có chắc muốn xóa "${deleteTarget.name}"? Thao tác này sẽ xóa trực tiếp tệp trên ổ đĩa trong thư mục "${localFolderName}".`
            : `Bạn có chắc muốn xóa "${deleteTarget.name}"? Thao tác này sẽ xóa tệp khỏi bộ nhớ trình duyệt (IndexedDB).`
          : ''
      }
      confirmLabel="Xóa tệp"
      onConfirm={onConfirmDeleteFile}
      onCancel={onCancelDeleteFile}
    />

    <ConfirmDialog
      open={syncConfirmOpen}
      title="Đồng bộ lại thư mục cục bộ?"
      description={`Đang có ${dirtyFileCount} tệp có chỉnh sửa chưa lưu ra ổ đĩa. Nếu đồng bộ lại ngay, các thay đổi chưa lưu đó sẽ bị thay thế bằng bản trên máy tính.`}
      confirmLabel="Vẫn đồng bộ lại"
      onConfirm={onConfirmSyncLocal}
      onCancel={onCancelSyncLocal}
    />

    <ConfirmDialog
      open={clearProjectConfirmOpen}
      title="Dọn sạch toàn bộ tệp?"
      description={`Bạn có chắc muốn xóa toàn bộ ${files.length} tệp hiện có khỏi bộ nhớ trình duyệt (IndexedDB) để tải dự án mới? Bạn có thể xuất ZIP sao lưu trước nếu cần.`}
      confirmLabel="Dọn sạch dự án"
      onConfirm={onConfirmClearProject}
      onCancel={onCancelClearProject}
    />

    <OfflineIndicator />
    <PWAUpdatePrompt />
  </>
);
