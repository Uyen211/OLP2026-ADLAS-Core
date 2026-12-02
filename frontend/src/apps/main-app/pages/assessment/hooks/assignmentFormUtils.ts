// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    ADLAS Team (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import type { AIPolicyLevel, MilestoneCreateRequest, SubmissionType } from "../../../../../types/assessment";

export const SUBMISSION_TYPE_OPTIONS: Array<{ value: SubmissionType; label: string }> = [
  { value: "FILE_UPLOAD", label: "Tải tệp lên hệ thống" },
  { value: "GIT_REPOSITORY", label: "Nộp liên kết kho mã nguồn Git" },
  { value: "HYBRID", label: "Kết hợp Tải tệp và Kho mã nguồn Git" },
];

export const LATE_PENALTY_PRESETS = [0, 5, 10, 20];

export const AI_POLICY_OPTIONS: Array<{
  level: AIPolicyLevel;
  title: string;
  badge: string;
  description: string;
  activeClass: string;
  badgeClass: string;
  icon: "green" | "yellow" | "red";
}> = [
  {
    level: "GREEN",
    title: "Mức Xanh — Cho phép AI hỗ trợ",
    badge: "Xanh",
    description:
      "Sinh viên được dùng công cụ AI hỗ trợ tra cứu, gợi ý ý tưởng và cần khai báo minh bạch.",
    activeClass: "border-mm-success bg-mm-success-bg/60",
    badgeClass: "bg-mm-success-bg text-mm-success",
    icon: "green",
  },
  {
    level: "YELLOW",
    title: "Mức Vàng — Giới hạn có kiểm soát",
    badge: "Vàng",
    description:
      "Chỉ được dùng AI ở các công đoạn cho phép; bắt buộc ký cam kết liêm chính và giải trình chi tiết.",
    activeClass: "border-mm-warning bg-mm-warning-bg/60",
    badgeClass: "bg-mm-warning-bg text-mm-warning",
    icon: "yellow",
  },
  {
    level: "RED",
    title: "Mức Đỏ — Cấm sử dụng AI",
    badge: "Đỏ",
    description:
      "Yêu cầu 100% sinh viên tự thực hiện, không sử dụng AI sinh mã hoặc viết nội dung; bắt buộc ký cam kết.",
    activeClass: "border-mm-danger bg-mm-danger-bg/60",
    badgeClass: "bg-mm-danger-bg text-mm-danger",
    icon: "red",
  },
];

export function toLocalDatetimeInput(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function defaultDueDateInput(): string {
  const target = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  target.setHours(23, 59, 0, 0);
  return toLocalDatetimeInput(target.toISOString());
}

export function toIsoOrNull(localValue: string): string | null {
  if (!localValue.trim()) return null;
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function stripHtmlText(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}


export function computeScheduleValidation(availableFrom: string, dueDate: string, untilDate: string) {
  const availMs = availableFrom ? new Date(availableFrom).getTime() : null;
  const dueMs = dueDate ? new Date(dueDate).getTime() : null;
  const untilMs = untilDate ? new Date(untilDate).getTime() : null;
  let availableError: string | null = null;
  let untilError: string | null = null;
  if (availMs !== null && dueMs !== null && !Number.isNaN(availMs) && !Number.isNaN(dueMs) && availMs > dueMs) {
    availableError = "Thời điểm mở bài không được muộn hơn hạn chót nộp bài.";
  }
  if (untilMs !== null && dueMs !== null && !Number.isNaN(untilMs) && !Number.isNaN(dueMs) && untilMs < dueMs) {
    untilError = "Hạn đóng cổng nộp (until_date) phải bằng hoặc sau hạn chót (due_date).";
  }
  return { availableError, untilError, hasError: Boolean(availableError || untilError) };
}

export function validateAssignmentFields(params: {
  title: string;
  instructions: string;
  dueDate: string;
  maxAttempts: string;
  hasScheduleError: boolean;
}) {
  const cleanedTitle = params.title.trim();
  const titleError =
    cleanedTitle.length < 5 || cleanedTitle.length > 150
      ? "Tiêu đề bài tập phải có độ dài từ 5 đến 150 ký tự."
      : null;
  const instructionsError =
    stripHtmlText(params.instructions).length === 0
      ? "Vui lòng nhập nội dung đề bài hoặc hướng dẫn thực hiện."
      : null;
  const dueDateError =
    !params.dueDate || Number.isNaN(new Date(params.dueDate).getTime())
      ? "Vui lòng chọn Hạn nộp chính thức (Due Date)."
      : null;
  let maxAttemptsError: string | null = null;
  if (params.maxAttempts.trim() !== "") {
    const parsed = Number(params.maxAttempts);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 50) {
      maxAttemptsError = "Số lần nộp tối đa phải là số nguyên từ 1 đến 50.";
    }
  }
  const valid = !titleError && !instructionsError && !dueDateError && !maxAttemptsError && !params.hasScheduleError;
  return { valid, titleError, instructionsError, dueDateError, maxAttemptsError };
}

export function normalizeMilestonesPayload(
  milestones: MilestoneCreateRequest[],
  fallbackDueIso: string
): MilestoneCreateRequest[] {
  return milestones.map((m, idx) => ({
    id: m.id,
    title: m.title.trim() || `Giai đoạn ${idx + 1}`,
    note: m.note?.trim() || null,
    guide_artifact_key: m.guide_artifact_key?.trim() || null,
    due_date: toIsoOrNull(m.due_date) || fallbackDueIso,
    until_date: m.until_date ? toIsoOrNull(m.until_date) : null,
    weight_percent: Number(m.weight_percent) || 0,
    is_graded: m.is_graded !== false,
    grade_category: m.is_graded === false ? null : (m.grade_category || "ASSIGNMENT"),
    sort_order: idx + 1,
    is_viva_required: Boolean(m.is_viva_required),
    viva_difficulty: m.viva_difficulty || "MEDIUM",
    viva_question_count: m.viva_question_count || 3,
  }));
}
