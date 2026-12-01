// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  ClipboardList,
  Download,
  FileCheck2,
  FileText,
  GitBranch,
  History,
  Lock,
  ShieldCheck,
  Sparkles,
  Target,
  UploadCloud,
  Users,
} from "lucide-react";
import { clsx } from "clsx";
import { DoodleIcon } from "@oreo-design/doodle-icons";
import { RoughNotation } from "react-rough-notation";

import { assessmentService } from "../../../../services/assessmentService";
import { courseService } from "../../../../services/courseService";
import { useCourseContextStore } from "../../../../stores/courseContextStore";
import { AppShell } from "../../../../components/layouts";
import {
  AIPolicyBadge,
  Badge,
  Button,
  Dialog,
  LoadingState,
} from "../../../../components/ui";
import type {
  AssignmentDetail,
  PledgeStatusResponse,
  RubricResponse,
  Submission,
  MilestoneResponse,
} from "../../../../types/assessment";
import type { LOResponse } from "../../../../types/course";
import { MarkdownRenderer } from "../../components/MarkdownRenderer";
import { toast } from "../../components/Toast";
import { resolveErrorMessage } from "../../constants/errorMessages";
import {
  AcademicIntegrityModal,
  type SignedPledgeResult,
} from "./AcademicIntegrityModal";
import { RubricPreviewCard } from "./RubricPreviewCard";

const AI_TOOL_OPTIONS = [
  { id: "chatgpt", label: "ChatGPT (OpenAI)" },
  { id: "claude", label: "Claude (Anthropic)" },
  { id: "copilot", label: "GitHub Copilot" },
  { id: "gemini", label: "Google Gemini" },
  { id: "cursor", label: "Cursor AI" },
  { id: "other", label: "Công cụ khác" },
];

