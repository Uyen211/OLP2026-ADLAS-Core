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

import React from "react";
import { Plus, Trash2, AlertCircle } from "lucide-react";
import { EduButton, EduCard, EduInput } from "../../../../../design-system";
import type { MilestoneCreateRequest } from "../../../../../types/assessment";
import type { GradebookPageData } from "../../../../../types/gradebook";
import { assessmentService } from "../../../../../services/assessmentService";
import { categoryToScope, getGroupRemainingInfo, validateMilestonesGroupWeights } from "../hooks/gradeGroupWeightUtils";

export interface MilestoneBuilderProps {
  milestones: MilestoneCreateRequest[];
  onChange: (milestones: MilestoneCreateRequest[]) => void;
  gradebookGroups?: GradebookPageData["groups"];
  editingAssignmentId?: string | null;
  disabled?: boolean;
}

export const MilestoneBuilder: React.FC<MilestoneBuilderProps> = ({
  milestones,
  onChange,
  gradebookGroups = [],
  editingAssignmentId = null,
  disabled = false,
}) => {
  const [uploadingIndex, setUploadingIndex] = React.useState<number | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const totalWeight = milestones.reduce((sum, m) => sum + (m.is_graded === false ? 0 : (Number(m.weight_percent) || 0)), 0);
  const groupWeightError = validateMilestonesGroupWeights(milestones, gradebookGroups, editingAssignmentId);
  const isValidWeight = !groupWeightError;

  const getMilestoneRemainingText = (idx: number, category?: string | null) => {
    const excludeIds = new Set<string>();
    if (editingAssignmentId) excludeIds.add(editingAssignmentId);
    milestones.forEach((item) => { if (item.id) excludeIds.add(item.id); });
    const info = getGroupRemainingInfo(gradebookGroups, category || "ASSIGNMENT", excludeIds);
    const scope = categoryToScope(category || "ASSIGNMENT");
    const otherMilestonesSameScope = milestones.reduce((sum, item, i) => {
      if (i === idx || item.is_graded === false) return sum;
      return categoryToScope(item.grade_category || "ASSIGNMENT") === scope
        ? sum + (Number(item.weight_percent) || 0)
        : sum;
    }, 0);
    const usedByOthers = (info?.usedByOthers ?? 0) + otherMilestonesSameScope;
    const remaining = Math.max(0, Math.round((100 - usedByOthers) * 100) / 100);
    const label = info?.groupName || (scope === "midterm" ? "Giữa kỳ" : scope === "final" ? "Cuối kỳ" : "Bài tập");
    return `Nhóm "${label}": đã dùng ${usedByOthers}% · còn trống ${remaining}% có thể điền`;
  };

  const handleAdd = () => {
    const nextOrder = milestones.length + 1;
    const remainingWeight = Math.max(0, 100 - totalWeight);
    const dueDate = new Date(Date.now() + nextOrder * 7 * 86400000);
    const untilDate = new Date(dueDate.getTime() + 5 * 86400000);
    const toLocalInput = (value: Date) => {
      const local = new Date(value.getTime() - value.getTimezoneOffset() * 60000);
      return local.toISOString().slice(0, 16);
    };
    onChange([
      ...milestones,
      {
        title: `Giai đoạn ${nextOrder}`,
        note: "",
        guide_artifact_key: "",
        due_date: toLocalInput(dueDate),
        until_date: toLocalInput(untilDate),
        weight_percent: remainingWeight > 0 ? remainingWeight : 20,
        is_graded: true,
        grade_category: "ASSIGNMENT",
        sort_order: nextOrder,
        is_viva_required: true,
        viva_difficulty: "MEDIUM",
        viva_question_count: 3,
      },
    ]);
  };

  const handleRemove = (index: number) => {
    const updated = milestones.filter((_, idx) => idx !== index);
    onChange(updated);
  };

  const handleUpdate = (index: number, patch: Partial<MilestoneCreateRequest>) => {
    const updated = milestones.map((m, idx) => {
      if (idx !== index) return m;
      const next = { ...m, ...patch };
      if (patch.due_date && m.due_date && m.until_date) {
        const previousDefault = new Date(m.due_date).getTime() + 5 * 86400000;
        if (Math.abs(new Date(m.until_date).getTime() - previousDefault) < 60000) {
          const autoUntil = new Date(new Date(patch.due_date).getTime() + 5 * 86400000);
          const local = new Date(autoUntil.getTime() - autoUntil.getTimezoneOffset() * 60000);
          next.until_date = local.toISOString().slice(0, 16);
        }
      }
      return next;
    });
    onChange(updated);
  };

  const handleGradeToggle = (index: number, checked: boolean) => {
    const allocatedByOthers = milestones.reduce((sum, item, itemIndex) =>
      itemIndex !== index && item.is_graded !== false ? sum + (Number(item.weight_percent) || 0) : sum, 0);
    handleUpdate(index, {
      is_graded: checked,
      weight_percent: checked ? Math.max(0, 100 - allocatedByOthers) : 0,
      grade_category: checked ? (milestones[index].grade_category || "ASSIGNMENT") : null,
    });
  };

  const handleGuideUpload = async (index: number, file?: File) => {
    if (!file) return;
    setUploadingIndex(index);
    setUploadError(null);
    try {
      const uploaded = await assessmentService.uploadFile(file);
      handleUpdate(index, { guide_artifact_key: uploaded.storage_key });
    } catch (error: any) {
      setUploadError(error?.message || "Không thể tải file hướng dẫn lên hệ thống.");
    } finally {
      setUploadingIndex(null);
    }
  };

  return (
    <div className="w-full flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#f5fbfd] border border-[rgba(127,187,221,0.55)]">
        <div>
          <h4 className="text-sm font-bold text-[#0f2236]">
            Cơ cấu các mốc nộp bài (Milestones)
          </h4>
          <p className="text-xs text-[#4a5f75] mt-0.5">
            Mỗi mốc chọn nhóm điểm và trọng số không vượt quá % còn trống của nhóm điểm đó. Hạn đóng mặc định sau hạn nộp 5 ngày.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#4a5f75]">Tổng các mốc:</span>
            <span
              className={`px-2.5 py-1 text-xs font-mono font-bold rounded-lg ${
                isValidWeight
                  ? "bg-[#ecfdf5] text-[#15803d] border border-[#15803d]/30"
                  : "bg-[#fffbeb] text-[#f58b05] border border-[#f58b05]/40"
              }`}
            >
              {totalWeight.toFixed(1)}%
            </span>
          </div>

          <EduButton
            variant="sky"
            size="sm"
            onClick={handleAdd}
            disabled={disabled}
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            Thêm giai đoạn
          </EduButton>
        </div>
      </div>

      {groupWeightError && (
        <div className="flex items-center gap-2 p-3 text-xs font-semibold text-[#b91c1c] bg-[#fef2f2] rounded-xl border border-[#b91c1c]/30">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{groupWeightError}</span>
        </div>
      )}

      {milestones.length === 0 ? (
        <div className="p-6 text-center text-xs text-[#4a5f75] bg-white rounded-xl border border-dashed border-[rgba(15,34,54,0.15)]">
          Chưa thiết lập mốc nộp bài phân kỳ. Bấm "Thêm giai đoạn" để tạo cột mốc đánh giá.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {milestones.map((m, idx) => (
            <EduCard
              key={idx}
              variant="surface"
              padding="sm"
              className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between"
            >
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <div className="sm:col-span-5">
                  <EduInput
                    label={`Giai đoạn ${idx + 1}`}
                    value={m.title}
                    onChange={(e) => handleUpdate(idx, { title: e.target.value })}
                    disabled={disabled}
                    placeholder="Tên giai đoạn nộp bài..."
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="text-xs font-semibold text-[#0f2236] block mb-1">
                    Hạn nộp (Due Date)
                  </label>
                  <input
                    type="datetime-local"
                    value={m.due_date ? m.due_date.slice(0, 16) : ""}
                    onChange={(e) => handleUpdate(idx, { due_date: e.target.value })}
                    disabled={disabled}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[rgba(15,34,54,0.18)] bg-white text-[#0f2236] outline-none focus:ring-2 focus:ring-[#7fbbdd]"
                  />
                </div>

                <div className="sm:col-span-3">
                  <EduInput
                    label="Trọng số (%)"
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={m.weight_percent}
                    onChange={(e) => handleUpdate(idx, { weight_percent: Number(e.target.value) || 0 })}
                    disabled={disabled || m.is_graded === false}
                  />
                </div>

                <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-[#4a5f75]">Hạn chót (Until Date):</label>
                    <input
                      type="datetime-local"
                      value={m.until_date ? m.until_date.slice(0, 16) : ""}
                      onChange={(e) =>
                        handleUpdate(idx, { until_date: e.target.value ? e.target.value : null })
                      }
                      disabled={disabled}
                      className="px-2.5 py-1 text-xs rounded-lg border border-[rgba(15,34,54,0.18)] bg-white text-[#0f2236]"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0f2236] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(m.is_viva_required)}
                      onChange={(e) => handleUpdate(idx, { is_viva_required: e.target.checked })}
                      disabled={disabled}
                      className="h-4 w-4 rounded border-[#cbd5e1]"
                    />
                    <span>Kích hoạt Viva Sandbox cho giai đoạn này</span>
                  </label>
                </div>
                {m.is_viva_required && (
                  <div className="sm:col-span-12 grid grid-cols-1 gap-3 rounded-lg bg-sky-50 p-3 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-[#0f2236]">Độ khó Viva
                      <select value={m.viva_difficulty || "MEDIUM"} onChange={(e) => handleUpdate(idx, { viva_difficulty: e.target.value as "EASY" | "MEDIUM" | "HARD" })} disabled={disabled} className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs">
                        <option value="EASY">Dễ</option><option value="MEDIUM">Trung bình</option><option value="HARD">Khó</option>
                      </select>
                    </label>
                    <label className="text-xs font-semibold text-[#0f2236]">Số câu hỏi cho mỗi thành viên
                      <input type="number" min={1} max={10} value={m.viva_question_count || 3} onChange={(e) => handleUpdate(idx, { viva_question_count: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })} disabled={disabled} className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs" />
                    </label>
                  </div>
                )}
                <div className="sm:col-span-12 grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="text-xs font-semibold text-[#0f2236]">
                    Ghi chú / yêu cầu của mốc
                    <textarea
                      value={m.note || ""}
                      onChange={(e) => handleUpdate(idx, { note: e.target.value })}
                      disabled={disabled}
                      maxLength={10000}
                      rows={3}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-xs font-normal"
                      placeholder="Mô tả phần cần nộp ở giai đoạn này"
                    />
                  </label>
                  <div className="space-y-3">
                    <label className="text-xs font-semibold text-[#0f2236] block">
                      Tải file hướng dẫn (PDF/DOCX)
                      <input type="file" accept=".pdf,.doc,.docx,.zip" disabled={disabled || uploadingIndex === idx}
                        onChange={(e) => { void handleGuideUpload(idx, e.target.files?.[0]); e.target.value = ""; }}
                        className="mt-1 block w-full rounded-xl border border-slate-300 bg-white p-2 text-xs font-normal" />
                      {uploadingIndex === idx ? <span className="mt-1 block text-sky-700">Đang tải lên…</span> : m.guide_artifact_key && <span className="mt-1 block break-all text-slate-500">Đã lưu: {m.guide_artifact_key}</span>}
                      {uploadError && <span role="alert" className="mt-1 block text-rose-700">{uploadError}</span>}
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium">
                      <input type="checkbox" checked={m.is_graded !== false}
                        onChange={(e) => handleGradeToggle(idx, e.target.checked)}
                        disabled={disabled} /> Mốc này được tính điểm
                    </label>
                    {m.is_graded !== false && (
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#0f2236] block">
                          Nhóm điểm
                          <select value={m.grade_category || "ASSIGNMENT"}
                            onChange={(e) => handleUpdate(idx, { grade_category: e.target.value as "ASSIGNMENT" | "MIDTERM" | "FINAL" })}
                            disabled={disabled}
                            className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs">
                            <option value="ASSIGNMENT">Bài tập (assignments)</option>
                            <option value="MIDTERM">Giữa kỳ (midterm)</option>
                            <option value="FINAL">Cuối kỳ (final)</option>
                          </select>
                        </label>
                        <p className="text-[11px] font-medium text-[#0284c7]">
                          {getMilestoneRemainingText(idx, m.grade_category)}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="sm:pt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  disabled={disabled}
                  aria-label={`Xóa giai đoạn ${idx + 1}`}
                  className="p-2 rounded-lg text-[#b91c1c] hover:bg-[#fef2f2] transition-colors disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </EduCard>
          ))}
        </div>
      )}
    </div>
  );
};
