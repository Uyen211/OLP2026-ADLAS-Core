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
import { clsx } from "clsx";
import { MilestoneBuilder } from "./MilestoneBuilder";
import type { SubmissionType } from "../../../../../types/assessment";
import { FormField, mmInputClass } from "../../../components/FormField";
import { SUBMISSION_TYPE_OPTIONS } from "../hooks/assignmentFormUtils";
import { getGroupRemainingInfo } from "../hooks/gradeGroupWeightUtils";
import type { AssignmentFormState } from "../hooks/useAssignmentForm";

export const AssignmentFormPart2: React.FC<{ form: AssignmentFormState }> = ({ form }) => {
  const {
    submissionType, setSubmissionType, gradeCategory, setGradeCategory, setGradeGroupId,
    weightPercent, setWeightPercent, gradebookGroups, editingAssignmentId,
    isGroupAssignment, setIsGroupAssignment, groupFormationMode, setGroupFormationMode,
    groupMinSize, setGroupMinSize, groupMaxSize, setGroupMaxSize,
    groupFormationDeadline, setGroupFormationDeadline, topicManagementMode, setTopicManagementMode,
    isPeerReviewRequired, setIsPeerReviewRequired, submissionScheduleMode, setSubmissionScheduleMode,
    milestones, setMilestones, maxAttempts, setMaxAttempts,
    maxAttemptsError, setMaxAttemptsError,
  } = form;

  const targetScope = gradeCategory === "MIDTERM" ? "midterm" : gradeCategory === "FINAL" ? "final" : "assignments";
  const matchingGroup = gradebookGroups.find((g) => g.category_scope === targetScope && g.is_active);
  const excludeIds = editingAssignmentId ? new Set([editingAssignmentId]) : new Set<string>();
  const singleGroupInfo = getGroupRemainingInfo(gradebookGroups, gradeCategory, excludeIds);

  return (
    <>
      <section className="space-y-4">
        <div className="border-b border-mm-divider pb-2">
          <h3 className="font-mm-display text-base font-semibold text-mm-heading">
            Hình thức nộp bài &amp; Phân loại nhóm điểm
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Phương thức nộp bài" htmlFor="assignment-sub-type">
            <select
              id="assignment-sub-type"
              value={submissionType}
              onChange={(e) => setSubmissionType(e.target.value as SubmissionType)}
              className={mmInputClass(false)}
            >
              {SUBMISSION_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            label="Số lần nộp tối đa (tùy chọn)"
            htmlFor="assignment-max-attempts"
            error={maxAttemptsError}
            helper="Để trống nếu cho phép nộp nhiều phiên bản"
          >
            <input
              id="assignment-max-attempts"
              type="number"
              min={1}
              max={50}
              value={maxAttempts}
              onChange={(e) => {
                setMaxAttempts(e.target.value);
                if (maxAttemptsError) setMaxAttemptsError(null);
              }}
              placeholder="Không giới hạn"
              className={mmInputClass(Boolean(maxAttemptsError))}
            />
          </FormField>
        </div>

        {submissionScheduleMode === "SINGLE" && (
          <div className="space-y-3">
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

              {gradeCategory !== "PRACTICE" && (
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
              )}
            </div>

            {gradeCategory !== "PRACTICE" && matchingGroup && matchingGroup.columns.length > 0 && (
              <div className="rounded-mm-panel border border-mm-border bg-mm-bg/70 px-3.5 py-2.5 text-xs text-mm-text-secondary">
                <span className="font-semibold text-mm-heading">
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
        {submissionScheduleMode === "MILESTONES" && milestones.length > 0 && (
          <div className="rounded-mm-panel border border-mm-blue-hover/30 bg-mm-blue-light/15 px-3.5 py-2.5 text-xs text-mm-text-secondary">
            <span className="font-semibold text-mm-heading">Phân bổ tỷ trọng theo các giai đoạn: </span>
            {milestones.map((m, idx) => (
              <span key={m.id || idx}>
                {idx > 0 ? " · " : ""}
                {m.title || `Mốc ${idx + 1}`} ({m.is_graded !== false ? `${m.weight_percent ?? 0}%` : "0%"})
              </span>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label
            className={clsx(
              "flex cursor-pointer items-start gap-3 rounded-mm-panel border p-3.5 transition-colors",
              !isGroupAssignment
                ? "border-mm-blue-hover bg-mm-blue-light/15"
                : "border-mm-border bg-mm-bg hover:border-mm-blue-hover"
            )}
          >
            <input
              type="radio"
              name="assignment-mode"
              checked={!isGroupAssignment}
              onChange={() => setIsGroupAssignment(false)}
              className="mt-0.5 h-4 w-4 border-mm-border text-mm-blue-hover focus:ring-mm-blue-hover/30"
            />
            <div>
              <span className="block font-mm-ui text-sm font-medium text-mm-heading">
                Bài tập cá nhân
              </span>
              <span className="block font-mm-ui text-xs text-mm-text-secondary">
                Mỗi sinh viên tự thực hiện và nộp bài độc lập
              </span>
            </div>
          </label>

          <label
            className={clsx(
              "flex cursor-pointer items-start gap-3 rounded-mm-panel border p-3.5 transition-colors",
              isGroupAssignment
                ? "border-mm-blue-hover bg-mm-blue-light/15"
                : "border-mm-border bg-mm-bg hover:border-mm-blue-hover"
            )}
          >
            <input
              type="radio"
              name="assignment-mode"
              checked={isGroupAssignment}
              onChange={() => setIsGroupAssignment(true)}
              className="mt-0.5 h-4 w-4 border-mm-border text-mm-blue-hover focus:ring-mm-blue-hover/30"
            />
            <div>
              <span className="block font-mm-ui text-sm font-medium text-mm-heading">
                Bài tập nhóm
              </span>
              <span className="block font-mm-ui text-xs text-mm-text-secondary">
                Một thành viên đại diện nộp bài cho cả nhóm học phần
              </span>
            </div>
          </label>
        </div>

        {isGroupAssignment && (
          <div className="space-y-4 rounded-mm-card border border-mm-blue-hover/40 bg-mm-blue-light/15 p-4">
            <h4 className="font-mm-display text-sm font-semibold text-mm-heading">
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
                className="h-4 w-4 rounded border-mm-border text-mm-blue-hover"
              />
              <span className="font-mm-ui text-xs font-medium text-mm-heading">
                Yêu cầu thành viên nhóm đánh giá chéo % đóng góp của nhau (Peer Review)
              </span>
            </label>
          </div>
        )}

        <div className="space-y-3 rounded-mm-panel border border-mm-border bg-mm-bg p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mm-ui text-sm font-medium text-mm-heading">
              Chế độ phân kỳ nộp bài
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSubmissionScheduleMode("SINGLE")}
                className={clsx(
                  "rounded-mm-btn border px-3 py-1.5 text-xs font-semibold transition-colors",
                  submissionScheduleMode === "SINGLE"
                    ? "border-mm-blue-hover bg-mm-blue-light/40 text-mm-blue-deep"
                    : "border-mm-border bg-white text-mm-text-secondary"
                )}
              >
                Nộp 1 lần duy nhất
              </button>
              <button
                type="button"
                onClick={() => setSubmissionScheduleMode("MILESTONES")}
                className={clsx(
                  "rounded-mm-btn border px-3 py-1.5 text-xs font-semibold transition-colors",
                  submissionScheduleMode === "MILESTONES"
                    ? "border-mm-blue-hover bg-mm-blue-light/40 text-mm-blue-deep"
                    : "border-mm-border bg-white text-mm-text-secondary"
                )}
              >
                Chia nhiều giai đoạn (Milestones)
              </button>
            </div>
          </div>

          {submissionScheduleMode === "MILESTONES" && (
            <MilestoneBuilder
              milestones={milestones}
              onChange={setMilestones}
              gradebookGroups={gradebookGroups}
              editingAssignmentId={editingAssignmentId}
            />
          )}
        </div>
      </section>
    </>
  );
};
