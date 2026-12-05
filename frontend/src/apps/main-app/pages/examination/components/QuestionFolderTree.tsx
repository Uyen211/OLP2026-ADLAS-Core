// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useState } from "react";
import { Folder, FolderPlus, Trash2, ChevronRight, ChevronDown, Layers } from "lucide-react";
import { Button, ConfirmDialog, GlassSurfaceCard, Modal } from "../../../../../components/ui";
import type { QuestionFolderResponse, QuestionFolderStatsResponse } from "../../../../../types/examination";

export interface QuestionFolderTreeProps {
  folders: QuestionFolderResponse[];
  selectedFolderId?: string | null;
  stats?: QuestionFolderStatsResponse;
  onSelectFolder: (folderId: string | null) => void;
  onCreateFolder: (name: string, parentId?: string | null) => Promise<void>;
  onDeleteFolder: (folderId: string) => Promise<void>;
}

export const QuestionFolderTree: React.FC<QuestionFolderTreeProps> = ({
  folders,
  selectedFolderId,
  stats,
  onSelectFolder,
  onCreateFolder,
  onDeleteFolder,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteFolderTarget, setDeleteFolderTarget] = useState<{ id: string; name: string } | null>(null);
  const [newFolderName, setNewFolderName] = useState("");
  const [parentFolderId, setParentFolderId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});

  const toggleCollapse = (folderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsedMap((prev) => ({ ...prev, [folderId]: !prev[folderId] }));
  };

  const handleOpenCreateModal = (parentId: string | null = null, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setParentFolderId(parentId);
    setNewFolderName("");
    setModalOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    setIsSubmitting(true);
    try {
      await onCreateFolder(newFolderName.trim(), parentFolderId);
      setModalOpen(false);
      setNewFolderName("");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Nhóm thư mục gốc và thư mục con
  const rootFolders = folders.filter((f) => !f.parent_folder_id);
  const getSubFolders = (parentId: string) => folders.filter((f) => f.parent_folder_id === parentId);

  return (
    <GlassSurfaceCard variant="glass" padding="none" className="overflow-hidden">
      <div className="p-3.5 bg-white/60 border-b border-[rgba(15,23,42,0.08)] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#0284C7]" />
          <h3 className="text-sm font-bold text-[#0F172A]">Thư mục câu hỏi</h3>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => handleOpenCreateModal(null)}
          title="Tạo thư mục mới"
          leftIcon={<FolderPlus className="w-3.5 h-3.5" />}
        >
          Thêm
        </Button>
      </div>

      <div className="p-2.5 space-y-1">
        {/* Mục Tất cả câu hỏi */}
        <div
          onClick={() => onSelectFolder(null)}
          className={`flex items-center justify-between px-3 py-2 rounded-[10px] text-xs font-semibold cursor-pointer transition-colors ${
            selectedFolderId === null
              ? "bg-sky-50 text-[#0284C7] font-bold"
              : "text-[#0F172A] hover:bg-white/70"
          }`}
        >
          <div className="flex items-center gap-2">
            <Folder className="w-4 h-4 text-[#0284C7]" />
            <span>Tất cả câu hỏi</span>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-mono tabular-nums">
            {stats?.total_questions || 0}
          </span>
        </div>

        {/* Cây thư mục */}
        {rootFolders.map((rf) => {
          const subFolders = getSubFolders(rf.id);
          const isCollapsed = collapsedMap[rf.id];
          const isSelected = selectedFolderId === rf.id;
          const count = stats?.by_folder?.[rf.id] || 0;

          return (
            <div key={rf.id} className="space-y-1">
              <div
                onClick={() => onSelectFolder(rf.id)}
                className={`group flex items-center justify-between px-3 py-2 rounded-[10px] text-xs font-semibold cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-sky-50 text-[#0284C7] font-bold"
                    : "text-[#0F172A] hover:bg-white/70"
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  {subFolders.length > 0 ? (
                    <button
                      type="button"
                      onClick={(e) => toggleCollapse(rf.id, e)}
                      className="p-0.5 hover:bg-black/5 rounded"
                      aria-label="Thu gọn hoặc mở rộng thư mục"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="w-3.5 h-3.5 text-[#64748B]" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
                      )}
                    </button>
                  ) : (
                    <span className="w-3.5" />
                  )}
                  <Folder className="w-4 h-4 text-[#0284C7] shrink-0" />
                  <span className="truncate">{rf.folder_name}</span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-1.5 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-mono tabular-nums">
                    {count}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => handleOpenCreateModal(rf.id, e)}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:text-[#0284C7] transition-opacity"
                    title="Thêm thư mục con"
                  >
                    <FolderPlus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteFolderTarget({ id: rf.id, name: rf.folder_name });
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-600 transition-opacity"
                    title="Xóa thư mục"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Subfolders */}
              {!isCollapsed && subFolders.length > 0 && (
                <div className="pl-5 space-y-1 border-l-2 border-sky-200 ml-4">
                  {subFolders.map((sub) => {
                    const isSubSelected = selectedFolderId === sub.id;
                    const subCount = stats?.by_folder?.[sub.id] || 0;

                    return (
                      <div
                        key={sub.id}
                        onClick={() => onSelectFolder(sub.id)}
                        className={`group flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                          isSubSelected
                            ? "bg-sky-50 text-[#0284C7] font-bold"
                            : "text-[#475569] hover:text-[#0F172A] hover:bg-white/70"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 truncate">
                          <Folder className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <span className="truncate">{sub.folder_name}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="px-1.5 py-0.2 rounded-full bg-white border border-slate-200 text-[10px] font-mono tabular-nums">
                            {subCount}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteFolderTarget({ id: sub.id, name: sub.folder_name });
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-600 transition-opacity"
                            title="Xóa thư mục con"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Modal tạo thư mục */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={parentFolderId ? "Tạo thư mục con" : "Tạo thư mục mới"}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">Tên thư mục</label>
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Ví dụ: Chương 1 - Giới thiệu hệ thống"
              required
              autoFocus
              className="h-10 w-full rounded-[10px] border border-slate-300 bg-white px-3 text-sm text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting || !newFolderName.trim()}>
              {isSubmitting ? "Đang tạo…" : "Xác nhận tạo"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteFolderTarget)}
        onClose={() => setDeleteFolderTarget(null)}
        onConfirm={() => {
          if (deleteFolderTarget) {
            void onDeleteFolder(deleteFolderTarget.id);
            setDeleteFolderTarget(null);
          }
        }}
        title="Xóa thư mục câu hỏi"
        description={`Bạn có chắc chắn muốn xóa thư mục "${deleteFolderTarget?.name ?? ""}"?`}
        confirmLabel="Xóa thư mục"
        variant="danger"
      />
    </GlassSurfaceCard>
  );
};
