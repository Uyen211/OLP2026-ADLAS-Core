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

import { useEffect, useMemo, useState } from "react";
import { assessmentService } from "../../../../../services/assessmentService";
import { gradebookService } from "../../../../../services/gradebookService";
import { ApiError } from "../../../../../services/httpClient";
import type {
  AIPolicyLevel, AssignmentAuthoringResponse, AssignmentCreateRequest,
  AssignmentDetail, AssignmentUpdateRequest, MilestoneCreateRequest, SubmissionType,
} from "../../../../../types/assessment";
import type { GradebookPageData } from "../../../../../types/gradebook";
import { showToast } from "../../../components/Toast";
import {
  computeScheduleValidation,
  defaultDueDateInput,
  normalizeMilestonesPayload,
  toIsoOrNull,
  toLocalDatetimeInput,
  validateAssignmentFields,
} from "./assignmentFormUtils";

export function useAssignmentForm(
  open: boolean,
  courseId: string,
  editingAssignment: AssignmentDetail | AssignmentAuthoringResponse | null | undefined,
  onSaved: (saved: AssignmentAuthoringResponse) => void,
  onClose: () => void
) {
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [submissionType, setSubmissionType] = useState<SubmissionType>("HYBRID");
  const [allowedExtensions, setAllowedExtensions] = useState(".zip,.pdf,.docx");
  const [maxFileSizeMb, setMaxFileSizeMb] = useState(25);
  const [maxPoints, setMaxPoints] = useState(10);
  const [gradeCategory, setGradeCategory] = useState<"ASSIGNMENT" | "MIDTERM" | "FINAL" | "PRACTICE">("ASSIGNMENT");
  const [gradeGroupId, setGradeGroupId] = useState("");
  const [weightPercent, setWeightPercent] = useState("");
  const [gradebookGroups, setGradebookGroups] = useState<GradebookPageData["groups"]>([]);
  const [isGroupAssignment, setIsGroupAssignment] = useState(false);
  const [groupFormationMode, setGroupFormationMode] = useState<"SELF_FORM" | "INSTRUCTOR_ASSIGN">("SELF_FORM");
  const [groupMinSize, setGroupMinSize] = useState(1);
  const [groupMaxSize, setGroupMaxSize] = useState(5);
  const [groupFormationDeadline, setGroupFormationDeadline] = useState("");
  const [topicManagementMode, setTopicManagementMode] = useState<"INSTRUCTOR_PROVIDED" | "STUDENT_PROPOSED">("INSTRUCTOR_PROVIDED");
  const [isPeerReviewRequired, setIsPeerReviewRequired] = useState(false);
  const [submissionScheduleMode, setSubmissionScheduleMode] = useState<"SINGLE" | "MILESTONES">("SINGLE");
  const [milestones, setMilestones] = useState<MilestoneCreateRequest[]>([]);
  const [isTransferTask, setIsTransferTask] = useState(false);
  const [maxAttempts, setMaxAttempts] = useState("");
  const [availableFrom, setAvailableFrom] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [untilDate, setUntilDate] = useState("");
  const [latePenaltyPercent, setLatePenaltyPercent] = useState(5);
  const [aiPolicyLevel, setAiPolicyLevel] = useState<AIPolicyLevel>("YELLOW");
  const [isVivaRequired, setIsVivaRequired] = useState(true);
  const [vivaQuestionCount, setVivaQuestionCount] = useState(3);
  const [vivaDifficulty, setVivaDifficulty] = useState<"EASY" | "MEDIUM" | "HARD">("MEDIUM");
  const [savingMode, setSavingMode] = useState<"draft" | "publish" | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [instructionsError, setInstructionsError] = useState<string | null>(null);
  const [dueDateError, setDueDateError] = useState<string | null>(null);
  const [maxAttemptsError, setMaxAttemptsError] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    if (courseId) {
      void gradebookService.get(courseId).then((gb) => setGradebookGroups(gb.groups || [])).catch(() => {});
    }
    if (editingAssignment) {
      setTitle(editingAssignment.title);
      setInstructions(editingAssignment.instructions || "");
      setAttachmentUrl(editingAssignment.attachment_url ?? "");
      setSubmissionType(
        (editingAssignment.submission_type as SubmissionType) || "HYBRID"
      );
      setAllowedExtensions(editingAssignment.allowed_extensions || ".zip,.pdf,.docx");
      setMaxFileSizeMb(editingAssignment.max_file_size_mb || 25);
      setMaxPoints(Number(editingAssignment.max_points ?? 10));
      setIsGroupAssignment(Boolean(editingAssignment.is_group_assignment));
      const editingAny = editingAssignment as unknown as Record<string, unknown>;
      const existingGradeCategory = String(editingAny.grade_category || "ASSIGNMENT");
      setGradeCategory(existingGradeCategory === "HOMEWORK" ? "ASSIGNMENT" : existingGradeCategory as "ASSIGNMENT" | "MIDTERM" | "FINAL" | "PRACTICE");
      setGradeGroupId(String(editingAny.grade_group_id || ""));
      setWeightPercent(editingAny.weight_percent != null ? String(editingAny.weight_percent) : "");
      setGroupFormationMode((editingAny.group_formation_mode as "SELF_FORM" | "INSTRUCTOR_ASSIGN") || "SELF_FORM");
      setGroupMinSize(Number(editingAny.group_min_size ?? 1));
      setGroupMaxSize(Number(editingAny.group_max_size ?? 5));
      setGroupFormationDeadline(toLocalDatetimeInput(editingAny.group_formation_deadline as string | null));
      setTopicManagementMode((editingAny.topic_management_mode as "INSTRUCTOR_PROVIDED" | "STUDENT_PROPOSED") || "INSTRUCTOR_PROVIDED");
      setIsPeerReviewRequired(Boolean(editingAny.is_peer_review_required));
      const schedMode = (editingAny.submission_schedule_mode as "SINGLE" | "MILESTONES") || "SINGLE";
      setSubmissionScheduleMode(schedMode);
      setMilestones([]);
      if (schedMode === "MILESTONES") {
        void assessmentService.listMilestones(editingAssignment.id).then((list) => {
          setMilestones(
            list.map((m) => ({
              id: m.id,
              title: m.title,
              note: m.note ?? "",
              guide_artifact_key: m.guide_artifact_key ?? "",
              due_date: toLocalDatetimeInput(m.due_date),
              until_date: m.until_date ? toLocalDatetimeInput(m.until_date) : null,
              weight_percent: m.weight_percent,
              is_graded: m.is_graded !== false,
              grade_category: (m.grade_category as "ASSIGNMENT" | "MIDTERM" | "FINAL" | null) || "ASSIGNMENT",
              sort_order: m.sort_order,
              is_viva_required: Boolean(m.is_viva_required),
              viva_difficulty: m.viva_difficulty || "MEDIUM",
              viva_question_count: m.viva_question_count || 3,
            }))
          );
        }).catch(() => {});
      }
      setIsTransferTask(Boolean(editingAssignment.is_transfer_task));
      setMaxAttempts(editingAssignment.max_attempts != null ? String(editingAssignment.max_attempts) : "");
      setAvailableFrom(toLocalDatetimeInput(editingAssignment.available_from));
      setDueDate(toLocalDatetimeInput(editingAssignment.due_date));
      setUntilDate(toLocalDatetimeInput(editingAssignment.until_date));
      setLatePenaltyPercent(Number(editingAssignment.late_penalty_percent ?? 5));
      setAiPolicyLevel((editingAssignment.ai_policy_level as AIPolicyLevel) || "YELLOW");
      setIsVivaRequired(Boolean(editingAssignment.is_viva_required));
      setVivaQuestionCount(editingAssignment.viva_question_count || 3);
      setVivaDifficulty(((editingAny.viva_difficulty as "EASY" | "MEDIUM" | "HARD") || "MEDIUM"));
    } else {
      setTitle("");
      setInstructions("");
      setAttachmentUrl("");
      setSubmissionType("FILE_UPLOAD");
      setAllowedExtensions(".zip,.pdf,.docx");
      setMaxFileSizeMb(25);
      setMaxPoints(10);
      setGradeCategory("ASSIGNMENT");
      setGradeGroupId("");
      setWeightPercent("");
      setIsGroupAssignment(false);
      setGroupFormationMode("SELF_FORM");
      setGroupMinSize(1);
      setGroupMaxSize(5);
      setGroupFormationDeadline("");
      setTopicManagementMode("INSTRUCTOR_PROVIDED");
      setIsPeerReviewRequired(false);
      setSubmissionScheduleMode("SINGLE");
      setMilestones([]);
      setIsTransferTask(false);
      setMaxAttempts("");
      setAvailableFrom("");
      setDueDate(defaultDueDateInput());
      setUntilDate("");
      setLatePenaltyPercent(5);
      setAiPolicyLevel("YELLOW");
      setIsVivaRequired(true);
      setVivaQuestionCount(3);
      setVivaDifficulty("MEDIUM");
    }
    setTitleError(null); setInstructionsError(null); setDueDateError(null);
    setMaxAttemptsError(null); setBannerError(null); setSavingMode(null);
  }, [open, editingAssignment]);
  useEffect(() => {
    if (!open || !courseId) return;
    let active = true;
    gradebookService.get(courseId).then((data) => {
      if (!active) return;
      const groups = data.groups.filter((group) => group.is_active);
      const scope = gradeCategory === "ASSIGNMENT" ? "assignments" : gradeCategory.toLowerCase();
      const matches = groups.filter((group) => group.category_scope === scope);
      if (matches.length > 0 && (!gradeGroupId || !matches.some(m => m.id === gradeGroupId))) {
        setGradeGroupId(matches[0].id);
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [open, courseId, gradeCategory, gradeGroupId]);
  // Kiểm tra tức thì ràng buộc lịch nộp bài E-ASN-01: available_from <= due_date <= until_date
  const scheduleValidation = useMemo(() => computeScheduleValidation(availableFrom, dueDate, untilDate), [availableFrom, dueDate, untilDate]);
  const handleAttachmentUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingAttachment(true);
    setBannerError(null);
    try {
      const uploaded = await assessmentService.uploadFile(file);
      setAttachmentUrl(uploaded.file_url);
      showToast("success", `Đã tải tệp đề bài "${uploaded.file_name}" lên hệ thống.`);
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể tải tệp đính kèm đề bài."
      );
    } finally {
      setUploadingAttachment(false);
      event.target.value = "";
    }
  };
  const validateFields = (): boolean => {
    const res = validateAssignmentFields({
      title, instructions, dueDate, maxAttempts, hasScheduleError: scheduleValidation.hasError,
    });
    setTitleError(res.titleError);
    setInstructionsError(res.instructionsError);
    setDueDateError(res.dueDateError);
    setMaxAttemptsError(res.maxAttemptsError);
    return res.valid;
  };
  const handleSave = async (shouldPublish: boolean) => {
    if (!validateFields()) return;
    const dueIso = toIsoOrNull(dueDate);
    if (!dueIso) {
      setDueDateError("Định dạng Hạn nộp chính thức không hợp lệ.");
      return;
    }
    const parsedAttempts =
      maxAttempts.trim() !== "" ? Number(maxAttempts.trim()) : null;
    const clampedSize = Math.min(500, Math.max(1, Number(maxFileSizeMb) || 25));
    const clampedMaxPoints = Math.max(0.5, Number(maxPoints) || 10);
    const clampedMinGroup = Math.max(1, Number(groupMinSize) || 3);
    const clampedMaxGroup = Math.max(clampedMinGroup, Number(groupMaxSize) || 5);
    const clampedPenalty = Math.min(100, Math.max(0, Number(latePenaltyPercent) || 0));
    const clampedViva = Math.min(10, Math.max(1, Number(vivaQuestionCount) || 3));
    if (submissionScheduleMode === "MILESTONES") {
      if (milestones.length === 0) {
        setBannerError("Vui lòng thêm ít nhất 1 giai đoạn nộp bài (Milestone) hoặc chọn Nộp 1 lần.");
        return;
      }
      const totalW = milestones.reduce((s, m) => s + (Number(m.weight_percent) || 0), 0);
      if (Math.abs(totalW - 100) >= 0.01) {
        setBannerError(`Tổng trọng số các giai đoạn phải bằng 100% (hiện tại: ${totalW}%).`);
        return;
      }
    }
    setSavingMode(shouldPublish ? "publish" : "draft");
    setBannerError(null);
    try {
      let saved: AssignmentAuthoringResponse;
      if (editingAssignment) {
        const updatePayload: AssignmentUpdateRequest = {
          title: title.trim(),
          instructions,
          attachment_url: attachmentUrl.trim() || null,
          submission_type: submissionType,
          allowed_extensions: allowedExtensions.trim() || ".zip,.pdf,.docx",
          max_file_size_mb: clampedSize,
          max_points: clampedMaxPoints,
          is_group_assignment: isGroupAssignment,
          group_formation_mode: groupFormationMode,
          group_min_size: clampedMinGroup,
          group_max_size: clampedMaxGroup,
          group_formation_deadline: toIsoOrNull(groupFormationDeadline),
          topic_management_mode: topicManagementMode,
          is_peer_review_required: isPeerReviewRequired,
          grade_category: submissionScheduleMode === "SINGLE" ? gradeCategory : null,
          grade_group_id: submissionScheduleMode !== "SINGLE" || gradeCategory === "PRACTICE" ? null : gradeGroupId || null,
          weight_percent: submissionScheduleMode === "SINGLE" && gradeCategory !== "PRACTICE" && weightPercent.trim() !== "" ? Number(weightPercent) : null,
          submission_schedule_mode: submissionScheduleMode,
          is_transfer_task: isTransferTask,
          available_from: toIsoOrNull(availableFrom),
          due_date: dueIso,
          until_date: toIsoOrNull(untilDate),
          late_penalty_percent: clampedPenalty,
          is_viva_required: isVivaRequired,
          viva_question_count: clampedViva,
          viva_difficulty: vivaDifficulty,
          ai_policy_level: aiPolicyLevel,
          max_attempts: parsedAttempts,
        };
        saved = await assessmentService.updateAssignment(
          editingAssignment.id,
          updatePayload
        );
        if (shouldPublish && !saved.is_published) {
          saved = await assessmentService.publishAssignment(saved.id);
        }
      } else {
        const createPayload: AssignmentCreateRequest = {
          title: title.trim(),
          instructions,
          attachment_url: attachmentUrl.trim() || null,
          submission_type: submissionType,
          allowed_extensions: allowedExtensions.trim() || ".zip,.pdf,.docx",
          max_file_size_mb: clampedSize,
          max_points: clampedMaxPoints,
          is_group_assignment: isGroupAssignment,
          group_formation_mode: groupFormationMode,
          group_min_size: clampedMinGroup,
          group_max_size: clampedMaxGroup,
          group_formation_deadline: toIsoOrNull(groupFormationDeadline),
          topic_management_mode: topicManagementMode,
          is_peer_review_required: isPeerReviewRequired,
          grade_category: submissionScheduleMode === "SINGLE" ? gradeCategory : null,
          grade_group_id: submissionScheduleMode !== "SINGLE" || gradeCategory === "PRACTICE" ? null : gradeGroupId || null,
          weight_percent: submissionScheduleMode === "SINGLE" && gradeCategory !== "PRACTICE" && weightPercent.trim() !== "" ? Number(weightPercent) : null,
          submission_schedule_mode: submissionScheduleMode,
          is_transfer_task: isTransferTask,
          available_from: toIsoOrNull(availableFrom),
          due_date: dueIso,
          until_date: toIsoOrNull(untilDate),
          late_penalty_percent: clampedPenalty,
          is_viva_required: isVivaRequired,
          viva_question_count: clampedViva,
          viva_difficulty: vivaDifficulty,
          ai_policy_level: aiPolicyLevel,
          max_attempts: parsedAttempts,
          publish: shouldPublish,
        };
        saved = await assessmentService.createAssignment(courseId, createPayload);
      }
      if (submissionScheduleMode === "MILESTONES" && milestones.length > 0) {
        await assessmentService.saveMilestones(saved.id, normalizeMilestonesPayload(milestones, dueIso));
      }
      showToast(
        "success",
        editingAssignment
          ? "Đã cập nhật cấu hình bài tập thành công."
          : shouldPublish
            ? "Đã tạo và xuất bản bài tập thành công."
            : "Đã lưu bài tập ở trạng thái bản nháp."
      );
      onSaved(saved);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setBannerError(err.message);
      } else {
        setBannerError("Không thể lưu cấu hình bài tập. Vui lòng thử lại.");
      }
    } finally {
      setSavingMode(null);
    }
  };
  const isBusy = savingMode !== null || uploadingAttachment;
  const isAlreadyPublished = Boolean(
    editingAssignment && editingAssignment.is_published !== false
  );
  return {
    title, setTitle, instructions, setInstructions, attachmentUrl, setAttachmentUrl,
    uploadingAttachment, submissionType, setSubmissionType, allowedExtensions, setAllowedExtensions,
    maxFileSizeMb, setMaxFileSizeMb, maxPoints, setMaxPoints, gradeCategory, setGradeCategory,
    gradeGroupId, setGradeGroupId, weightPercent, setWeightPercent, gradebookGroups, isGroupAssignment, setIsGroupAssignment,
    groupFormationMode, setGroupFormationMode, groupMinSize, setGroupMinSize,
    groupMaxSize, setGroupMaxSize, groupFormationDeadline, setGroupFormationDeadline,
    topicManagementMode, setTopicManagementMode, isPeerReviewRequired, setIsPeerReviewRequired,
    submissionScheduleMode, setSubmissionScheduleMode, milestones, setMilestones,
    isTransferTask, setIsTransferTask, maxAttempts, setMaxAttempts,
    availableFrom, setAvailableFrom, dueDate, setDueDate, untilDate, setUntilDate,
    latePenaltyPercent, setLatePenaltyPercent, aiPolicyLevel, setAiPolicyLevel,
    isVivaRequired, setIsVivaRequired, vivaQuestionCount, setVivaQuestionCount,
    vivaDifficulty, setVivaDifficulty, savingMode, titleError, setTitleError,
    instructionsError, setInstructionsError, dueDateError, setDueDateError,
    maxAttemptsError, setMaxAttemptsError, bannerError, setBannerError,
    scheduleValidation, isBusy, isAlreadyPublished, handleAttachmentUpload, handleSave,
  };
}
export type AssignmentFormState = ReturnType<typeof useAssignmentForm>;
