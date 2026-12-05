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
import { clsx } from "clsx";
import { MilestoneBuilder } from "./MilestoneBuilder";
import { FormField, mmInputClass } from "../../../components/FormField";
import { getGroupRemainingInfo } from "../hooks/gradeGroupWeightUtils";
import type { AssignmentFormState } from "../hooks/useAssignmentForm";

export const AssignmentFormPart2: React.FC<{ form: AssignmentFormState }> = ({ form }) => {
  const {
    gradeCategory, setGradeCategory, setGradeGroupId,
    weightPercent, setWeightPercent, gradebookGroups, editingAssignmentId,
    isGroupAssignment, setIsGroupAssignment, groupFormationMode, setGroupFormationMode,
    groupMinSize, setGroupMinSize, groupMaxSize, setGroupMaxSize,
    groupFormationDeadline, setGroupFormationDeadline, topicManagementMode, setTopicManagementMode,
    isPeerReviewRequired, setIsPeerReviewRequired, submissionScheduleMode, setSubmissionScheduleMode,
    milestones, setMilestones,
  } = form;

  const targetScope = gradeCategory === "MIDTERM" ? "midterm" : gradeCategory === "FINAL" ? "final" : "assignments";
  const matchingGroup = gradebookGroups.find((g) => g.category_scope === targetScope && g.is_active);
  const excludeIds = editingAssignmentId ? new Set([editingAssignmentId]) : new Set<string>();
  const singleGroupInfo = getGroupRemainingInfo(gradebookGroups, gradeCategory, excludeIds);

  return (
    <div className="space-y-6">
      {/* 1. Hình thức thực hiện (Cá nhân / Nhóm) */}
      <section className="space-y-4">
        <div className="border-b border-[rgba(15,23,42,0.08)] pb-2">
          <h3 className="font-display text-base font-bold text-[#0F172A]">
            1. Hình thức thực hiện
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label
            className={clsx(
              "flex cursor-pointer items-start gap-3 rounded-[14px] border p-3.5 transition-colors",
              !isGroupAssignment
                ? "border-[#0284C7] bg-[#E0F2FE]/45"
                : "border-[rgba(15,23,42,0.12)] bg-white/80 hover:border-[#7DD3FC]"
            )}
          >
            <input
              type="radio"
              name="assignment-mode"
              checked={!isGroupAssignment}
              onChange={() => setIsGroupAssignment(false)}
              className="mt-0.5 h-4 w-4 border-[#CBD5E1] text-[#0284C7] focus:ring-[#0284C7]/30"
            />
            <div>
              <span className="block text-sm font-semibold text-[#0F172A]">
                Bài tập cá nhân
              </span>
              <span className="block text-xs text-[#475569] mt-0.5">
                Mỗi sinh viên tự thực hiện và nộp bài độc lập
              </span>
            </div>
          </label>

          <label
            className={clsx(
              "flex cursor-pointer items-start gap-3 rounded-[14px] border p-3.5 transition-colors",
              isGroupAssignment
                ? "border-[#0284C7] bg-[#E0F2FE]/45"
                : "border-[rgba(15,23,42,0.12)] bg-white/80 hover:border-[#7DD3FC]"
            )}
          >
            <input
              type="radio"
              name="assignment-mode"
              checked={isGroupAssignment}
              onChange={() => setIsGroupAssignment(true)}
              className="mt-0.5 h-4 w-4 border-[#CBD5E1] text-[#0284C7] focus:ring-[#0284C7]/30"
            />
            <div>
              <span className="block text-sm font-semibold text-[#0F172A]">
                Bài tập nhóm
              </span>
              <span className="block text-xs text-[#475569] mt-0.5">
                Một thành viên đại diện nộp bài cho cả nhóm học phần
              </span>
            </div>
          </label>
        </div>

        {isGroupAssignment && (
          <div className="space-y-4 rounded-[16px] border border-[#BAE6FD] bg-[#F0F9FF]/75 p-4">
            <h4 className="font-display text-sm font-bold text-[#0F172A]">
              Cấu hình Nhóm, Đề tài &amp; Đánh giá chéo
            </h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField label="Cách lập nhóm" htmlFor="group-formation-mode">
                <select
                  id="group-formation-mode"
                  value={groupFormationMode}
                  onChange={(e) =>
                    setGroupFormationMode(
                      e.target.value as "SELF_FORM" | "INSTRUCTOR_ASSIGN"
                    )
                  }
                  className={mmInputClass(false)}
                >
                  <option value="SELF_FORM">Sinh viên tự lập nhóm</option>
                  <option value="INSTRUCTOR_ASSIGN">Giảng viên tự phân nhóm</option>
                </select>
              </FormField>

              <FormField label="Thành viên tối thiểu" htmlFor="group-min-size">
                <input
                  id="group-min-size"
                  type="number"
                  min={1}
                  max={20}
                  value={groupMinSize}
                  onChange={(e) => setGroupMinSize(Number(e.target.value))}
                  className={mmInputClass(false)}
                />
              </FormField>

              <FormField label="Thành viên tối đa" htmlFor="group-max-size">
                <input
                  id="group-max-size"
                  type="number"
                  min={groupMinSize}
                  max={20}
                  value={groupMaxSize}
                  onChange={(e) => setGroupMaxSize(Number(e.target.value))}
                  className={mmInputClass(false)}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Hạn chót lập nhóm" htmlFor="group-formation-deadline">
                <input
                  id="group-formation-deadline"
                  type="datetime-local"
                  value={groupFormationDeadline}
                  onChange={(e) => setGroupFormationDeadline(e.target.value)}
                  className={mmInputClass(false)}
                />
              </FormField>

              <FormField label="Quản lý Đề tài bài tập nhóm" htmlFor="topic-management-mode">
                <select
                  id="topic-management-mode"
                  value={topicManagementMode}
                  onChange={(e) =>
                    setTopicManagementMode(
                      e.target.value as "INSTRUCTOR_PROVIDED" | "STUDENT_PROPOSED"
                    )
                  }
                  className={mmInputClass(false)}
                >
                  <option value="INSTRUCTOR_PROVIDED">
                    Giảng viên cung cấp danh sách đề tài sẵn
                  </option>
                  <option value="STUDENT_PROPOSED">
                    Sinh viên tự đề xuất đề tài
                  </option>
                </select>
              </FormField>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={isPeerReviewRequired}
                onChange={(e) => setIsPeerReviewRequired(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
              />
              <span className="text-xs font-medium text-[#0F172A]">
                Yêu cầu thành viên nhóm đánh giá chéo % đóng góp của nhau (Peer Review)
              </span>
            </label>
          </div>
        )}
      </section>

      {/* 2. Chế độ nộp bài & Phân bổ Sổ điểm */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(15,23,42,0.08)] pb-2.5">
          <div>
            <h3 className="font-display text-base font-bold text-[#0F172A]">
              2. Chế độ nộp bài &amp; Cấu hình Sổ điểm
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              {submissionScheduleMode === "SINGLE"
                ? "Cấu hình chung 1 nhóm điểm và trọng số áp dụng cho toàn bộ bài tập."
                : "Mỗi giai đoạn bên dưới sẽ tự chọn nhóm điểm Sổ điểm và trọng số (%) riêng."}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Chế độ phân kỳ nộp bài"
            className="inline-flex items-center gap-1 rounded-[12px] bg-[#F1F5F9] p-1 border border-[rgba(15,23,42,0.08)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={submissionScheduleMode === "SINGLE"}
              onClick={() => setSubmissionScheduleMode("SINGLE")}
              className={clsx(
                "rounded-[9px] px-3 py-1.5 text-xs font-semibold transition-all",
                submissionScheduleMode === "SINGLE"
                  ? "bg-white text-[#0284C7] shadow-xs"
                  : "text-[#475569] hover:text-[#0F172A]"
              )}
            >
              Nộp 1 lần duy nhất
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={submissionScheduleMode === "MILESTONES"}
              onClick={() => setSubmissionScheduleMode("MILESTONES")}
              className={clsx(
                "rounded-[9px] px-3 py-1.5 text-xs font-semibold transition-all",
                submissionScheduleMode === "MILESTONES"
                  ? "bg-white text-[#0284C7] shadow-xs"
                  : "text-[#475569] hover:text-[#0F172A]"
              )}
            >
              Chia nhiều giai đoạn
            </button>
          </div>
        </div>

        {/* Chế độ 1: Nộp 1 lần duy nhất -> Cấu hình Sổ điểm cấp Bài tập */}
        {submissionScheduleMode === "SINGLE" && (
          <div className="space-y-3 rounded-[16px] border border-[rgba(2,132,199,0.16)] bg-[#F8FAFC]/85 p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Nhóm điểm Sổ điểm"
                htmlFor="assignment-grade-category"
                required
              >
                <select
                  id="assignment-grade-category"
                  value={gradeCategory}
                  onChange={(e) => {
                    const value = e.target.value as "ASSIGNMENT" | "MIDTERM" | "FINAL" | "PRACTICE";
                    setGradeCategory(value);
                    setGradeGroupId("");
                  }}
                  className={mmInputClass(false)}
                >
                  <option value="ASSIGNMENT">Bài tập quá trình (Nhóm Bài tập)</option>
                  <option value="MIDTERM">Giữa kỳ (Nhóm Giữa kỳ)</option>
                  <option value="FINAL">Cuối kỳ (Nhóm Cuối kỳ)</option>
                  <option value="PRACTICE">Bài luyện tập không tính điểm</option>
                </select>
              </FormField>

              {gradeCategory !== "PRACTICE" ? (
                <FormField
                  label="Trọng số trong nhóm (%) *"
                  htmlFor="assignment-weight-percent"
                  helper={
                    singleGroupInfo
                      ? `Bắt buộc (> 0%). Nhóm "${singleGroupInfo.groupName}" đã dùng ${singleGroupInfo.usedByOthers}% · còn trống ${singleGroupInfo.remaining}%`
                      : "Bắt buộc nhập trọng số (> 0%) khi tính điểm vào sổ điểm"
                  }
                >
                  <input
                    id="assignment-weight-percent"
                    type="number"
                    min={0.01}
                    max={100}
                    step="any"
                    required
                    value={weightPercent}
                    onChange={(e) => setWeightPercent(e.target.value)}
                    placeholder="VD: 20"
                    className={mmInputClass(false)}
                  />
                </FormField>
              ) : (
                <div className="flex items-center rounded-[12px] border border-dashed border-[rgba(15,23,42,0.12)] bg-white/70 px-3.5 py-2.5 text-xs text-[#64748B]">
                  Bài luyện tập không tạo cột điểm và không chiếm trọng số trong Sổ điểm.
                </div>
              )}
            </div>

            {gradeCategory !== "PRACTICE" && matchingGroup && matchingGroup.columns.length > 0 && (
              <div className="rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/85 px-3.5 py-2.5 text-xs text-[#475569]">
                <span className="font-semibold text-[#0F172A]">
                  Cột điểm hiện có trong nhóm {matchingGroup.group_name}:{" "}
                </span>
                {matchingGroup.columns.map((col, idx) => {
                  const equalPct = Math.round((100 / Math.max(1, matchingGroup.columns.length)) * 10) / 10;
                  const pctText = col.weight_within_group != null ? `${col.weight_within_group}%` : `${equalPct}%`;
                  return (
                    <span key={col.id}>
                      {idx > 0 ? " · " : ""}
                      {col.title} ({pctText})
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Chế độ 2: Chia nhiều giai đoạn -> Cấu hình Nhóm điểm & Trọng số nằm gọn bên trong từng Giai đoạn */}
        {submissionScheduleMode === "MILESTONES" && (
          <MilestoneBuilder
            milestones={milestones}
            onChange={setMilestones}
            gradebookGroups={gradebookGroups}
            editingAssignmentId={editingAssignmentId}
          />
        )}
      </section>
    </div>
  );
};
