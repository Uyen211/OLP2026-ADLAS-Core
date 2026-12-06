// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core
//
// SPDX-License-Identifier: MIT
// @version   1.0.1
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/TLU_TNU
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useCallback, useEffect, useState } from "react";
import { Megaphone, MessageSquare, Paperclip, Pencil, Pin, Plus, Trash2 } from "lucide-react";
import { AnnouncementDetailModal } from "./AnnouncementDetailModal";
import { assessmentService } from "../../../../../services/assessmentService";
import { courseAnnouncementService, type CourseAnnouncement } from "../../../../../services/courseAnnouncementService";
import { useAuthStore } from "../../../../../stores/authStore";
import { showToast } from "../../../components/Toast";
import { ConfirmDialog } from "../../../../../components/ui/ConfirmDialog";

interface Props {
  courseId: string;
  isInstructor: boolean;
}

export const CourseAnnouncementsTab: React.FC<Props> = ({ courseId, isInstructor }) => {
  const me = useAuthStore((s) => s.me);
  const [items, setItems] = useState<CourseAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAnnouncementId, setSelectedAnnouncementId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const selectedAnnouncement = items.find((item) => item.id === selectedAnnouncementId) ?? null;
  const [composerOpen, setComposerOpen] = useState(false);
  const [editing, setEditing] = useState<CourseAnnouncement | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await courseAnnouncementService.list(courseId));
    } catch {
      showToast("error", "Không thể tải bảng tin môn học.");
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setEditing(null);
    setTitle("");
    setContent("");
    setAttachmentUrl("");
    setAttachmentName("");
    setIsPinned(false);
    setComposerOpen(false);
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await assessmentService.uploadFile(file);
      setAttachmentUrl(uploaded.file_url);
      setAttachmentName(uploaded.file_name);
      showToast("success", `Đã đính kèm "${uploaded.file_name}".`);
    } catch {
      showToast("error", "Không thể tải tệp đính kèm.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2 || !content.trim()) {
      showToast("error", "Vui lòng nhập tiêu đề và nội dung thông báo.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        content: content.trim(),
        attachment_url: attachmentUrl || null,
        attachment_name: attachmentName || null,
        is_pinned: isPinned,
      };
      if (editing) {
        await courseAnnouncementService.update(courseId, editing.id, payload);
        showToast("success", "Đã cập nhật bài thông báo.");
      } else {
        await courseAnnouncementService.create(courseId, payload);
        showToast("success", "Đã đăng thông báo và gửi tới toàn bộ sinh viên trong lớp.");
      }
      resetForm();
      await load();
    } catch {
      showToast("error", "Không thể lưu thông báo.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeleteTargetId(null);
    await courseAnnouncementService.remove(courseId, id);
    showToast("success", "Đã xóa bài thông báo.");
    await load();
  };

  const handleTogglePin = async (ann: CourseAnnouncement) => {
    await courseAnnouncementService.update(courseId, ann.id, { is_pinned: !ann.is_pinned });
    await load();
  };

  const handleAddComment = async (annId: string) => {
    const text = (commentDrafts[annId] || "").trim();
    if (!text) return;
    try {
      await courseAnnouncementService.addComment(courseId, annId, text);
      setCommentDrafts((prev) => ({ ...prev, [annId]: "" }));
      await load();
    } catch {
      showToast("error", "Không thể gửi bình luận.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[rgba(15,34,54,0.12)] bg-white p-5 shadow-sm">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#0F2236]">
            <Megaphone className="h-5 w-5 text-[#0284C7]" />
            <span>Bảng tin &amp; Thông báo môn học</span>
          </h2>
          <p className="mt-0.5 text-xs text-[#4A5F75]">
            Giảng viên đăng thông báo, tài liệu kèm theo và trao đổi trực tiếp cùng sinh viên qua bình luận.
          </p>
        </div>
        {isInstructor && (
          <button
            type="button"
            data-tour="announcements-create"
            onClick={() => { resetForm(); setComposerOpen(true); }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2236] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173452]"
          >
            <Plus className="h-4 w-4 text-[#F58B05]" /> Đăng thông báo
          </button>
        )}
      </div>

      {isInstructor && composerOpen && (
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3 rounded-2xl border border-[#7FBBDD] bg-[#F5FBFD] p-5">
          <h3 className="text-sm font-bold text-[#0F2236]">{editing ? "Chỉnh sửa thông báo" : "Đăng thông báo mới"}</h3>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tiêu đề thông báo..."
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0F2236]"
          />
          <textarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Nội dung thông báo gửi tới cả lớp..."
            className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-[#0F2236]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F2236] hover:bg-slate-50">
                <Paperclip className="h-3.5 w-3.5 text-[#0284C7]" />
                <span>{uploading ? "Đang tải..." : attachmentName || "Đính kèm tệp"}</span>
                <input type="file" className="hidden" onChange={(e) => void handleUploadFile(e)} disabled={uploading} />
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#0F2236]">
                <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} />
                <span>Ghim lên đầu bảng tin</span>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={resetForm} className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700">
                Hủy
              </button>
              <button type="submit" disabled={saving || uploading} className="rounded-xl bg-[#0F2236] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173452] disabled:opacity-50">
                {saving ? "Đang lưu..." : editing ? "Lưu thay đổi" : "Đăng & Gửi thông báo"}
              </button>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Đang tải bảng tin...</div>
      ) : items.length === 0 ? (
        <div data-tour="announcements-list" className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Chưa có thông báo nào trong môn học này.
        </div>
      ) : (
        <div data-tour="announcements-list" className="space-y-3">
          {items.map((ann) => (
            <article
              key={ann.id}
              onClick={() => setSelectedAnnouncementId(ann.id)}
              className="cursor-pointer rounded-2xl border border-[rgba(15,34,54,0.12)] bg-white p-4 shadow-xs transition hover:border-[#0284C7]/40 hover:shadow-sm space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {ann.is_pinned && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                        <Pin className="h-3 w-3" /> Đã ghim
                      </span>
                    )}
                    <h3 className="text-base font-bold text-[#0F2236]">{ann.title}</h3>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {ann.author_name} · {new Date(ann.created_at).toLocaleString("vi-VN")}
                  </p>
                </div>
                {isInstructor && (
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button type="button" onClick={() => void handleTogglePin(ann)} title="Ghim / Bỏ ghim" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                      <Pin className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(ann);
                        setTitle(ann.title);
                        setContent(ann.content);
                        setAttachmentUrl(ann.attachment_url || "");
                        setAttachmentName(ann.attachment_name || "");
                        setIsPinned(ann.is_pinned);
                        setComposerOpen(true);
                      }}
                      title="Chỉnh sửa"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => void handleDelete(ann.id)} title="Xóa" className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              <p className="line-clamp-2 text-sm text-slate-600">{ann.content}</p>

              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 font-medium text-[#0284C7]">
                  <MessageSquare className="h-3.5 w-3.5" /> {ann.comments.length} bình luận
                </span>
                {ann.attachment_url && (
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <Paperclip className="h-3.5 w-3.5 text-[#0284C7]" /> {ann.attachment_name || "Tệp đính kèm"}
                  </span>
                )}
                <span className="ml-auto text-[11px] font-semibold text-[#0284C7]">Nhấn để xem chi tiết</span>
              </div>
            </article>
          ))}
        </div>
      )}

      {selectedAnnouncement && (
        <AnnouncementDetailModal
          announcement={selectedAnnouncement}
          isInstructor={isInstructor}
          currentUserId={me?.id}
          commentDraft={commentDrafts[selectedAnnouncement.id] || ""}
          onCommentDraftChange={(val) => setCommentDrafts((p) => ({ ...p, [selectedAnnouncement.id]: val }))}
          onAddComment={() => void handleAddComment(selectedAnnouncement.id)}
          onDeleteComment={(commentId) => void courseAnnouncementService.deleteComment(courseId, selectedAnnouncement.id, commentId).then(load)}
          onTogglePin={() => void handleTogglePin(selectedAnnouncement)}
          onEdit={() => {
            setEditing(selectedAnnouncement);
            setTitle(selectedAnnouncement.title);
            setContent(selectedAnnouncement.content);
            setAttachmentUrl(selectedAnnouncement.attachment_url || "");
            setAttachmentName(selectedAnnouncement.attachment_name || "");
            setIsPinned(selectedAnnouncement.is_pinned);
            setSelectedAnnouncementId(null);
            setComposerOpen(true);
          }}
          onDelete={() => {
            const id = selectedAnnouncement.id;
            setSelectedAnnouncementId(null);
            setDeleteTargetId(id);
          }}
          onClose={() => setSelectedAnnouncementId(null)}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={() => { if (deleteTargetId) void handleDelete(deleteTargetId); }}
        title="Xóa bài thông báo"
        description="Bạn có chắc chắn muốn xóa bài thông báo này? Thao tác không thể hoàn tác."
        confirmLabel="Xóa thông báo"
        variant="danger"
      />
    </div>
  );
};
