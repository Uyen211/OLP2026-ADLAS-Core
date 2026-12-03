// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useCallback, useEffect, useState } from "react";
import { LayoutList, Megaphone, MessageSquare, Paperclip, Pencil, Pin, Plus, Send, Trash2 } from "lucide-react";
import { assessmentService } from "../../../../../services/assessmentService";
import { courseAnnouncementService, type CourseAnnouncement } from "../../../../../services/courseAnnouncementService";
import { useAuthStore } from "../../../../../stores/authStore";
import { showToast } from "../../../components/Toast";

interface Props {
  courseId: string;
  isInstructor: boolean;
}

export const CourseAnnouncementsTab: React.FC<Props> = ({ courseId, isInstructor }) => {
  const me = useAuthStore((s) => s.me);
  const [items, setItems] = useState<CourseAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"compact" | "detail">("detail");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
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
    if (!window.confirm("Xóa bài thông báo này?")) return;
    await courseAnnouncementService.remove(courseId, id);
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
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode("compact")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 ${viewMode === "compact" ? "bg-white text-[#0F2236] shadow-xs" : "text-slate-600"}`}
            >
              <LayoutList className="h-3.5 w-3.5" /> Gọn
            </button>
            <button
              type="button"
              onClick={() => setViewMode("detail")}
              className={`rounded-lg px-3 py-1.5 ${viewMode === "detail" ? "bg-white text-[#0F2236] shadow-xs" : "text-slate-600"}`}
            >
              Chi tiết
            </button>
          </div>
          {isInstructor && (
            <button
              type="button"
              onClick={() => { resetForm(); setComposerOpen(true); }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2236] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173452]"
            >
              <Plus className="h-4 w-4 text-[#F58B05]" /> Đăng thông báo
            </button>
          )}
        </div>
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
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Chưa có thông báo nào trong môn học này.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((ann) => {
            const showFull = viewMode === "detail" || Boolean(expandedIds[ann.id]);
            return (
              <article key={ann.id} className="rounded-2xl border border-[rgba(15,34,54,0.12)] bg-white p-5 shadow-xs space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {ann.is_pinned && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 border border-amber-200">
                          <Pin className="h-3 w-3" /> Đã ghim
                        </span>
                      )}
                      <h3 className="text-base font-bold text-[#0F2236]">{ann.title}</h3>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {ann.author_name} · {new Date(ann.created_at).toLocaleString("vi-VN")}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {viewMode === "compact" && (
                      <button
                        type="button"
                        onClick={() => setExpandedIds((p) => ({ ...p, [ann.id]: !p[ann.id] }))}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#0284C7] hover:bg-slate-50"
                      >
                        {showFull ? "Thu gọn" : `Xem chi tiết (${ann.comments.length} bình luận)`}
                      </button>
                    )}
                    {isInstructor && (
                      <>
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
                      </>
                    )}
                  </div>
                </div>

                {!showFull ? (
                  <p className="line-clamp-1 text-sm text-slate-600">{ann.content}</p>
                ) : (
                  <>
                    <div className="whitespace-pre-wrap text-sm leading-relaxed text-[#1E293B]">{ann.content}</div>
                    {ann.attachment_url && (
                      <a href={ann.attachment_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-[#7FBBDD] bg-[#EAF6FA] px-3 py-1.5 text-xs font-semibold text-[#0F2236] hover:bg-[#d7eff7]">
                        <Paperclip className="h-3.5 w-3.5 text-[#0284C7]" />
                        <span>{ann.attachment_name || "Tệp đính kèm"}</span>
                      </a>
                    )}
                    <div className="border-t border-slate-100 pt-3 space-y-2.5">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <MessageSquare className="h-3.5 w-3.5 text-[#0284C7]" /> Bình luận ({ann.comments.length})
                      </p>
                      {ann.comments.map((c) => (
                        <div key={c.id} className="flex items-start justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs">
                          <div>
                            <span className="font-bold text-[#0F2236]">{c.author_name}</span>
                            <span className="ml-1.5 text-[10px] text-slate-500">
                              ({c.author_role === "INSTRUCTOR" ? "Giảng viên" : "Sinh viên"}) · {new Date(c.created_at).toLocaleString("vi-VN")}
                            </span>
                            <p className="mt-1 whitespace-pre-wrap text-slate-700">{c.content}</p>
                          </div>
                          {(isInstructor || c.author_id === me?.id) && (
                            <button
                              type="button"
                              onClick={() => void courseAnnouncementService.deleteComment(courseId, ann.id, c.id).then(load)}
                              className="text-slate-400 hover:text-rose-600"
                              title="Xóa bình luận"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={commentDrafts[ann.id] || ""}
                          onChange={(e) => setCommentDrafts((p) => ({ ...p, [ann.id]: e.target.value }))}
                          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void handleAddComment(ann.id); } }}
                          placeholder="Viết bình luận trao đổi với giảng viên và lớp..."
                          className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#0284C7] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleAddComment(ann.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#0F2236] px-3 py-2 text-xs font-semibold text-white hover:bg-[#173452]"
                        >
                          <Send className="h-3.5 w-3.5" /> Gửi
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
