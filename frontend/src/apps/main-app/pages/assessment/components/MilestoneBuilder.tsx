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
import { AlertCircle, CalendarClock, Plus, Scale, Trash2 } from "lucide-react";
import { Badge, Button, GlassSurfaceCard } from "../../../../../components/ui";
import type { MilestoneCreateRequest } from "../../../../../types/assessment";
import type { GradebookPageData } from "../../../../../types/gradebook";
import { assessmentService } from "../../../../../services/assessmentService";
import {
  categoryToScope,
  getGroupRemainingInfo,
  validateMilestonesGroupWeights,
} from "../hooks/gradeGroupWeightUtils";

export interface MilestoneBuilderProps {
  milestones: MilestoneCreateRequest[];
  onChange: (milestones: MilestoneCreateRequest[]) => void;
  gradebookGroups?: GradebookPageData["groups"];
  editingAssignmentId?: string | null;
  disabled?: boolean;
}

const inputCls =
  "w-full min-h-[38px] px-3 py-2 text-xs rounded-[10px] border border-[rgba(15,23,42,0.14)] bg-white text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] disabled:bg-[#F1F5F9] disabled:text-[#64748B]";

export const MilestoneBuilder: React.FC<MilestoneBuilderProps> = ({
  milestones,
  onChange,
  gradebookGroups = [],
  editingAssignmentId = null,
  disabled = false,
}) => {
  const [uploadingIndex, setUploadingIndex] = React.useState<number | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);

  const totalWeight = milestones.reduce(
    (sum, m) => sum + (m.is_graded === false ? 0 : Number(m.weight_percent) || 0),
    0
  );
  const groupWeightError = validateMilestonesGroupWeights(
    milestones,
    gradebookGroups,
    editingAssignmentId
  );
  const isValidWeight = !groupWeightError;

  const getMilestoneRemainingText = (idx: number, category?: string | null) => {
    const excludeIds = new Set<string>();
    if (editingAssignmentId) excludeIds.add(editingAssignmentId);
    milestones.forEach((item) => {
      if (item.id) excludeIds.add(item.id);
    });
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
    const label =
      info?.groupName ||
      (scope === "midterm" ? "Giữa kỳ" : scope === "final" ? "Cuối kỳ" : "Bài tập");
    return `Nhóm "${label}": đã dùng ${usedByOthers}% · còn trống ${remaining}%`;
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
    onChange(milestones.filter((_, idx) => idx !== index));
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
    const allocatedByOthers = milestones.reduce(
      (sum, item, itemIndex) =>
        itemIndex !== index && item.is_graded !== false
          ? sum + (Number(item.weight_percent) || 0)
          : sum,
      0
    );
    handleUpdate(index, {
      is_graded: checked,
      weight_percent: checked ? Math.max(0, 100 - allocatedByOthers) : 0,
      grade_category: checked ? milestones[index].grade_category || "ASSIGNMENT" : null,
    });
  };

  const handleGuideUpload = async (index: number, file?: File) => {
    if (!file) return;
    setUploadingIndex(index);
    setUploadError(null);
    try {
      const uploaded = await assessmentService.uploadFile(file);
      handleUpdate(index, { guide_artifact_key: uploaded.storage_key });
    } catch (error: unknown) {
      setUploadError(
        error instanceof Error ? error.message : "Không thể tải file hướng dẫn lên hệ thống."
      );
    } finally {
      setUploadingIndex(null);
    }
  };

  return (
    <div className="w-full flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[14px] bg-[#F0F9FF]/80 border border-[#BAE6FD]">
        <div>
          <h4 className="text-sm font-bold text-[#0F172A]">
            Danh sách các giai đoạn nộp bài (Milestones)
          </h4>
          <p className="text-xs text-[#475569] mt-0.5">
            Mỗi giai đoạn tự chọn nhóm điểm Sổ điểm và trọng số (%) riêng. Hạn đóng mặc định sau hạn nộp 5 ngày.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Badge variant={isValidWeight ? "success" : "warning"} className="font-numeric tabular-nums">
            Tổng: {totalWeight.toFixed(1)}%
          </Badge>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleAdd}
            disabled={disabled}
            leftIcon={<Plus className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />}
          >
            Thêm giai đoạn
          </Button>
        </div>
      </div>

      {groupWeightError && (
        <div
          role="alert"
          className="flex items-center gap-2 p-3 text-xs font-semibold text-[#9F1239] bg-[#FFF1F2] rounded-[12px] border border-[#FECDD3]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-[#C83246]" aria-hidden="true" />
          <span>{groupWeightError}</span>
        </div>
      )}

      {milestones.length === 0 ? (
        <div className="p-6 text-center text-xs text-[#64748B] bg-white/80 rounded-[14px] border border-dashed border-[rgba(15,23,42,0.16)]">
          Chưa thiết lập mốc nộp bài phân kỳ. Bấm "Thêm giai đoạn" để tạo cột mốc đánh giá.
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {milestones.map((m, idx) => (
            <GlassSurfaceCard
              key={idx}
              variant="solid"
              padding="md"
              className="space-y-4 border border-[rgba(2,132,199,0.16)]"
            >
              {/* Row 1: Stage Index + Title + Delete */}
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Tên giai đoạn {idx + 1}
                  </label>
                  <input
                    type="text"
                    value={m.title}
                    onChange={(e) => handleUpdate(idx, { title: e.target.value })}
                    disabled={disabled}
                    placeholder="Tên giai đoạn nộp bài…"
                    className={inputCls}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  disabled={disabled}
                  aria-label={`Xóa giai đoạn ${idx + 1}`}
                  className="h-[38px] px-2.5 rounded-[10px] text-[#C83246] hover:bg-[#FFF1F2] border border-transparent hover:border-[#FECDD3] transition-colors disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Row 2: Two Clear Sub-blocks — Schedule vs Gradebook Allocation */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Left: Deadlines */}
                <div className="rounded-[12px] bg-[#F8FAFC] border border-[rgba(15,23,42,0.08)] p-3.5 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <CalendarClock className="w-3.5 h-3.5 text-[#0284C7]" aria-hidden="true" />
                    <span>Thời hạn giai đoạn</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                        Hạn nộp (Due Date)
                      </label>
                      <input
                        type="datetime-local"
                        value={m.due_date ? m.due_date.slice(0, 16) : ""}
                        onChange={(e) => handleUpdate(idx, { due_date: e.target.value })}
                        disabled={disabled}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                        Hạn đóng (Until Date)
                      </label>
                      <input
                        type="datetime-local"
                        value={m.until_date ? m.until_date.slice(0, 16) : ""}
                        onChange={(e) =>
                          handleUpdate(idx, { until_date: e.target.value || null })
                        }
                        disabled={disabled}
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>

                {/* Right: Per-milestone Gradebook Group & Weight */}
                <div className="rounded-[12px] bg-[#F0F9FF]/65 border border-[#BAE6FD]/80 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                      <Scale className="w-3.5 h-3.5 text-[#0284C7]" aria-hidden="true" />
                      <span>Cấu hình Sổ điểm giai đoạn</span>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F172A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={m.is_graded !== false}
                        onChange={(e) => handleGradeToggle(idx, e.target.checked)}
                        disabled={disabled}
                        className="h-3.5 w-3.5 rounded border-[#CBD5E1] text-[#0284C7]"
                      />
                      <span>Tính điểm</span>
                    </label>
                  </div>

                  {m.is_graded !== false ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <div className="sm:col-span-7">
                          <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                            Nhóm điểm Sổ điểm
                          </label>
                          <select
                            value={m.grade_category || "ASSIGNMENT"}
                            onChange={(e) =>
                              handleUpdate(idx, {
                                grade_category: e.target.value as
                                  | "ASSIGNMENT"
                                  | "MIDTERM"
                                  | "FINAL",
                              })
                            }
                            disabled={disabled}
                            className={inputCls}
                          >
                            <option value="ASSIGNMENT">Bài tập quá trình</option>
                            <option value="MIDTERM">Giữa kỳ</option>
                            <option value="FINAL">Cuối kỳ</option>
                          </select>
                        </div>

                        <div className="sm:col-span-5">
                          <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                            Trọng số (%)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="any"
                            value={m.weight_percent}
                            onChange={(e) =>
                              handleUpdate(idx, {
                                weight_percent: Number(e.target.value) || 0,
                              })
                            }
                            disabled={disabled}
                            className={`${inputCls} font-numeric tabular-nums`}
                          />
                        </div>
                      </div>
                      <p className="text-[11px] font-medium text-[#0369A1]">
                        {getMilestoneRemainingText(idx, m.grade_category)}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748B] py-2">
                      Giai đoạn này chỉ dùng để nộp minh chứng tiến độ, không tính vào Sổ điểm.
                    </p>
                  )}
                </div>
              </div>

              {/* Row 3: Note, Guide File & Viva Sandbox */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <label className="text-xs font-semibold text-[#0F172A] block">
                  Ghi chú / yêu cầu của giai đoạn
                  <textarea
                    value={m.note || ""}
                    onChange={(e) => handleUpdate(idx, { note: e.target.value })}
                    disabled={disabled}
                    maxLength={10000}
                    rows={3}
                    className="mt-1 w-full rounded-[10px] border border-[rgba(15,23,42,0.14)] bg-white p-3 text-xs font-normal text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7]"
                    placeholder="Mô tả phần cần nộp ở giai đoạn này…"
                  />
                </label>

                <div className="space-y-3">
                  <label className="text-xs font-semibold text-[#0F172A] block">
                    Tải file hướng dẫn (PDF/DOCX)
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.zip"
                      disabled={disabled || uploadingIndex === idx}
                      onChange={(e) => {
                        void handleGuideUpload(idx, e.target.files?.[0]);
                        e.target.value = "";
                      }}
                      className="mt-1 block w-full rounded-[10px] border border-[rgba(15,23,42,0.14)] bg-white p-2 text-xs font-normal"
                    />
                    {uploadingIndex === idx ? (
                      <span className="mt-1 block text-[#0284C7]">Đang tải lên…</span>
                    ) : (
                      m.guide_artifact_key && (
                        <span className="mt-1 block break-all text-[#64748B]">
                          Đã lưu: {m.guide_artifact_key}
                        </span>
                      )
                    )}
                    {uploadError && (
                      <span role="alert" className="mt-1 block text-[#C83246]">
                        {uploadError}
                      </span>
                    )}
                  </label>

                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(m.is_viva_required)}
                      onChange={(e) => handleUpdate(idx, { is_viva_required: e.target.checked })}
                      disabled={disabled}
                      className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
                    />
                    <span>Kích hoạt Viva Sandbox cho giai đoạn này</span>
                  </label>
                </div>
              </div>

              {m.is_viva_required && (
                <div className="grid grid-cols-1 gap-3 rounded-[12px] bg-[#EEF2FF]/70 border border-[#C7D2FE] p-3.5 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-[#0F172A]">
                    Độ khó Viva
                    <select
                      value={m.viva_difficulty || "MEDIUM"}
                      onChange={(e) =>
                        handleUpdate(idx, {
                          viva_difficulty: e.target.value as "EASY" | "MEDIUM" | "HARD",
                        })
                      }
                      disabled={disabled}
                      className={`mt-1 ${inputCls}`}
                    >
                      <option value="EASY">Dễ</option>
                      <option value="MEDIUM">Trung bình</option>
                      <option value="HARD">Khó</option>
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-[#0F172A]">
                    Số câu hỏi cho mỗi thành viên
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={m.viva_question_count || 3}
                      onChange={(e) =>
                        handleUpdate(idx, {
                          viva_question_count: Math.min(
                            10,
                            Math.max(1, Number(e.target.value) || 1)
                          ),
                        })
                      }
                      disabled={disabled}
                      className={`mt-1 ${inputCls} font-numeric tabular-nums`}
                    />
                  </label>
                </div>
              )}
            </GlassSurfaceCard>
          ))}
        </div>
      )}
    </div>
  );
};
