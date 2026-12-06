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
import { Link } from "react-router-dom";
import { Plus, Trash2, Calendar, Award, ChevronDown, ChevronRight, Edit3 } from "lucide-react";
import type { MilestoneResponse, MilestoneCreateRequest, Submission } from "../../../../../../types/assessment";
import { assessmentService } from "../../../../../../services/assessmentService";
import { showToast } from "../../../../components/Toast";
import { MilestoneSubmissionDetails } from "./MilestoneSubmissionDetails";

interface MilestoneManagerProps {
  courseId?: string;
  assignmentId?: string;
  milestones: MilestoneResponse[];
  submissions?: Submission[];
  maxPoints?: number;
  canEdit: boolean;
  submissionScheduleMode?: string;
  onRefresh: () => void;
  onAddMilestone: (data: MilestoneCreateRequest) => Promise<void>;
  onDeleteMilestone: (milestoneId: string) => Promise<void>;
}

export const MilestoneManager: React.FC<MilestoneManagerProps> = ({
  courseId = "",
  assignmentId,
  milestones,
  submissions = [],
  maxPoints = 10,
  canEdit,
  submissionScheduleMode,
  onRefresh,
  onAddMilestone,
  onDeleteMilestone,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [weight, setWeight] = useState(25);
  const [gradeCategory, setGradeCategory] = useState<"ASSIGNMENT" | "MIDTERM" | "FINAL" | "NONE">("ASSIGNMENT");
  const [dueDate, setDueDate] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  const resetForm = () => {
    setTitle("");
    setWeight(25);
    setGradeCategory("ASSIGNMENT");
    setDueDate("");
    setDescription("");
    setEditingId(null);
    setIsAdding(false);
  };

  const startEdit = (ms: MilestoneResponse) => {
    setEditingId(ms.id);
    setTitle(ms.title);
    setWeight(ms.weight_percent ?? 0);
    setGradeCategory(
      ms.is_graded === false
        ? "NONE"
        : (ms.grade_category as "ASSIGNMENT" | "MIDTERM" | "FINAL") || "ASSIGNMENT"
    );
    setDueDate(ms.due_date ? new Date(ms.due_date).toISOString().slice(0, 16) : "");
    setDescription(ms.note || "");
    setIsAdding(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate) return;
    setLoading(true);
    const payload: MilestoneCreateRequest = {
      title: title.trim(),
      weight_percent: gradeCategory === "NONE" ? 0 : weight,
      is_graded: gradeCategory !== "NONE",
      grade_category: gradeCategory === "NONE" ? null : gradeCategory,
      due_date: new Date(dueDate).toISOString(),
      note: description.trim() || undefined,
      sort_order: editingId
        ? milestones.find((m) => m.id === editingId)?.sort_order ?? 1
        : milestones.length + 1,
    };
    try {
      if (editingId && assignmentId) {
        await assessmentService.updateMilestone(assignmentId, editingId, payload);
      } else {
        await onAddMilestone(payload);
      }
      resetForm();
      onRefresh();
    } catch (err: any) {
      showToast("error", "Không thể lưu mốc tiến độ: " + (err?.message || "vui lòng thử lại sau."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[rgba(15,34,54,0.12)] bg-white p-6 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[rgba(15,34,54,0.08)] pb-4">
        <div>
          <h3 className="text-base font-bold text-[#0F2236] flex items-center gap-2">
            <span>Tiến độ &amp; Các mốc đồ án (Milestones)</span>
            <span className="rounded-full bg-[#EAF6FA] px-2.5 py-0.5 text-xs font-bold text-[#0F2236] border border-[#7FBBDD]">
              {milestones.length} mốc
            </span>
          </h3>
          <p className="text-xs text-[#4A5F75] mt-0.5">
            Mỗi mốc có trọng số điểm, hạn chót và trạng thái duyệt cho toàn bộ nhóm sinh viên.
          </p>
        </div>

        {canEdit && submissionScheduleMode !== "SINGLE" && (
          <button
            type="button"
            onClick={() => setIsAdding(!isAdding)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-xs font-semibold bg-[#0F2236] text-white hover:bg-[#173452] shadow-sm transition-colors"
          >
            <Plus className="h-4 w-4 text-[#F58B05]" />
            <span>Thêm mốc tiến độ</span>
          </button>
        )}
      </div>

      {isAdding && (
        <form onSubmit={handleCreate} className="p-5 rounded-xl border border-[#7FBBDD] bg-[#F5FBFD] space-y-4">
          <div className="font-bold text-xs text-[#0F2236] uppercase tracking-wider">
            {editingId ? "Chỉnh sửa mốc đánh giá" : "Thêm mốc đánh giá mới"}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#0F2236] mb-1">Tên mốc tiến độ *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Mốc 1: Phân tích kiến trúc & Wireframe UI"
                className="w-full text-xs rounded-[10px] border border-[rgba(15,34,54,0.2)] bg-white p-2.5 focus:border-[#7FBBDD] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F2236] mb-1">Tính vào điểm</label>
              <select
                value={gradeCategory}
                onChange={(e) => setGradeCategory(e.target.value as any)}
                className="w-full text-xs rounded-[10px] border border-[rgba(15,34,54,0.2)] bg-white p-2.5 focus:border-[#7FBBDD] focus:outline-none"
              >
                <option value="ASSIGNMENT">Điểm bài tập</option>
                <option value="MIDTERM">Điểm giữa kỳ</option>
                <option value="FINAL">Điểm cuối kỳ</option>
                <option value="NONE">Không tính điểm</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F2236] mb-1">Trọng số (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={gradeCategory === "NONE"}
                value={gradeCategory === "NONE" ? 0 : weight}
                onChange={(e) => setWeight(Number(e.target.value))}
                className="w-full text-xs rounded-[10px] border border-[rgba(15,34,54,0.2)] bg-white p-2.5 focus:border-[#7FBBDD] focus:outline-none disabled:bg-[#F1F5F9]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#0F2236] mb-1">Hạn nộp mốc *</label>
              <input
                type="datetime-local"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full text-xs rounded-[10px] border border-[rgba(15,34,54,0.2)] bg-white p-2.5 focus:border-[#7FBBDD] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F2236] mb-1">Chỉ dẫn cho sinh viên</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Yêu cầu nộp kèm tài liệu, video demo..."
                className="w-full text-xs rounded-[10px] border border-[rgba(15,34,54,0.2)] bg-white p-2.5 focus:border-[#7FBBDD] focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-3.5 py-2 rounded-[10px] text-xs font-semibold border border-[rgba(15,34,54,0.2)] bg-white text-[#4A5F75] hover:bg-[#F1F5F9]"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-[10px] text-xs font-semibold bg-[#0F2236] text-white hover:bg-[#173452]"
            >
              {loading ? "Đang lưu..." : editingId ? "Cập nhật mốc" : "Lưu mốc"}
            </button>
          </div>
        </form>
      )}

      {milestones.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-500">
          Chưa có mốc tiến độ nào cho đồ án này. Hãy bấm &quot;Thêm mốc tiến độ&quot; để thiết lập.
        </div>
      ) : (
        <div className="space-y-2.5">
          {milestones.map((ms) => {
            const isExpanded = expandedId === ms.id;
            const msSubs = submissions
              .filter((s) => s.milestone_id === ms.id)
              .sort((a, b) => (b.version || 0) - (a.version || 0));
            const latestSub = msSubs[0] || null;
            const gradedSub = msSubs.find((s) => s.teacher_score !== null && s.teacher_score !== undefined) || latestSub;
            const hasScore = gradedSub?.teacher_score !== null && gradedSub?.teacher_score !== undefined;
            return (
              <div
                key={ms.id}
                className="rounded-xl border border-slate-200 bg-white p-3.5 transition-all hover:border-[#539189]/40"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : ms.id)}
                      className="mt-0.5 text-slate-400 hover:text-slate-600"
                    >
                      {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </button>
                    <div>
                      <div className="font-bold text-xs sm:text-sm text-[#0f2236]">
                        {ms.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-[#4A5F75]">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-[#4A5F75]" />
                          Hạn chót: <strong className="text-[#0F2236] font-mono">{new Date(ms.due_date).toLocaleString("vi-VN")}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF6FA] px-2.5 py-0.5 text-xs font-semibold text-[#0F2236] border border-[#7FBBDD]">
                          {ms.is_graded === false
                            ? "Không tính điểm"
                            : ms.grade_category === "MIDTERM"
                              ? "Điểm giữa kỳ"
                              : ms.grade_category === "FINAL"
                                ? "Điểm cuối kỳ"
                                : "Điểm bài tập"}
                        </span>
                        {ms.is_graded !== false && (
                          <span className="flex items-center gap-1 font-semibold text-[#B45309]">
                            <Award className="h-3.5 w-3.5" />
                            Trọng số {ms.weight_percent}%
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {!canEdit && (
                      <>
                        <span className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${latestSub ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                          {latestSub ? `Đã nộp (v${latestSub.version})` : "Chưa nộp"}
                        </span>
                        <span className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${hasScore ? "bg-blue-50 text-blue-800" : "bg-slate-100 text-slate-600"}`}>
                          {hasScore ? `Điểm: ${gradedSub!.teacher_score} / ${maxPoints}` : "Không có điểm"}
                        </span>
                      </>
                    )}

                    {canEdit && (
                      <div className="flex items-center gap-1 ml-1">
                        <button
                          type="button"
                          onClick={() => startEdit(ms)}
                          className="p-1.5 rounded-lg text-[#4A5F75] hover:text-[#0F2236] hover:bg-[#EAF6FA]"
                          title="Chỉnh sửa mốc"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Xóa mốc tiến độ "${ms.title}"?`)) {
                              void onDeleteMilestone(ms.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-[#4A5F75] hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
                          title="Xóa mốc"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {isExpanded && !canEdit && (
                  <MilestoneSubmissionDetails
                    courseId={courseId}
                    assignmentId={assignmentId}
                    note={ms.note}
                    submissions={msSubs}
                    maxPoints={maxPoints}
                  />
                )}
                {isExpanded && canEdit && (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-600">
                      {ms.note ? `Chỉ dẫn: ${ms.note}` : "Chưa có chỉ dẫn thêm cho mốc này."}
                    </span>
                    {courseId && assignmentId && (
                      <Link
                        to={`/courses/${courseId}/assignments/${assignmentId}/speedgrader?milestoneId=${ms.id}`}
                        className="font-semibold text-[#0284C7] hover:underline"
                      >
                        Mở SpeedGrader cho mốc này →
                      </Link>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
