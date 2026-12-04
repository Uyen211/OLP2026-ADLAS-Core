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

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { assessmentService } from "../../../../../services/assessmentService";
import { courseService } from "../../../../../services/courseService";
import { useCourseContextStore } from "../../../../../stores/courseContextStore";
import type { AssignmentDetail, MilestoneResponse, PledgeStatusResponse, RubricResponse } from "../../../../../types/assessment";
import type { LOResponse } from "../../../../../types/course";
import { toast } from "../../../components/Toast";
import { resolveErrorMessage } from "../../../constants/errorMessages";

export const AI_TOOL_OPTIONS = [
  { id: "chatgpt", label: "ChatGPT (OpenAI)" },
  { id: "claude", label: "Claude (Anthropic)" },
  { id: "copilot", label: "GitHub Copilot" },
  { id: "gemini", label: "Google Gemini" },
  { id: "cursor", label: "Cursor AI" },
  { id: "other", label: "Công cụ khác" },
];

export function useAssignmentDetail(courseId?: string, assignmentId?: string) {
  const [assignment, setAssignment] = useState<AssignmentDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Form State
  const [projectTitle, setProjectTitle] = useState<string>("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [linkUrls, setLinkUrls] = useState<string[]>([""]);
  const [studentComments, setStudentComments] = useState<string>("");
  const [milestones, setMilestones] = useState<MilestoneResponse[]>([]);
  const [selectedMilestoneId, setSelectedMilestoneId] = useState("");
  const submissionIdempotencyKey = useRef<string | null>(null);

  // AI Disclosure Form State
  const [selfContributionPct, setSelfContributionPct] = useState<number>(80);
  const [selectedAiTools, setSelectedAiTools] = useState<string[]>([]);
  const [aiUsageDescription, setAiUsageDescription] = useState<string>("");
  const [isPledgeSigned, setIsPledgeSigned] = useState<boolean>(false);
  const [showResubmitConfirm, setShowResubmitConfirm] = useState<boolean>(false);
  const activeCourseRole = useCourseContextStore((s) => s.activeRole);

  // Rubric & Academic Integrity Pledge state (T2-P-M3-02, T2-P-M3-03)
  const [rubric, setRubric] = useState<RubricResponse | null>(null);
  const [rubricLoading, setRubricLoading] = useState<boolean>(false);
  const [learningObjectives, setLearningObjectives] = useState<LOResponse[]>([]);
  const [pledgeStatus, setPledgeStatus] = useState<PledgeStatusResponse | null>(null);
  const [pledgeModalOpen, setPledgeModalOpen] = useState<boolean>(false);

  // Validation Errors
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const fetchAssignment = useCallback(async (silent = false) => {
    if (!assignmentId) return;
    try {
      if (!silent) {
        setLoading(true);
        setRubricLoading(true);
      }
      const data = await assessmentService.getAssignmentDetail(assignmentId);
      setAssignment(data);
      if (data.submission_schedule_mode === "MILESTONES") {
        const milestoneRows = await assessmentService.listMilestones(assignmentId);
        setMilestones(milestoneRows);
        setSelectedMilestoneId((current) => current || milestoneRows[0]?.id || "");
      } else {
        setMilestones([]);
        setSelectedMilestoneId("");
      }

      const resolvedCourseId = courseId || data.course_id;
      const [rubricData, pledgeData, losData] = await Promise.all([
        assessmentService.getRubric(assignmentId).catch(() => null),
        assessmentService.getIntegrityPledge(assignmentId).catch(() => null),
        resolvedCourseId
          ? courseService.listLearningObjectives(resolvedCourseId).catch(() => [] as LOResponse[])
          : Promise.resolve([] as LOResponse[]),
      ]);
      setRubric(rubricData);
      setPledgeStatus(pledgeData);
      setLearningObjectives(losData);
      if (pledgeData?.signed) {
        setIsPledgeSigned(true);
        if (typeof pledgeData.self_contribution_pct === "number") {
          setSelfContributionPct(pledgeData.self_contribution_pct);
        } else if ((data.ai_policy_level || "").toUpperCase() === "RED") {
          setSelfContributionPct(100);
        }
      } else if ((data.ai_policy_level || "").toUpperCase() === "RED") {
        setSelfContributionPct(100);
      }
    } catch (err: any) {
      toast.error(resolveErrorMessage(err?.code, "Không thể tải thông tin bài tập."));
    } finally {
      setLoading(false);
      setRubricLoading(false);
    }
  }, [assignmentId, courseId]);

  useEffect(() => {
    fetchAssignment();
  }, [fetchAssignment]);

  const handleToolToggle = (toolId: string) => {
    setSelectedAiTools((prev) =>
      prev.includes(toolId) ? prev.filter((id) => id !== toolId) : [...prev, toolId]
    );
  };

  const addSelectedFiles = (files: File[]) => {
    if (files.length === 0) return;
    setSelectedFiles((current) => {
      const known = new Set(current.map((file) => `${file.name}:${file.size}:${file.lastModified}`));
      const additions = files.filter((file) => {
        const key = `${file.name}:${file.size}:${file.lastModified}`;
        if (known.has(key)) return false;
        known.add(key);
        return true;
      });
      return [...current, ...additions];
    });
    setFormErrors((previous) => ({ ...previous, file: "" }));
  };

  // Due Date & Late Calculation
  const deadlineStatus = useMemo(() => {
    if (!assignment) return null;
    const now = new Date();
    const currentMilestone = assignment.submission_schedule_mode === "MILESTONES"
      ? milestones.find((item) => item.id === selectedMilestoneId)
      : undefined;
    const dueDate = new Date(currentMilestone?.due_date || assignment.due_date);
    const activeUntilDate = currentMilestone?.until_date ?? assignment.until_date;
    const untilDate = activeUntilDate ? new Date(activeUntilDate) : null;

    const isPastDue = now > dueDate;
    const isPastCutoff = untilDate ? now > untilDate : false;

    let diffMs = dueDate.getTime() - now.getTime();
    let text = "";
    if (isPastCutoff) {
      text = "Đã quá hạn chót cho phép nộp bài";
    } else if (isPastDue) {
      const lateDays = Math.ceil((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
      const maxPoints = assignment.max_points || 10;
      const penaltyEst = Math.min(maxPoints, lateDays * ((assignment.late_penalty_percent || 0) / 100) * maxPoints);
      text = `Trễ hạn ${lateDays} ngày (Trừ ước tính ${penaltyEst.toFixed(2)} điểm)`;
    } else {
      const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      text = `Còn lại ${days} ngày ${hours} giờ`;
    }

    return {
      isPastDue,
      isPastCutoff,
      text,
      dueDate,
      untilDate,
    };
  }, [assignment, milestones, selectedMilestoneId]);

  // Validation
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!projectTitle.trim() || projectTitle.trim().length < 5) {
      errors.projectTitle = "Vui lòng nhập tên đề tài / đề án cụ thể của bạn (tối thiểu 5 ký tự).";
    }

    const normalizedLinks = linkUrls.map((value) => value.trim()).filter(Boolean);
    if (selectedFiles.length === 0 && normalizedLinks.length === 0) {
      errors.file = "Vui lòng thêm ít nhất một tệp hoặc liên kết.";
    }
    if (assignment) {
      const totalBytes = selectedFiles.reduce((sum, file) => sum + file.size, 0);
      if (totalBytes > assignment.max_file_size_mb * 1024 * 1024) {
        errors.file = `Tổng dung lượng vượt quá giới hạn ${assignment.max_file_size_mb} MB.`;
      }
      for (const selectedFile of selectedFiles) {
        const ext = `.${selectedFile.name.split(".").pop()?.toLowerCase()}`;
        const allowed = assignment.allowed_extensions.split(",").map((e) => e.trim().toLowerCase());
        if (!allowed.includes(ext) && !allowed.includes("*")) {
          errors.file = `Định dạng tệp không hợp lệ. Chỉ chấp nhận: ${assignment.allowed_extensions}`;
          break;
        }
      }
    }
    for (const link of normalizedLinks) {
      if (!/^https:\/\//i.test(link)) {
        errors.git = "Liên kết phải bắt đầu bằng https://.";
        break;
      }
    }

    const normalizedAiPolicy = (assignment?.ai_policy_level || "YELLOW").toUpperCase();
    if (
      normalizedAiPolicy !== "RED" &&
      selfContributionPct < 100 &&
      aiUsageDescription.trim().length < 20
    ) {
      errors.aiDescription = "Mô tả giải trình sử dụng AI phải đạt tối thiểu 20 ký tự.";
    }

    if (!isPledgeSigned) {
      errors.pledge = "Bạn phải xác nhận cam kết trung thực học thuật trước khi nộp.";
    }
    if (assignment?.submission_schedule_mode === "MILESTONES" && !selectedMilestoneId) {
      errors.milestone = "Vui lòng chọn mốc nộp bài.";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const executeSubmit = async () => {
    if (!assignment || !assignmentId) return;
    try {
      setSubmitting(true);
      setShowResubmitConfirm(false);

      const uploadedArtifacts = await Promise.all(selectedFiles.map(async (file) => {
        const uploaded = await assessmentService.uploadFile(file);
        if (!uploaded.file_url) {
          throw new Error(`Máy chủ chưa lưu được tệp ${file.name}. Vui lòng thử tải lại tệp.`);
        }
        return { artifact_type: "FILE" as const, url: uploaded.file_url, file_name: uploaded.file_name || file.name };
      }));
      const submittedLinks = linkUrls.map((value) => value.trim()).filter(Boolean);
      if (uploadedArtifacts.length === 0 && submittedLinks.length === 0) {
        setFormErrors((previous) => ({
          ...previous,
          file: "Chưa có tệp hoặc liên kết hợp lệ. Hãy chọn tệp hoặc thêm liên kết trước khi nộp.",
        }));
        return;
      }

      const payload = {
        milestone_id: assignment.submission_schedule_mode === "MILESTONES" ? selectedMilestoneId : undefined,
        idempotency_key: submissionIdempotencyKey.current || (submissionIdempotencyKey.current = crypto.randomUUID()),
        project_title: projectTitle.trim(),
        file_url: uploadedArtifacts[0]?.url,
        file_name: uploadedArtifacts[0]?.file_name,
        git_repo_url: submittedLinks.find((url) => /github\.com\//i.test(url)),
        artifacts: [...uploadedArtifacts, ...submittedLinks.map((url) => ({ artifact_type: "LINK" as const, url }))],
        comments: studentComments.trim() || undefined,
        ai_disclosure: {
          self_contribution_pct: selfContributionPct,
          tools_used: selectedAiTools,
          usage_description: aiUsageDescription.trim(),
        },
        is_pledge_signed: isPledgeSigned,
      };

      const result = await assessmentService.createSubmission(assignmentId, payload);
      submissionIdempotencyKey.current = null;
      toast.success(`Nộp bài thành công (Phiên bản v${result.version})!`);

      // Reset form fields (keep pledge status synced with DB)
        setSelectedFiles([]);
        setLinkUrls([""]);
      setStudentComments("");
      setFormErrors({});

      // Refresh list
      await fetchAssignment(true);
    } catch (err: any) {
      toast.error(resolveErrorMessage(err?.code, err?.message || "Không thể gửi bài nộp."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignment || !assignmentId) return;

    if (!validateForm()) {
      toast.error("Vui lòng hoàn thiện các trường dữ liệu theo quy định.");
      return;
    }

    if (deadlineStatus?.isPastCutoff) {
      toast.error(resolveErrorMessage("E-8"));
      return;
    }

    const hasExistingForScope =
      assignment.submission_schedule_mode === "MILESTONES"
        ? Boolean(assignment.submissions?.some((s) => s.milestone_id === selectedMilestoneId))
        : Boolean(assignment.submissions && assignment.submissions.length > 0);
    if (hasExistingForScope) {
      setShowResubmitConfirm(true);
      return;
    }

    await executeSubmit();
  };

  return {
    assignment, loading, submitting, projectTitle, setProjectTitle,
    selectedFiles, setSelectedFiles, linkUrls, setLinkUrls, studentComments, setStudentComments,
    milestones, selectedMilestoneId, setSelectedMilestoneId,
    selfContributionPct, setSelfContributionPct, selectedAiTools, setSelectedAiTools,
    aiUsageDescription, setAiUsageDescription, isPledgeSigned, setIsPledgeSigned,
    showResubmitConfirm, setShowResubmitConfirm, activeCourseRole,
    rubric, rubricLoading, learningObjectives, pledgeStatus, setPledgeStatus,
    pledgeModalOpen, setPledgeModalOpen, formErrors, setFormErrors,
    fetchAssignment, handleToolToggle, addSelectedFiles, deadlineStatus, executeSubmit, handleSubmit,
  };
}
