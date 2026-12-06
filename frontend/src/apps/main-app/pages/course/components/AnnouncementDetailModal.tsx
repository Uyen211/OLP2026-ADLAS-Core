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

import React from "react";
import { MessageSquare, Paperclip, Pencil, Pin, Send, Trash2 } from "lucide-react";
import type { CourseAnnouncement } from "../../../../../services/courseAnnouncementService";

interface AnnouncementDetailModalProps {
  announcement: CourseAnnouncement;
  isInstructor: boolean;
  currentUserId?: string;
  commentDraft: string;
  onCommentDraftChange: (value: string) => void;
  onAddComment: () => void;
  onDeleteComment: (commentId: string) => void;
  onTogglePin: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export const AnnouncementDetailModal: React.FC<AnnouncementDetailModalProps> = ({
  announcement,
  isInstructor,
  currentUserId,
  commentDraft,
  onCommentDraftChange,
  onAddComment,
  onDeleteComment,
  onTogglePin,
  onEdit,
  onDelete,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {announcement.is_pinned && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  <Pin className="h-3 w-3" /> Đã ghim
                </span>
              )}
              <h3 className="text-lg font-bold text-[#0F2236]">{announcement.title}</h3>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {announcement.author_name} · {new Date(announcement.created_at).toLocaleString("vi-VN")}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {isInstructor && (
              <>
                <button type="button" onClick={onTogglePin} title="Ghim / Bỏ ghim" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                  <Pin className="h-4 w-4" />
                </button>
                <button type="button" onClick={onEdit} title="Chỉnh sửa" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                  <Pencil className="h-4 w-4" />
                </button>
                <button type="button" onClick={onDelete} title="Xóa" className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50">
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              title="Đóng"
              className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100"
            >
              Đóng
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-[#1E293B]">{announcement.content}</div>
          {announcement.attachment_url && (
            <a
              href={announcement.attachment_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#7FBBDD] bg-[#EAF6FA] px-3 py-1.5 text-xs font-semibold text-[#0F2236] hover:bg-[#d7eff7]"
            >
              <Paperclip className="h-3.5 w-3.5 text-[#0284C7]" />
              <span>{announcement.attachment_name || "Tệp đính kèm"}</span>
            </a>
          )}

          <div className="space-y-2.5 border-t border-slate-100 pt-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <MessageSquare className="h-3.5 w-3.5 text-[#0284C7]" /> Bình luận ({announcement.comments.length})
            </p>
            {announcement.comments.length === 0 ? (
              <p className="text-xs text-slate-400">Chưa có bình luận nào.</p>
            ) : (
              announcement.comments.map((c) => (
                <div key={c.id} className="flex items-start justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs">
                  <div>
                    <span className="font-bold text-[#0F2236]">{c.author_name}</span>
                    <span className="ml-1.5 text-[10px] text-slate-500">
                      ({c.author_role === "INSTRUCTOR" ? "Giảng viên" : "Sinh viên"}) · {new Date(c.created_at).toLocaleString("vi-VN")}
                    </span>
                    <p className="mt-1 whitespace-pre-wrap text-slate-700">{c.content}</p>
                  </div>
                  {(isInstructor || c.author_id === currentUserId) && (
                    <button
                      type="button"
                      onClick={() => onDeleteComment(c.id)}
                      className="text-slate-400 hover:text-rose-600"
                      title="Xóa bình luận"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <input
            type="text"
            value={commentDraft}
            onChange={(e) => onCommentDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onAddComment();
              }
            }}
            placeholder="Viết bình luận trao đổi với giảng viên và lớp..."
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#0284C7] focus:outline-none"
          />
          <button
            type="button"
            onClick={onAddComment}
            className="inline-flex items-center gap-1 rounded-xl bg-[#0F2236] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#173452]"
          >
            <Send className="h-3.5 w-3.5" /> Gửi
          </button>
        </div>
      </div>
    </div>
  );
};