export const AssignmentDetailPage: React.FC = () => {
  const { courseId, assignmentId } = useParams<{ courseId: string; assignmentId: string }>();
  const navigate = useNavigate();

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
  const [selectedHistorySubmission, setSelectedHistorySubmission] = useState<Submission | null>(null);
  const activeCourseRole = useCourseContextStore((s) => s.activeRole);

  // Rubric & Academic Integrity Pledge state (T2-P-M3-02, T2-P-M3-03)
  const [rubric, setRubric] = useState<RubricResponse | null>(null);
  const [rubricLoading, setRubricLoading] = useState<boolean>(false);
  const [learningObjectives, setLearningObjectives] = useState<LOResponse[]>([]);
  const [pledgeStatus, setPledgeStatus] = useState<PledgeStatusResponse | null>(null);
  const [pledgeModalOpen, setPledgeModalOpen] = useState<boolean>(false);

  // Validation Errors
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const fetchAssignment = useCallback(async () => {
    if (!assignmentId) return;
    try {
      setLoading(true);
      setRubricLoading(true);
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
        }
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

    if (
      normalizedAiPolicy !== "RED" &&
      (selectedAiTools.length > 0 || selfContributionPct < 100) &&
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
      await fetchAssignment();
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

    if (assignment.submissions && assignment.submissions.length > 0) {
      setShowResubmitConfirm(true);
      return;
    }

    await executeSubmit();
  };

  if (loading) {
    return (
      <AppShell breadcrumbs={[{ label: "Khóa học", to: "/courses" }, { label: "Bài tập" }]}>
        <div className="mx-auto max-w-4xl py-10">
          <LoadingState label="Đang tải thông tin bài tập…" rows={4} />
        </div>
      </AppShell>
    );
  }

  if (!assignment) {
    return (
      <AppShell breadcrumbs={[{ label: "Khóa học", to: "/courses" }, { label: "Không tìm thấy" }]}>
        <div className="mx-auto max-w-4xl rounded-[var(--radius-xl)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-8 text-center">
          <AlertCircle className="mx-auto h-12 w-12 text-[var(--status-danger)]" />
          <h2 className="mt-4 font-display text-xl font-semibold text-[var(--ink-primary)]">
            Không tìm thấy bài tập
          </h2>
          <p className="mt-2 text-sm text-[var(--ink-secondary)]">
            Bài tập này có thể chưa được kích hoạt hoặc bạn không có quyền truy cập.
          </p>
          <Button className="mt-6" variant="secondary" onClick={() => navigate(-1)}>
            Quay lại
          </Button>
        </div>
      </AppShell>
    );
  }

  const latestSubmission: Submission | undefined =
    assignment.submissions && assignment.submissions.length > 0
      ? assignment.submissions[0]
      : undefined;
  const latestSubmissionMilestone = milestones.find((item) => item.id === latestSubmission?.milestone_id);
  const assignmentVivaRequired = Boolean(assignment.is_viva_required || milestones.some((item) => item.is_viva_required));
  const vivaCardVisible = latestSubmission
    ? Boolean(assignment.is_viva_required || latestSubmissionMilestone?.is_viva_required)
    : Boolean(assignment.is_viva_required || milestones.find((item) => item.id === selectedMilestoneId)?.is_viva_required);

  const isInstructor =
    assignment.my_role === "INSTRUCTOR" || activeCourseRole === "INSTRUCTOR";
  const resolvedCourseId = courseId || assignment.course_id;
  const rubricEditHref = resolvedCourseId
    ? `/courses/${resolvedCourseId}/assignments/${assignment.id}/rubric`
    : undefined;
  const normalizedAiPolicy = (assignment.ai_policy_level || "YELLOW").toUpperCase();
  const requiresIntegrityModal = true;
  const isUploadLocked =
    !isInstructor && requiresIntegrityModal && !pledgeStatus?.signed;

  const handlePledgeSigned = (result: SignedPledgeResult) => {
    setPledgeStatus(result.pledge);
    setSelfContributionPct(result.selfContributionPct);
    setSelectedAiTools(result.toolsUsed);
    if (result.usageDescription) {
      setAiUsageDescription(result.usageDescription);
    }
    setIsPledgeSigned(true);
    setFormErrors((prev) => ({
      ...prev,
      pledge: "",
      aiDescription: "",
    }));
    setPledgeModalOpen(false);
  };

  return (
    <AppShell
      breadcrumbs={[
        { label: "Khóa học", to: "/courses" },
        { label: "Bài tập & Đồ án", to: resolvedCourseId ? `/courses/${resolvedCourseId}?tab=assignments` : "/courses" },
        { label: assignment.title },
      ]}
      isInstructorOverride={isInstructor}
    >
      <div className="space-y-6">
        {/* Top Breadcrumb & Editorial Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to={courseId ? `/courses/${courseId}/assignments` : "/courses"}
              className="btn-tactile inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] text-[var(--ink-secondary)] hover:bg-[var(--color-sky-whisper)] hover:text-[var(--ink-primary)] shadow-[var(--shadow-xs)]"
              title="Quay lại danh sách bài tập môn học"
              aria-label="Quay lại danh sách bài tập môn học"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--ink-secondary)]">
                <span>Môn học</span>
                <span>/</span>
                <span className="font-semibold text-[var(--color-sky-link)]">
                  Đánh giá năng lực
                </span>
              </div>
              <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
                {assignment.title}
              </h1>
            </div>
          </div>

          {/* Academic Policy & Viva Badges */}
          <div className="flex flex-wrap items-center gap-2">
            {assignmentVivaRequired && (
              <Badge variant="ai" icon={<Sparkles className="h-3.5 w-3.5" />}>
                Vấn đáp Viva ({assignment.viva_question_count || 3} câu)
              </Badge>
            )}
            <AIPolicyBadge level={normalizedAiPolicy} />
          </div>
        </div>

        {isInstructor && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-[var(--color-sky-mist)] px-5 py-3.5">
            <p className="text-xs font-medium text-[var(--ink-primary)]">
              Chế độ Giảng viên: Bạn có thể kiểm tra toàn bộ bản tóm tắt AI, câu hỏi Viva và câu trả lời của sinh viên.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              {rubricEditHref && (
                <Link to={rubricEditHref}>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<ClipboardList className="h-4 w-4" />}
                  >
                    Thiết kế Rubric
                  </Button>
                </Link>
              )}
              <Link
                to={
                  resolvedCourseId
                    ? `/courses/${resolvedCourseId}/assignments/${assignment.id}/groups`
                    : `/assignments/${assignment.id}/groups`
                }
              >
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Users className="h-4 w-4" />}
                >
                  Nhóm đồ án &amp; Giai đoạn
                </Button>
              </Link>
              <Link
                to={
                  resolvedCourseId
                    ? `/courses/${resolvedCourseId}/assignments/${assignment.id}/peer-review`
                    : `/assignments/${assignment.id}/peer-review`
                }
              >
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<CheckCircle2 className="h-4 w-4 text-[var(--status-success)]" />}
                >
                  Đánh giá chéo Fi
                </Button>
              </Link>
            </div>
          </div>
        )}

        {!isInstructor && assignment.is_group_assignment && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-[var(--color-sky-mist)] px-5 py-3.5">
            <span className="text-sm font-semibold text-[var(--ink-primary)]">
              Bài tập thực hiện theo nhóm — Quản lý nhóm &amp; đánh giá chéo thành viên
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to={
                  resolvedCourseId
                    ? `/courses/${resolvedCourseId}/assignments/${assignment.id}/groups`
                    : `/assignments/${assignment.id}/groups`
                }
              >
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Users className="h-4 w-4" />}
                >
                  Không gian Nhóm &amp; Đề tài
                </Button>
              </Link>
              <Link
                to={
                  resolvedCourseId
                    ? `/courses/${resolvedCourseId}/assignments/${assignment.id}/peer-review`
                    : `/assignments/${assignment.id}/peer-review`
                }
              >
                <Button
                  variant="navy"
                  size="sm"
                  leftIcon={<CheckCircle2 className="h-4 w-4 text-[var(--color-solar)]" />}
                >
                  Đánh giá chéo thành viên
                </Button>
              </Link>
            </div>
          </div>
        )}

        {isInstructor && assignmentId ? (
          <section className="rounded-[var(--radius-xl)] border border-[var(--border-sky)] bg-[var(--color-sky-whisper)] p-6 sm:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                  Chấm bài trong SpeedGrader
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Mở hồ sơ từng sinh viên để xem artifact đã lưu, bản tóm tắt, Viva và đề xuất AI trong đúng tab chấm điểm.
                </p>
              </div>
              {resolvedCourseId && (
                <Link to={`/courses/${resolvedCourseId}/assignments/${assignment.id}/speedgrader`}>
                  <Button
                    variant="primary"
                    leftIcon={<CheckCircle2 className="h-4 w-4" />}
                  >
                    Mở SpeedGrader
                  </Button>
                </Link>
              )}
            </div>
          </section>
        ) : (
          <>
            {/* Desktop 65/35 Split Sketchbook + Sticky Reference Rail (VISUAL-COMPOSITION.md §1.5) */}
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,65%)_minmax(0,35%)] items-start">
              {/* Left Column (65%): Sketchbook Prompt + Full Rubric Disclosure + Submission Form */}
              <div className="min-w-0 space-y-8">
                {/* Submitted Milestone Confirmation Stamp (Doodle Icon) */}
                {latestSubmission && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-5 py-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-sunshine)] text-[var(--ink-primary)] shadow-[var(--shadow-xs)]">
                        <DoodleIcon
                          name="star-medal"
                          size={24}
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold text-[var(--ink-primary)]">
                            Đã ghi nhận bài nộp
                          </span>
                          <Badge variant="sunshine">
                            <span className="font-mono tabular-nums">
                              Phiên bản v{latestSubmission.version}
                            </span>
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--ink-secondary)] truncate">
                          {latestSubmission.project_title || assignment.title} ·{" "}
                          <span className="font-mono tabular-nums">
                            {new Date(latestSubmission.submitted_at).toLocaleString("vi-VN")}
                          </span>
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setSelectedHistorySubmission(latestSubmission)}
                    >
                      Xem hồ sơ v{latestSubmission.version}
                    </Button>
                  </div>
                )}

                {/* Interactive Sketchbook Instructions Card (#FFFFFF / subtle .edu-dot-grid) */}
                <section
                  aria-label="Nội dung đề bài và hướng dẫn thực hiện"
                  className="edu-dot-grid rounded-[var(--radius-xl)] border border-[var(--border-sky)] p-5 sm:p-7 shadow-[var(--shadow-xs)]"
                >
                  <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-5 sm:p-6">
                    <div className="mb-4 border-b border-[var(--border-subtle)] pb-3.5">
                      <span className="hand-note text-base">Đề bài &amp; yêu cầu thực hiện</span>
                      <h2 className="mt-0.5 font-display text-xl font-bold text-[var(--ink-primary)]">
                        <RoughNotation
                          type="underline"
                          show
                          color="#F58B05"
                          strokeWidth={2}
                          padding={2}
                          iterations={1}
                        >
                          Nội dung đề bài &amp; Hướng dẫn thực hiện
                        </RoughNotation>
                      </h2>
                      <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
                        Quy cách thực hiện bài làm do giảng viên công bố
                      </p>
                    </div>

                    <div className="prose prose-sm max-w-[70ch] text-[var(--ink-primary)] leading-relaxed">
                      <MarkdownRenderer content={assignment.instructions} />
                    </div>

                    {assignment.attachment_url && (
                      <div className="mt-6 flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-sky)] bg-[var(--color-sky-whisper)] px-4 py-3">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-primary)]">
                          <FileText className="h-4 w-4 text-[var(--color-sky-link)]" />
                          <span>Tài liệu đính kèm đề bài</span>
                        </div>
                        <a
                          href={assignment.attachment_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-sky-link)] hover:underline"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Tải tệp</span>
                        </a>
                      </div>
                    )}
                  </div>
                </section>

                {/* Full 4-Level Rubric Matrix Disclosure */}
                <details
                  id="full-rubric-matrix"
                  className="scroll-mt-20 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] shadow-[var(--shadow-xs)]"
                >
                  <summary className="cursor-pointer select-none px-5 py-4 font-display text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--color-sky-whisper)] rounded-[var(--radius-lg)] transition-colors">
                    Xem chi tiết bảng Rubric 4 mức độ đánh giá ({rubric?.criteria?.length ?? 0} tiêu chí)
                  </summary>
                  <div className="border-t border-[var(--border-subtle)] p-4">
                    <RubricPreviewCard
                      rubric={rubric}
                      loading={rubricLoading}
                      learningObjectives={learningObjectives}
                      isInstructor={isInstructor}
                      editHref={rubricEditHref}
                    />
                  </div>
                </details>

                {/* Submission Form Card (Clean Assessment Workspace Surface) */}
                <section
                  aria-label="Khu vực nộp bài tập"
                  className="rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-6 sm:p-8 shadow-[var(--shadow-xs)]"
                >
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                    <div>
                      <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
                        Khu vực nộp bài tập
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                        Gửi sản phẩm thực hiện, khai báo tên đề tài và bảng giải trình sử dụng AI
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {pledgeStatus?.signed && (
                        <Badge
                          variant="success"
                          icon={<ShieldCheck className="h-3.5 w-3.5" />}
                        >
                          Đã ký cam kết liêm chính học thuật
                        </Badge>
                      )}
                      <Badge variant="neutral">
                        <span className="font-mono tabular-nums">
                          Lần nộp: v{(assignment.submissions?.length || 0) + 1}
                        </span>
                      </Badge>
                    </div>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-6">
                    {assignment.submission_schedule_mode === "MILESTONES" && (
                      <div className="rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-[var(--color-sky-whisper)] p-4">
                        <label
                          htmlFor="submission-milestone"
                          className="block text-xs font-semibold text-[var(--ink-primary)]"
                        >
                          Mốc nộp bài
                        </label>
                        <select
                          id="submission-milestone"
                          value={selectedMilestoneId}
                          onChange={(event) => setSelectedMilestoneId(event.target.value)}
                          className="mt-2 min-h-[42px] w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                        >
                          <option value="">Chọn mốc nộp</option>
                          {milestones.map((milestone) => (
                            <option key={milestone.id} value={milestone.id}>
                              {milestone.title} · {milestone.weight_percent}%
                            </option>
                          ))}
                        </select>
                        {selectedMilestoneId &&
                          milestones.find((item) => item.id === selectedMilestoneId)?.is_viva_required && (
                            <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                              Mốc này yêu cầu Viva:{" "}
                              {milestones.find((item) => item.id === selectedMilestoneId)?.viva_question_count || 3}{" "}
                              câu mỗi thành viên, độ khó{" "}
                              {milestones.find((item) => item.id === selectedMilestoneId)?.viva_difficulty || "MEDIUM"}.
                            </p>
                          )}
                        {formErrors.milestone && (
                          <p className="mt-1 text-xs text-[var(--status-danger)]">
                            {formErrors.milestone}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Field 1: Specific Student Project / Topic Title */}
                    <div>
                      <label
                        htmlFor="assignment-project-title"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]"
                      >
                        Tên đề tài / Đồ án cụ thể của bạn{" "}
                        <span className="text-[var(--status-danger)]">*</span>
                      </label>
                      <input
                        id="assignment-project-title"
                        type="text"
                        value={projectTitle}
                        onChange={(e) => {
                          setProjectTitle(e.target.value);
                          if (e.target.value.trim().length >= 5) {
                            setFormErrors((prev) => ({ ...prev, projectTitle: "" }));
                          }
                        }}
                        placeholder="Ví dụ: Nghiên cứu mô hình Active Learning cho bài toán trích xuất thực thể tiếng Việt..."
                        className={clsx(
                          "min-h-[44px] w-full rounded-[var(--radius-md)] border bg-[var(--color-canvas)] px-4 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/25",
                          formErrors.projectTitle
                            ? "border-[var(--status-danger)]"
                            : "border-[var(--border-default)]"
                        )}
                      />
                      {formErrors.projectTitle ? (
                        <p className="mt-1 text-xs text-[var(--status-danger)]">
                          {formErrors.projectTitle}
                        </p>
                      ) : (
                        <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                          AI sẽ dùng trực tiếp tên đề tài cụ thể này cùng mã nguồn/báo cáo của bạn để đặt câu hỏi vấn đáp Viva phù hợp.
                        </p>
                      )}
                    </div>

                    {/* File Upload Zone (Khóa bởi AcademicIntegrityModal nếu chưa ký) */}
                    <div>
                      {isUploadLocked ? (
                        <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border-2 border-dashed border-[var(--border-sky)] bg-[var(--color-sky-whisper)] p-8 text-center">
                          <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-3 text-[var(--ink-secondary)]">
                            <Lock className="h-6 w-6" />
                          </div>
                          <div className="max-w-md space-y-1">
                            <p className="text-sm font-semibold text-[var(--ink-primary)]">
                              Khu vực tải tệp đang tạm khóa theo quy chế Liêm chính Học thuật
                            </p>
                            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                              Bài tập áp dụng chính sách AI mức{" "}
                              {normalizedAiPolicy === "RED"
                                ? "Đỏ (Cấm sử dụng AI)"
                                : "Vàng (Giới hạn có kiểm soát)"}
                              . Bạn cần đọc 3 điều khoản và ký cam kết liêm chính để mở khóa vùng kéo-thả tệp.
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="primary"
                            size="md"
                            leftIcon={<ShieldCheck className="h-4 w-4" />}
                            onClick={() => setPledgeModalOpen(true)}
                          >
                            Bắt đầu nộp bài &amp; Ký cam kết liêm chính
                          </Button>
                        </div>
                      ) : (
                        <>
                          <div
                            className={clsx(
                              "relative flex flex-col items-center justify-center rounded-[var(--radius-lg)] border-2 border-dashed p-8 text-center transition-colors",
                              formErrors.file
                                ? "border-[var(--status-danger)] bg-[var(--status-danger-bg)]/40"
                                : "border-[var(--color-cerulean)] bg-[var(--color-sky-whisper)] hover:border-[var(--color-solar)] hover:bg-[var(--color-sky-mist)]"
                            )}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={(event) => {
                              event.preventDefault();
                              addSelectedFiles(Array.from(event.dataTransfer.files));
                            }}
                          >
                            <input
                              type="file"
                              id="assignment-file-input"
                              multiple
                              accept={assignment.allowed_extensions
                                .split(",")
                                .map((extension) => extension.trim())
                                .join(",")}
                              className="hidden"
                              onChange={(e) => {
                                addSelectedFiles(Array.from(e.target.files || []));
                                e.currentTarget.value = "";
                              }}
                            />
                            <div className="rounded-[var(--radius-md)] border border-[var(--border-sky)] bg-[var(--color-canvas)] p-3 text-[var(--color-sky-link)] shadow-[var(--shadow-xs)]">
                              <UploadCloud className="h-6 w-6" />
                            </div>
                            <div className="mt-3">
                              <label
                                htmlFor="assignment-file-input"
                                className="cursor-pointer text-sm font-semibold text-[var(--color-sky-link)] hover:underline"
                              >
                                Chọn hoặc kéo thả một hay nhiều tệp
                              </label>
                              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                                Định dạng: {assignment.allowed_extensions} · Tổng dung lượng tối đa{" "}
                                <span className="font-mono tabular-nums">
                                  {assignment.max_file_size_mb} MB
                                </span>
                              </p>
                            </div>
                          </div>
                          {selectedFiles.length > 0 && (
                            <ul className="mt-3 divide-y divide-[var(--border-subtle)] rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--color-canvas)] text-left">
                              {selectedFiles.map((file, index) => (
                                <li
                                  key={`${file.name}-${file.lastModified}-${index}`}
                                  className="flex items-center justify-between gap-4 px-4 py-3"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-medium text-[var(--ink-primary)]">
                                      {file.name}
                                    </p>
                                    <p className="font-mono text-xs text-[var(--ink-secondary)] tabular-nums">
                                      {(file.size / (1024 * 1024)).toFixed(2)} MB
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedFiles((items) =>
                                        items.filter((_, i) => i !== index)
                                      )
                                    }
                                    className="shrink-0 text-xs font-semibold text-[var(--status-danger)] hover:underline"
                                  >
                                    Xóa
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </>
                      )}
                      {formErrors.file && (
                        <p className="mt-1.5 text-xs text-[var(--status-danger)]">
                          {formErrors.file}
                        </p>
                      )}
                    </div>

                    <div className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-sky-whisper)] p-4">
                      <div className="flex items-center justify-between gap-3">
                        <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                          Liên kết bài nộp
                        </label>
                        <button
                          type="button"
                          onClick={() => setLinkUrls((items) => [...items, ""])}
                          className="text-xs font-semibold text-[var(--color-sky-link)] hover:underline"
                        >
                          + Thêm liên kết
                        </button>
                      </div>
                      {linkUrls.map((link, index) => (
                        <div key={`submission-link-${index}`} className="flex items-center gap-2">
                          <div className="relative min-w-0 flex-1">
                            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[var(--ink-muted)]">
                              <GitBranch className="h-4 w-4" />
                            </div>
                            <input
                              type="url"
                              value={link}
                              onChange={(e) =>
                                setLinkUrls((items) =>
                                  items.map((value, i) =>
                                    i === index ? e.target.value : value
                                  )
                                )
                              }
                              placeholder="https://github.com/organization/repository hoặc https://..."
                              className={clsx(
                                "min-h-[42px] w-full rounded-[var(--radius-md)] border bg-[var(--color-canvas)] py-2.5 pl-10 pr-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/25",
                                formErrors.git
                                  ? "border-[var(--status-danger)]"
                                  : "border-[var(--border-default)]"
                              )}
                            />
                          </div>
                          {linkUrls.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setLinkUrls((items) => items.filter((_, i) => i !== index))
                              }
                              className="shrink-0 px-2 text-xs font-semibold text-[var(--status-danger)] hover:underline"
                            >
                              Xóa
                            </button>
                          )}
                        </div>
                      ))}
                      <p className="text-xs text-[var(--ink-secondary)]">
                        Liên kết GitHub công khai sẽ được chụp snapshot theo commit khi nộp bài.
                      </p>
                      {formErrors.git && (
                        <p className="text-xs text-[var(--status-danger)]">{formErrors.git}</p>
                      )}
                    </div>

                    {/* Student Comments */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="assignment-student-comments"
                        className="block text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]"
                      >
                        Ghi chú đính kèm (Tùy chọn)
                      </label>
                      <textarea
                        id="assignment-student-comments"
                        rows={2}
                        value={studentComments}
                        onChange={(e) => setStudentComments(e.target.value)}
                        placeholder="Ghi chú thêm về phiên bản hoặc các điểm lưu ý cho giảng viên..."
                        className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/25"
                      />
                    </div>

                    {/* AI Disclosure Section */}
                    <div className="space-y-5 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-sky-whisper)] p-5 sm:p-6">
                      <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] pb-3">
                        <div className="rounded-[var(--radius-sm)] bg-[var(--color-sky-mist)] p-2 text-[var(--ink-primary)]">
                          <Bot className="h-4 w-4" />
                        </div>
                        <div>
                          <h3 className="font-display text-sm font-bold text-[var(--ink-primary)]">
                            Bảng Tự Khai Báo Sử Dụng AI (AI Disclosure)
                          </h3>
                          <p className="text-xs text-[var(--ink-secondary)]">
                            Minh bạch công cụ AI hỗ trợ theo quy chuẩn khảo thí OLP 2026
                          </p>
                        </div>
                      </div>

                      {/* Contribution Slider */}
                      <div>
                        <div className="mb-2 flex items-center justify-between text-xs">
                          <span className="font-medium text-[var(--ink-primary)]">
                            Mức độ tự thực hiện của bạn:
                          </span>
                          <Badge variant="info">
                            <span className="font-mono tabular-nums">
                              {selfContributionPct}% Tự làm ({100 - selfContributionPct}% AI hỗ trợ)
                            </span>
                          </Badge>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="5"
                          value={selfContributionPct}
                          onChange={(e) => setSelfContributionPct(Number(e.target.value))}
                          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[var(--color-sky-mist)] accent-[var(--color-solar)]"
                        />
                        <div className="mt-1 flex justify-between font-mono text-xs text-[var(--ink-muted)] tabular-nums">
                          <span>0% (Hoàn toàn AI)</span>
                          <span>50% (Đồng sáng tạo)</span>
                          <span>100% (Tự viết hoàn toàn)</span>
                        </div>
                      </div>

                      {/* AI Tools Checkboxes */}
                      <div>
                        <label className="mb-2 block text-xs font-medium text-[var(--ink-primary)]">
                          Các công cụ AI bạn đã sử dụng:
                        </label>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {AI_TOOL_OPTIONS.map((tool) => {
                            const checked = selectedAiTools.includes(tool.id);
                            return (
                              <button
                                type="button"
                                key={tool.id}
                                onClick={() => handleToolToggle(tool.id)}
                                className={clsx(
                                  "btn-tactile flex items-center gap-2 rounded-[var(--radius-md)] border p-2.5 text-left text-xs transition-colors",
                                  checked
                                    ? "border-[var(--color-cerulean)] bg-[var(--color-sky-mist)] font-semibold text-[var(--ink-primary)]"
                                    : "border-[var(--border-default)] bg-[var(--color-canvas)] text-[var(--ink-secondary)] hover:bg-[var(--color-sky-whisper)]"
                                )}
                              >
                                <div
                                  className={clsx(
                                    "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                                    checked
                                      ? "border-[var(--color-navy)] bg-[var(--color-navy)] text-[var(--ink-on-navy)]"
                                      : "border-[var(--border-default)] bg-[var(--color-canvas)]"
                                  )}
                                >
                                  {checked && <CheckCircle2 className="h-3 w-3 stroke-[3]" />}
                                </div>
                                <span>{tool.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* AI Usage Description */}
                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-xs">
                          <label
                            htmlFor="assignment-ai-usage-desc"
                            className="font-medium text-[var(--ink-primary)]"
                          >
                            Giải trình phương thức dùng AI &amp; Prompt chính (Tối thiểu 20 ký tự):
                          </label>
                          <span
                            className={clsx(
                              "font-mono text-xs tabular-nums",
                              aiUsageDescription.trim().length >= 20
                                ? "text-[var(--status-success)] font-medium"
                                : "text-[var(--status-danger)] font-semibold"
                            )}
                          >
                            {aiUsageDescription.trim().length} / 20 ký tự
                          </span>
                        </div>
                        <textarea
                          id="assignment-ai-usage-desc"
                          rows={3}
                          value={aiUsageDescription}
                          onChange={(e) => {
                            setAiUsageDescription(e.target.value);
                            if (e.target.value.trim().length >= 20) {
                              setFormErrors((prev) => ({ ...prev, aiDescription: "" }));
                            }
                          }}
                          placeholder="Mô tả cụ thể bạn dùng AI ở phần nào, prompt chính bạn đã nhập, và cách bạn kiểm chứng kết quả..."
                          className={clsx(
                            "w-full rounded-[var(--radius-md)] border bg-[var(--color-canvas)] p-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/25",
                            formErrors.aiDescription
                              ? "border-[var(--status-danger)]"
                              : "border-[var(--border-default)]"
                          )}
                        />
                        {formErrors.aiDescription && (
                          <p className="mt-1 text-xs text-[var(--status-danger)]">
                            {formErrors.aiDescription}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Integrity Pledge Checkbox */}
                    <div className="rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-[var(--color-sky-whisper)] p-4">
                      <label className="flex cursor-pointer items-start gap-3">
                        <input
                          type="checkbox"
                          checked={isPledgeSigned}
                          onChange={(e) => {
                            setIsPledgeSigned(e.target.checked);
                            if (e.target.checked)
                              setFormErrors((prev) => ({ ...prev, pledge: "" }));
                          }}
                          className="mt-0.5 h-4 w-4 rounded border-[var(--border-default)] accent-[var(--color-solar)] focus:ring-[var(--color-focus)]"
                        />
                        <div className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                          <span className="font-semibold text-[var(--ink-primary)]">
                            Cam kết liêm chính học thuật:
                          </span>{" "}
                          Tôi xin cam đoan đây là công trình học tập do chính tôi thực hiện theo đúng các khai báo ở trên. Tôi hoàn toàn chịu trách nhiệm trước hội đồng khảo thí.
                        </div>
                      </label>
                      {formErrors.pledge && (
                        <p className="mt-1.5 text-xs text-[var(--status-danger)]">
                          {formErrors.pledge}
                        </p>
                      )}
                    </div>

                    {/* Submit CTA (Solar Orange #F58B05 + Deep Navy #0F2236 ink) */}
                    <div className="flex items-center justify-end gap-3 pt-2">
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        loading={submitting}
                        disabled={submitting || deadlineStatus?.isPastCutoff || isUploadLocked}
                        leftIcon={<FileCheck2 className="h-4 w-4" />}
                      >
                        Nộp bài tập (Phiên bản v{(assignment.submissions?.length || 0) + 1})
                      </Button>
                    </div>
                  </form>
                </section>
              </div>

              {/* Right Column (35%): Sticky #F5FBFD Reference Rail (AI Policy, Rubric, LOs, Viva, Schedule, History) */}
              <aside
                aria-label="Thanh tham chiếu Rubric, chuẩn đầu ra và lịch sử nộp bài"
                className="min-w-0 space-y-5 rounded-[var(--radius-xl)] border border-[var(--border-sky)] bg-[var(--color-sky-whisper)] p-5 lg:sticky lg:top-20"
              >
                {/* 1. AI Policy & Integrity Quick Reference */}
                <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-4 space-y-2.5 shadow-[var(--shadow-xs)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                      Chính sách AI
                    </span>
                    <AIPolicyBadge level={normalizedAiPolicy} />
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {normalizedAiPolicy === "RED"
                      ? "Cấm sử dụng công cụ AI. Bài làm cần 100% do sinh viên tự thực hiện."
                      : normalizedAiPolicy === "GREEN"
                        ? "Cho phép dùng AI hỗ trợ tra cứu và học tập kèm khai báo minh bạch."
                        : "Giới hạn AI có kiểm soát. Bắt buộc giải trình công cụ và prompt chính khi nộp."}
                  </p>
                </div>

                {/* 2. Rubric Criteria Quick Reference */}
                <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-4 space-y-3 shadow-[var(--shadow-xs)]">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="h-4 w-4 text-[var(--color-sky-link)]" />
                      <h3 className="font-display text-sm font-bold text-[var(--ink-primary)]">
                        <RoughNotation
                          type="highlight"
                          show
                          color="rgba(255, 194, 47, 0.38)"
                          padding={2}
                          iterations={1}
                        >
                          Tiêu chí Rubric
                        </RoughNotation>
                      </h3>
                    </div>
                    {rubric?.exists && (
                      <span className="font-mono text-xs font-bold tabular-nums text-[var(--ink-primary)]">
                        {Number(rubric.total_points).toFixed(1)} đ
                      </span>
                    )}
                  </div>

                  {rubricLoading ? (
                    <p className="text-xs text-[var(--ink-secondary)]">Đang tải tiêu chí…</p>
                  ) : rubric?.exists && rubric.criteria.length > 0 ? (
                    <div className="space-y-2">
                      <ul className="space-y-2">
                        {rubric.criteria.map((criterion, idx) => (
                          <li
                            key={criterion.id}
                            className="flex items-start justify-between gap-2 rounded-[var(--radius-sm)] bg-[var(--color-sky-whisper)] px-3 py-2 text-xs"
                          >
                            <span className="font-medium text-[var(--ink-primary)] leading-snug">
                              {idx + 1}. {criterion.title}
                            </span>
                            <span className="shrink-0 font-mono font-semibold tabular-nums text-[var(--ink-solar-text)]">
                              {Number(criterion.max_points).toFixed(1)}đ
                            </span>
                          </li>
                        ))}
                      </ul>
                      <a
                        href="#full-rubric-matrix"
                        className="inline-block text-xs font-semibold text-[var(--color-sky-link)] hover:underline"
                      >
                        Mở bảng Rubric 4 mức độ →
                      </a>
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--ink-secondary)]">
                      Giảng viên chưa công bố tiêu chí Rubric chi tiết.
                    </p>
                  )}
                </div>

                {/* 3. Learning Outcomes (LO) Reference */}
                {learningObjectives.length > 0 && (
                  <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-4 space-y-2.5 shadow-[var(--shadow-xs)]">
                    <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                      <Target className="h-4 w-4 text-[var(--ink-solar-text)]" />
                      <h3 className="font-display text-sm font-bold text-[var(--ink-primary)]">
                        Chuẩn đầu ra (LO)
                      </h3>
                    </div>
                    <ul className="space-y-2">
                      {learningObjectives.slice(0, 5).map((lo) => (
                        <li
                          key={lo.id}
                          className="flex items-start gap-2 text-xs leading-relaxed"
                        >
                          <span
                            translate="no"
                            className="shrink-0 rounded-[var(--radius-sm)] bg-[var(--color-sky-mist)] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[var(--ink-primary)]"
                          >
                            {lo.code}
                          </span>
                          <span className="text-[var(--ink-secondary)] line-clamp-2">
                            {lo.description}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* 4. Viva Defense Room Card */}
                {vivaCardVisible && (
                  <div className="rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-[var(--color-canvas)] p-5 shadow-[var(--shadow-xs)]">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-sky-link)]">
                      <ShieldCheck className="h-4 w-4" />
                      <span>Phòng Vấn Đáp Cô Lập</span>
                    </div>
                    <h3 className="mt-2 font-display text-base font-bold text-[var(--ink-primary)]">
                      Bảo Vệ Đồ Án Viva Sandbox
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      Hệ thống AI sẽ đặt{" "}
                      <span className="font-mono font-semibold tabular-nums">
                        {latestSubmissionMilestone?.viva_question_count ||
                          assignment.viva_question_count ||
                          3}
                      </span>{" "}
                      câu hỏi phản biện riêng cho mỗi thành viên, độ khó{" "}
                      {latestSubmissionMilestone?.viva_difficulty ||
                        assignment.viva_difficulty ||
                        "MEDIUM"}
                      .
                    </p>

                    {latestSubmission ? (
                      <div className="mt-4 space-y-3 border-t border-[var(--border-subtle)] pt-4">
                        <div className="text-xs">
                          <span className="text-[var(--ink-secondary)]">Đề tài đã nộp:</span>
                          <p className="mt-0.5 line-clamp-2 font-semibold text-[var(--ink-primary)]">
                            {latestSubmission.project_title || assignment.title}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-[var(--ink-muted)] tabular-nums">
                            Phiên bản v{latestSubmission.version} •{" "}
                            {new Date(latestSubmission.submitted_at).toLocaleTimeString("vi-VN")}
                          </p>
                        </div>

                        {latestSubmission.my_viva_status === "COMPLETED" ||
                        latestSubmission.my_viva_status === "EXPIRED" ||
                        latestSubmission.status === "VIVA_COMPLETED" ||
                        latestSubmission.status === "GRADED" ? (
                          <div className="flex items-center justify-center gap-2 rounded-[var(--radius-pill)] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--status-success)]">
                            <CheckCircle2 className="h-4 w-4" />
                            <span>Đã hoàn tất vấn đáp Viva (v{latestSubmission.version})</span>
                          </div>
                        ) : (
                          <Button
                            variant="primary"
                            size="md"
                            className="w-full"
                            rightIcon={<ArrowRight className="h-4 w-4" />}
                            onClick={() => navigate(`/viva/${latestSubmission.id}`)}
                          >
                            Vào Phòng Vấn Đáp Viva
                          </Button>
                        )}
                      </div>
                    ) : (
                      <div className="mt-4 rounded-[var(--radius-md)] bg-[var(--color-sky-whisper)] p-3 text-center text-xs text-[var(--ink-secondary)]">
                        Vui lòng nộp bài tập trước khi kích hoạt phòng thi Viva Sandbox.
                      </div>
                    )}
                  </div>
                )}

                {/* 5. Schedule & Late Penalty Summary */}
                <div className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-5 shadow-[var(--shadow-xs)]">
                  <h3 className="border-b border-[var(--border-subtle)] pb-2.5 font-display text-sm font-bold text-[var(--ink-primary)]">
                    Quy chế nộp bài &amp; Hạn chót
                  </h3>

                  <div className="space-y-3 text-xs">
                    <div>
                      <span className="text-[var(--ink-secondary)]">Hạn chót nộp (Due Date):</span>
                      <p className="mt-0.5 font-mono font-semibold text-[var(--ink-primary)] tabular-nums">
                        {new Date(assignment.due_date).toLocaleString("vi-VN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                      <p
                        className={clsx(
                          "mt-0.5 font-semibold",
                          deadlineStatus?.isPastDue
                            ? "text-[var(--status-warning)]"
                            : "text-[var(--status-success)]"
                        )}
                      >
                        {deadlineStatus?.text}
                      </p>
                    </div>

                    {assignment.until_date && (
                      <div className="border-t border-[var(--border-subtle)] pt-3">
                        <span className="text-[var(--ink-secondary)]">
                          Hạn cắt nộp trễ (Until Date):
                        </span>
                        <p className="mt-0.5 font-mono font-semibold text-[var(--ink-primary)] tabular-nums">
                          {new Date(assignment.until_date).toLocaleString("vi-VN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </p>
                      </div>
                    )}

                    <div className="border-t border-[var(--border-subtle)] pt-3">
                      <span className="text-[var(--ink-secondary)]">Quy định nộp trễ (BR-11):</span>
                      <p className="mt-0.5 font-medium text-[var(--ink-primary)]">
                        Trừ{" "}
                        <span className="font-mono font-semibold tabular-nums">
                          {assignment.late_penalty_percent}%
                        </span>{" "}
                        điểm tối đa / mỗi ngày nộp muộn
                      </p>
                    </div>
                  </div>
                </div>

                {/* 6. Submission History Card */}
                <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-5 shadow-[var(--shadow-xs)]">
                  <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
                    <div className="flex items-center gap-2">
                      <History className="h-4 w-4 text-[var(--color-sky-link)]" />
                      <h3 className="font-display text-sm font-bold text-[var(--ink-primary)]">
                        Lịch sử nộp bài ({assignment.submissions?.length || 0})
                      </h3>
                    </div>
                  </div>

                  {assignment.submissions && assignment.submissions.length > 0 ? (
                    <div className="space-y-3">
                      {assignment.submissions.map((sub) => (
                        <div
                          key={sub.id}
                          className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--color-sky-whisper)]/50 p-3.5 transition-colors hover:border-[var(--color-cerulean)]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-xs font-bold text-[var(--ink-primary)]">
                              Phiên bản v{sub.version}
                            </span>
                            <Badge variant={sub.is_late ? "danger" : "success"}>
                              <span className="font-mono text-[11px] tabular-nums">
                                {sub.is_late
                                  ? `Trễ (-${sub.late_penalty_applied} điểm)`
                                  : "Đúng hạn"}
                              </span>
                            </Badge>
                          </div>

                          {sub.project_title && (
                            <p className="mt-1.5 line-clamp-1 text-xs font-medium text-[var(--ink-primary)]">
                              {sub.project_title}
                            </p>
                          )}

                          <div className="mt-1 font-mono text-xs text-[var(--ink-muted)] tabular-nums">
                            {new Date(sub.submitted_at).toLocaleString("vi-VN")}
                          </div>

                          <div className="mt-2 truncate text-xs">
                            {sub.git_repo_url ? (
                              <div className="flex items-center gap-1.5 text-xs text-[var(--color-sky-link)]">
                                <GitBranch className="h-3 w-3 shrink-0" />
                                <span className="truncate">{sub.git_repo_url}</span>
                              </div>
                            ) : sub.file_url ? (
                              <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
                                <FileText className="h-3 w-3 shrink-0" />
                                <span className="truncate">Tệp bài nộp đính kèm</span>
                              </div>
                            ) : null}
                          </div>

                          <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-xs text-[var(--ink-secondary)]">
                            <span className="font-mono tabular-nums">
                              Tự làm: {sub.self_contribution_pct}%
                            </span>
                            <span className="font-semibold text-[var(--ink-primary)]">
                              {sub.status}
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="mt-3 w-full"
                            onClick={() => setSelectedHistorySubmission(sub)}
                          >
                            Xem hồ sơ phiên bản v{sub.version}
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-5 text-center text-xs text-[var(--ink-muted)]">
                      Chưa có lượt nộp bài nào.
                    </div>
                  )}
                </div>
              </aside>
            </div>

            <Dialog
              isOpen={Boolean(selectedHistorySubmission)}
              onClose={() => setSelectedHistorySubmission(null)}
              title={
                selectedHistorySubmission
                  ? `Hồ sơ bài nộp phiên bản v${selectedHistorySubmission.version}`
                  : "Hồ sơ bài nộp"
              }
              maxWidth="2xl"
            >
              {selectedHistorySubmission && (
                <div className="space-y-5 text-sm">
                  <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-sky-whisper)] p-4">
                    <h3 className="font-display font-semibold text-[var(--ink-primary)]">
                      Thông tin phiên bản
                    </h3>
                    <dl className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-[var(--ink-secondary)]">Đã nộp lúc</dt>
                        <dd className="font-mono font-medium text-[var(--ink-primary)] tabular-nums">
                          {new Date(selectedHistorySubmission.submitted_at).toLocaleString("vi-VN")}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[var(--ink-secondary)]">Trạng thái</dt>
                        <dd className="font-medium text-[var(--ink-primary)]">
                          {selectedHistorySubmission.status}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[var(--ink-secondary)]">Hạn nộp</dt>
                        <dd className="font-medium text-[var(--ink-primary)]">
                          {selectedHistorySubmission.is_late
                            ? `Nộp trễ · trừ ${selectedHistorySubmission.late_penalty_applied} điểm`
                            : "Đúng hạn"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[var(--ink-secondary)]">Đóng góp tự thực hiện</dt>
                        <dd className="font-mono font-medium text-[var(--ink-primary)] tabular-nums">
                          {selectedHistorySubmission.self_contribution_pct}%
                        </dd>
                      </div>
                    </dl>
                    {selectedHistorySubmission.comments && (
                      <p className="mt-3 whitespace-pre-wrap border-t border-[var(--border-subtle)] pt-3 text-xs leading-5 text-[var(--ink-primary)]">
                        Ghi chú: {selectedHistorySubmission.comments}
                      </p>
                    )}
                  </section>

                  <section>
                    <h3 className="font-display font-semibold text-[var(--ink-primary)]">
                      Tệp và liên kết đã nộp
                    </h3>
                    {selectedHistorySubmission.git_repo_url && (
                      <a
                        className="mt-2 block break-all text-sm font-medium text-[var(--color-sky-link)] underline"
                        href={selectedHistorySubmission.git_repo_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Mở kho mã nguồn GitHub
                      </a>
                    )}
                    {(selectedHistorySubmission.artifacts ?? []).length > 0 ? (
                      <ul className="mt-2 space-y-2">
                        {selectedHistorySubmission.artifacts?.map((artifact) => (
                          <li
                            key={artifact.id}
                            className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] p-3 text-xs"
                          >
                            <span className="font-medium text-[var(--ink-primary)]">
                              {artifact.original_name || artifact.artifact_type}
                            </span>
                            <span className="ml-2 font-mono text-[var(--ink-secondary)] tabular-nums">
                              {artifact.media_type || artifact.artifact_type}
                              {artifact.byte_size
                                ? ` · ${(artifact.byte_size / 1024).toFixed(0)} KB`
                                : ""}
                            </span>
                            {artifact.artifact_type === "LINK" && artifact.source_url && (
                              <a
                                className="mt-1 block break-all text-[var(--color-sky-link)] underline"
                                href={artifact.source_url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {artifact.source_url}
                              </a>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      !selectedHistorySubmission.git_repo_url && (
                        <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                          Phiên bản này chưa lưu thông tin tệp đính kèm.
                        </p>
                      )
                    )}
                  </section>

                  <section>
                    <h3 className="font-display font-semibold text-[var(--ink-primary)]">
                      Bản tóm tắt đã lưu
                    </h3>
                    {selectedHistorySubmission.history_evidence?.summary_text ? (
                      <div className="mt-2 rounded-[var(--radius-md)] bg-[var(--color-sky-whisper)] p-3">
                        <MarkdownRenderer
                          content={selectedHistorySubmission.history_evidence.summary_text}
                        />
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                        Phiên bản này không có bản tóm tắt AI đã lưu.
                      </p>
                    )}
                  </section>

                  <section>
                    <h3 className="font-display font-semibold text-[var(--ink-primary)]">
                      Câu hỏi và câu trả lời Viva của bạn
                    </h3>
                    {(selectedHistorySubmission.history_evidence?.questions ?? []).length > 0 ? (
                      <div className="mt-2 space-y-3">
                        {selectedHistorySubmission.history_evidence?.questions.map(
                          (question, index) => (
                            <article
                              key={question.id || index}
                              className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] p-3"
                            >
                              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                                Câu {question.question_index || index + 1}
                                {question.category ? ` · ${question.category}` : ""}:{" "}
                                {question.question_text}
                              </p>
                              <p className="mt-2 whitespace-pre-wrap rounded-[var(--radius-sm)] bg-[var(--color-sky-whisper)] p-3 text-xs leading-5 text-[var(--ink-primary)]">
                                {selectedHistorySubmission.history_evidence?.answers[
                                  question.id || ""
                                ]?.answer_text || "Chưa có câu trả lời được lưu."}
                              </p>
                            </article>
                          )
                        )}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                        Phiên bản này chưa có câu hỏi Viva.
                      </p>
                    )}
                  </section>
                </div>
              )}
            </Dialog>

            {/* Confirmation Modal for Resubmission (Subflow A-1) */}
            <Dialog
              isOpen={showResubmitConfirm}
              onClose={() => setShowResubmitConfirm(false)}
              title="Xác nhận nộp phiên bản bài làm mới"
              maxWidth="md"
              footer={
                <>
                  <Button variant="ghost" onClick={() => setShowResubmitConfirm(false)}>
                    Hủy bỏ
                  </Button>
                  <Button
                    variant="primary"
                    loading={submitting}
                    onClick={() => void executeSubmit()}
                  >
                    Xác nhận nộp lại
                  </Button>
                </>
              }
            >
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Bạn đang nộp phiên bản mới (
                <span className="font-mono font-semibold text-[var(--ink-primary)]">
                  v{(assignment.submissions?.length || 0) + 1}
                </span>
                ). Phiên bản trước đó vẫn được lưu trữ nguyên vẹn trong lịch sử để Giảng viên đối soát và sẽ tạo phiên vấn đáp Viva mới cho bản nộp này. Bạn có chắc chắn muốn tiếp tục?
              </p>
            </Dialog>

            {/* Focus-Trap Academic Integrity Pledge Modal (T2-P-M3-03) */}
            <AcademicIntegrityModal
              open={pledgeModalOpen}
              assignmentId={assignment.id}
              assignmentTitle={assignment.title}
              aiPolicyLevel={assignment.ai_policy_level}
              pledgeStatus={pledgeStatus}
              initialSelfContributionPct={selfContributionPct}
              initialToolsUsed={selectedAiTools}
              initialUsageDescription={aiUsageDescription}
              onCancel={() => setPledgeModalOpen(false)}
              onSigned={handlePledgeSigned}
            />
          </>
        )}
      </div>
    </AppShell>
  );
};
