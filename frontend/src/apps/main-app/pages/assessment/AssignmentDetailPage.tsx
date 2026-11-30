/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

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
  UploadCloud,
  Users,
} from "lucide-react";
import { clsx } from "clsx";

import { assessmentService } from "../../../../services/assessmentService";
import { courseService } from "../../../../services/courseService";
import { useCourseContextStore } from "../../../../stores/courseContextStore";
import { AppShell } from "../../../../components/layouts";
import type {
  AssignmentDetail,
  PledgeStatusResponse,
  RubricResponse,
  Submission,
  MilestoneResponse,
} from "../../../../types/assessment";
import type { LOResponse } from "../../../../types/course";
import { MmButton } from "../../components/MmButton";
import { MmModal } from "../../components/MmModal";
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
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-mm-blue-primary border-t-transparent" />
          <span className="font-mm-ui text-sm text-[#6b7280]">Đang tải thông tin bài tập...</span>
        </div>
      </div>
    );
  }

  if (!assignment) {
    return (
      <div className="mx-auto max-w-4xl p-8 text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-[#991b1b]" />
        <h2 className="mt-4 font-mm-display text-xl font-semibold text-mm-heading">Không tìm thấy bài tập</h2>
        <p className="mt-2 font-mm-ui text-sm text-[#6b7280]">Bài tập này có thể chưa được kích hoạt hoặc bạn không có quyền truy cập.</p>
        <MmButton className="mt-6" variant="secondary" onClick={() => navigate(-1)}>
          Quay lại
        </MmButton>
      </div>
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
      {/* Top Breadcrumb & Title */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[rgba(15,34,54,0.1)] pb-5">
        <div className="flex items-center gap-3">
          <Link
            to={courseId ? `/courses/${courseId}/assignments` : "/courses"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[rgba(15,34,54,0.15)] bg-white text-[#4A5F75] transition-colors hover:bg-[#F5FBFD] hover:text-[#0F2236] shadow-xs"
            title="Quay lại danh sách bài tập môn học"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#4A5F75]">
              <span>Môn học</span>
              <span>/</span>
              <span className="text-[#0284C7] font-semibold">Đánh giá năng lực</span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#0F2236] tracking-tight sm:text-3xl">
              {assignment.title}
            </h1>
          </div>
        </div>

        {/* Minimalist Academic Badges */}
        <div className="flex flex-wrap items-center gap-2">
          {assignmentVivaRequired && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F58B05]/40 bg-[#FFFBEB] px-3 py-1 text-xs font-semibold text-[#B45309]">
              <Sparkles className="h-3.5 w-3.5 text-[#F58B05]" />
              <span>Vấn đáp Viva ({assignment.viva_question_count || 3} câu)</span>
            </span>
          )}
          <span
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
              assignment.ai_policy_level === "GREEN"
                ? "border-[rgba(21,128,61,0.28)] bg-[#ECFDF5] text-[#15803D]"
                : assignment.ai_policy_level === "RED"
                ? "border-[rgba(185,28,28,0.28)] bg-[#FEF2F2] text-[#B91C1C]"
                : "border-[rgba(245,139,5,0.45)] bg-[#FFFBEB] text-[#B45309]"
            )}
          >
            <Bot className="h-3.5 w-3.5" />
            <span>
              {assignment.ai_policy_level === "GREEN"
                ? "Chính sách AI: Xanh (Tự do kèm khai báo)"
                : assignment.ai_policy_level === "RED"
                ? "Chính sách AI: Đỏ (Cấm sử dụng AI)"
                : "Chính sách AI: Vàng (Có điều kiện & khai báo)"}
            </span>
          </span>
        </div>
      </div>

      {isInstructor && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[rgba(15,34,54,0.12)] bg-[#EAF6FA]/60 px-5 py-3.5">
          <p className="text-xs font-medium text-[#0F2236]">
            Chế độ Giảng viên: Bạn có thể kiểm tra toàn bộ bản tóm tắt AI, câu hỏi Viva và câu trả lời của sinh viên.
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            {rubricEditHref && (
              <Link to={rubricEditHref}>
                <button type="button" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] font-semibold text-xs border border-[rgba(15,34,54,0.2)] bg-white text-[#0F2236] hover:bg-[#F5FBFD] hover:border-[#7FBBDD] transition-colors shadow-xs">
                  <ClipboardList className="h-4 w-4 text-[#4A5F75]" />
                  <span>Thiết kế Rubric</span>
                </button>
              </Link>
            )}
            <Link
              to={
                resolvedCourseId
                  ? `/courses/${resolvedCourseId}/assignments/${assignment.id}/groups`
                  : `/assignments/${assignment.id}/groups`
              }
            >
              <button type="button" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] font-semibold text-xs border border-[#F58B05]/40 bg-[#FFFBEB] text-[#B45309] hover:bg-[#FDE68A]/40 transition-colors shadow-xs">
                <Users className="h-4 w-4" />
                <span>Nhóm đồ án & Giai đoạn</span>
              </button>
            </Link>
            <Link
              to={
                resolvedCourseId
                  ? `/courses/${resolvedCourseId}/assignments/${assignment.id}/peer-review`
                  : `/assignments/${assignment.id}/peer-review`
              }
            >
              <button type="button" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] font-semibold text-xs border border-[rgba(15,34,54,0.2)] bg-white text-[#0F2236] hover:bg-[#F5FBFD] hover:border-[#7FBBDD] transition-colors shadow-xs">
                <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                <span>Đánh giá chéo Fi</span>
              </button>
            </Link>
          </div>
        </div>
      )}

      {!isInstructor && assignment.is_group_assignment && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#7FBBDD]/60 bg-[#EAF6FA] px-5 py-3.5">
          <span className="text-sm font-semibold text-[#0F2236]">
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
              <button type="button" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] font-semibold text-xs border border-[#F58B05]/40 bg-[#FFFBEB] text-[#B45309] hover:bg-[#FDE68A]/40 transition-colors shadow-xs">
                <Users className="h-4 w-4" />
                <span>Không gian Nhóm &amp; Đề tài</span>
              </button>
            </Link>
            <Link
              to={
                resolvedCourseId
                  ? `/courses/${resolvedCourseId}/assignments/${assignment.id}/peer-review`
                  : `/assignments/${assignment.id}/peer-review`
              }
            >
              <button type="button" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] font-semibold text-xs bg-[#0F2236] text-white hover:bg-[#173452] transition-colors shadow-xs">
                <CheckCircle2 className="h-4 w-4 text-[#F58B05]" />
                <span>Đánh giá chéo thành viên</span>
              </button>
            </Link>
          </div>
        </div>
      )}

      {isInstructor && assignmentId ? (
        <section className="rounded-2xl border border-[#F58B05]/30 bg-[#FFFBEB]/70 p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F2236]">Chấm bài trong SpeedGrader</h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#4A5F75]">
                Mở hồ sơ từng sinh viên để xem artifact đã lưu, bản tóm tắt, Viva và đề xuất AI trong đúng tab chấm điểm.
              </p>
            </div>
            {resolvedCourseId && <Link to={`/courses/${resolvedCourseId}/assignments/${assignment.id}/speedgrader`}>
              <button type="button" className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] font-semibold text-sm bg-[#0F2236] text-white hover:bg-[#173452] transition-colors shadow-sm">
                <CheckCircle2 className="h-4 w-4 text-[#F58B05]"/>
                <span>Mở SpeedGrader</span>
              </button>
            </Link>}
          </div>
        </section>
      ) : (
        <>
      {/* Main Grid: Left 8 cols (Instructions & Submission Form), Right 4 cols (Schedule & Viva & History) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column */}
        <div className="lg:col-span-8 space-y-8">
          {/* Instructions Card with Rendered Markdown */}
          <div className="rounded-2xl border border-[rgba(15,34,54,0.12)] bg-white p-6 sm:p-7 shadow-xs">
            <div className="mb-4 border-b border-[rgba(15,34,54,0.08)] pb-3">
              <h2 className="font-display text-lg font-bold text-[#0F2236]">
                Nội dung đề bài & Hướng dẫn thực hiện
              </h2>
              <p className="text-xs text-[#4A5F75]">
                Quy cách thực hiện bài làm do giảng viên công bố
              </p>
            </div>

            <div className="prose prose-sm max-w-none text-[#2B4257] leading-relaxed">
              <MarkdownRenderer content={assignment.instructions} />
            </div>

            {assignment.attachment_url && (
              <div className="mt-6 flex items-center justify-between rounded-xl border border-[rgba(15,34,54,0.12)] bg-[#F5FBFD] px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-medium text-[#0F2236]">
                  <FileText className="h-4 w-4 text-[#0284C7]" />
                  <span>Tài liệu đính kèm đề bài</span>
                </div>
                <a
                  href={assignment.attachment_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Tải tệp</span>
                </a>
              </div>
            )}
          </div>

          {/* Bảng tiêu chí chấm điểm Rubric (T2-P-M3-02) */}
          <RubricPreviewCard
            rubric={rubric}
            loading={rubricLoading}
            learningObjectives={learningObjectives}
            isInstructor={isInstructor}
            editHref={rubricEditHref}
          />

          {/* Submission Form Card */}
          <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 sm:p-8 shadow-xs">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#f3f4f6] pb-4">
              <div>
                <h2 className="font-mm-display text-xl font-bold text-mm-dark">
                  Khu vực nộp bài tập
                </h2>
                <p className="mt-0.5 text-xs text-[#6b7280]">
                  Gửi sản phẩm thực hiện, khai báo tên đề tài và bảng giải trình sử dụng AI
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {pledgeStatus?.signed && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#a7f3d0] bg-[#ecfdf5] px-3 py-1 font-mm-ui text-xs font-medium text-[#047857]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Đã ký cam kết liêm chính học thuật</span>
                  </span>
                )}
                <span className="rounded-full border border-[#e5e7eb] bg-[#f9fafb] px-3 py-1 font-mm-mono text-xs font-medium text-[#374151]">
                  Lần nộp: v{(assignment.submissions?.length || 0) + 1}
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {assignment.submission_schedule_mode === "MILESTONES" && (
                <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
                  <label htmlFor="submission-milestone" className="block text-xs font-semibold text-slate-800">Mốc nộp bài</label>
                  <select id="submission-milestone" value={selectedMilestoneId} onChange={(event) => setSelectedMilestoneId(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                    <option value="">Chọn mốc nộp</option>
                    {milestones.map((milestone) => <option key={milestone.id} value={milestone.id}>{milestone.title} · {milestone.weight_percent}%</option>)}
                  </select>
                  {selectedMilestoneId && milestones.find((item) => item.id === selectedMilestoneId)?.is_viva_required && <p className="mt-2 text-xs text-sky-900">Mốc này yêu cầu Viva: {milestones.find((item) => item.id === selectedMilestoneId)?.viva_question_count || 3} câu mỗi thành viên, độ khó {milestones.find((item) => item.id === selectedMilestoneId)?.viva_difficulty || "MEDIUM"}.</p>}
                  {formErrors.milestone && <p className="mt-1 text-xs text-rose-600">{formErrors.milestone}</p>}
                </div>
              )}
              {/* Field 1: Specific Student Project / Topic Title */}
              <div>
                <label className="block text-xs font-semibold text-mm-dark uppercase tracking-wider mb-1.5">
                  Tên đề tài / Đồ án cụ thể của bạn <span className="text-rose-600">*</span>
                </label>
                <input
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
                    "w-full rounded-xl border bg-white px-4 py-2.5 text-sm font-mm-ui text-mm-dark transition-colors focus:outline-none focus:ring-2 focus:ring-mm-blue-primary/20",
                    formErrors.projectTitle ? "border-rose-400" : "border-[#e5e7eb]"
                  )}
                />
                {formErrors.projectTitle ? (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.projectTitle}</p>
                ) : (
                  <p className="mt-1 text-[11px] text-[#6b7280]">
                    AI sẽ dùng trực tiếp tên đề tài cụ thể này cùng mã nguồn/báo cáo của bạn để đặt câu hỏi vấn đáp Viva phù hợp.
                  </p>
                )}
              </div>

              {/* File Upload Zone (Khóa bởi AcademicIntegrityModal nếu chính sách Vàng/Đỏ chưa ký) */}
                <div>
                  {isUploadLocked ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-mm-border bg-mm-divider/45 p-8 text-center">
                      <div className="rounded-xl border border-mm-border bg-white p-3 text-mm-text-muted">
                        <Lock className="h-6 w-6" />
                      </div>
                      <div className="max-w-md space-y-1">
                        <p className="font-mm-mid text-sm font-semibold text-mm-heading">
                          Khu vực tải tệp đang tạm khóa theo quy chế Liêm chính Học thuật
                        </p>
                        <p className="font-mm-ui text-xs leading-relaxed text-mm-text-secondary">
                          Bài tập áp dụng chính sách AI mức{" "}
                          {normalizedAiPolicy === "RED" ? "Đỏ (Cấm sử dụng AI)" : "Vàng (Giới hạn có kiểm soát)"}. Bạn cần đọc 3 điều khoản và ký cam kết liêm chính để mở khóa vùng kéo-thả tệp.
                        </p>
                      </div>
                      <MmButton
                        type="button"
                        variant="brand"
                        size="md"
                        onClick={() => setPledgeModalOpen(true)}
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>Bắt đầu nộp bài &amp; Ký cam kết liêm chính</span>
                      </MmButton>
                    </div>
                  ) : (
                  <>
                  <div
                    className={clsx(
                      "relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-all",
                      formErrors.file
                        ? "border-rose-400 bg-rose-50/20"
                        : "border-[#e5e7eb] hover:border-mm-blue-primary/60 bg-[#fafafa]"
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
                      accept={assignment.allowed_extensions.split(",").map((extension) => extension.trim()).join(",")}
                      className="hidden"
                      onChange={(e) => {
                        addSelectedFiles(Array.from(e.target.files || []));
                        e.currentTarget.value = "";
                      }}
                    />
                    <div className="rounded-xl bg-white p-3 shadow-xs border border-[#e5e7eb] text-mm-blue-primary">
                      <UploadCloud className="h-6 w-6" />
                    </div>
                    <div className="mt-3">
                        <label
                          htmlFor="assignment-file-input"
                          className="cursor-pointer font-mm-ui text-sm font-medium text-mm-blue-primary hover:underline"
                        >
                          Chọn hoặc kéo thả một hay nhiều tệp
                        </label>
                        <p className="mt-1 text-xs text-[#9ca3af]">
                          Định dạng: {assignment.allowed_extensions} · Tổng dung lượng tối đa {assignment.max_file_size_mb} MB
                        </p>
                    </div>
                  </div>
                  {selectedFiles.length > 0 && (
                    <ul className="mt-3 divide-y divide-mm-border rounded-xl border border-mm-border bg-white text-left">
                      {selectedFiles.map((file, index) => (
                        <li key={`${file.name}-${file.lastModified}-${index}`} className="flex items-center justify-between gap-4 px-4 py-3">
                          <div className="min-w-0">
                            <p className="truncate font-mm-ui text-sm font-medium text-mm-heading">{file.name}</p>
                            <p className="text-xs text-mm-text-secondary">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                          </div>
                          <button type="button" onClick={() => setSelectedFiles((items) => items.filter((_, i) => i !== index))} className="shrink-0 text-xs font-semibold text-rose-700 hover:underline">
                            Xóa
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  </>
                  )}
                  {formErrors.file && (
                    <p className="mt-1.5 text-xs text-rose-600">{formErrors.file}</p>
                  )}
                </div>

              <div className="space-y-3 rounded-2xl border border-mm-border bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-mm-text-secondary">
                    Liên kết bài nộp
                  </label>
                  <button type="button" onClick={() => setLinkUrls((items) => [...items, ""])} className="text-xs font-semibold text-mm-blue-primary hover:underline">
                    + Thêm liên kết
                  </button>
                </div>
                {linkUrls.map((link, index) => (
                  <div key={`submission-link-${index}`} className="flex items-center gap-2">
                    <div className="relative min-w-0 flex-1">
                      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-mm-text-muted">
                        <GitBranch className="h-4 w-4" />
                      </div>
                      <input
                        type="url"
                        value={link}
                        onChange={(e) => setLinkUrls((items) => items.map((value, i) => i === index ? e.target.value : value))}
                        placeholder="https://github.com/organization/repository hoặc https://..."
                        className={clsx("w-full rounded-xl border bg-white py-2.5 pl-10 pr-4 text-sm font-mm-ui text-mm-dark focus:outline-none focus:ring-2 focus:ring-mm-blue-primary/20", formErrors.git ? "border-rose-400" : "border-mm-border")}
                      />
                    </div>
                    {linkUrls.length > 1 && <button type="button" onClick={() => setLinkUrls((items) => items.filter((_, i) => i !== index))} className="shrink-0 px-2 text-xs font-semibold text-rose-700 hover:underline">Xóa</button>}
                  </div>
                ))}
                <p className="text-xs text-mm-text-secondary">Liên kết GitHub công khai sẽ được chụp snapshot theo commit khi nộp bài.</p>
                {formErrors.git && <p className="text-xs text-rose-600">{formErrors.git}</p>}
              </div>

              {/* Student Comments */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
                  Ghi chú đính kèm (Tùy chọn)
                </label>
                <textarea
                  rows={2}
                  value={studentComments}
                  onChange={(e) => setStudentComments(e.target.value)}
                  placeholder="Ghi chú thêm về phiên bản hoặc các điểm lưu ý cho giảng viên..."
                  className="w-full rounded-xl border border-[#e5e7eb] bg-white p-3 text-sm font-mm-ui text-mm-dark transition-colors focus:outline-none focus:ring-2 focus:ring-mm-blue-primary/20"
                />
              </div>

              {/* AI Disclosure Section - Clean & Sober Design */}
              <div className="rounded-2xl border border-[#e5e7eb] bg-[#fcfdfe] p-5 sm:p-6 space-y-5">
                <div className="flex items-center gap-2.5 border-b border-[#f3f4f6] pb-3">
                  <div className="rounded-lg bg-gray-100 p-2 text-mm-dark">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-mm-display text-sm font-bold text-mm-dark">
                      Bảng Tự Khai Báo Sử Dụng AI (AI Disclosure)
                    </h3>
                    <p className="text-[11px] text-[#6b7280]">
                      Minh bạch công cụ AI hỗ trợ theo quy chuẩn khảo thí OLP 2026
                    </p>
                  </div>
                </div>

                {/* Contribution Slider */}
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-medium text-mm-dark">
                      Mức độ tự thực hiện của bạn:
                    </span>
                    <span className="font-mm-mono font-semibold text-mm-blue-deep bg-[#eff6ff] border border-[#bfdbfe] px-2.5 py-0.5 rounded-full">
                      {selfContributionPct}% Tự làm ({100 - selfContributionPct}% AI hỗ trợ)
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={selfContributionPct}
                    onChange={(e) => setSelfContributionPct(Number(e.target.value))}
                    className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-gray-200 accent-mm-blue-primary"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-[#9ca3af]">
                    <span>0% (Hoàn toàn AI)</span>
                    <span>50% (Đồng sáng tạo)</span>
                    <span>100% (Tự viết hoàn toàn)</span>
                  </div>
                </div>

                {/* AI Tools Checkboxes */}
                <div>
                  <label className="mb-2 block text-xs font-medium text-mm-dark">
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
                            "flex items-center gap-2 rounded-xl border p-2.5 text-left text-xs transition-colors",
                            checked
                              ? "border-mm-blue-primary bg-[#eff6ff] text-mm-blue-deep font-medium"
                              : "border-[#e5e7eb] bg-white text-[#4b5563] hover:bg-gray-50"
                          )}
                        >
                          <div
                            className={clsx(
                              "flex h-4 w-4 items-center justify-center rounded border",
                              checked
                                ? "border-mm-blue-primary bg-mm-blue-primary text-white"
                                : "border-gray-300 bg-white"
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
                    <label className="font-medium text-mm-dark">
                      Giải trình phương thức dùng AI & Prompt chính (Tối thiểu 20 ký tự):
                    </label>
                    <span
                      className={clsx(
                        "font-mm-mono text-[11px]",
                        aiUsageDescription.trim().length >= 20 ? "text-[#15803d]" : "text-rose-600 font-medium"
                      )}
                    >
                      {aiUsageDescription.trim().length} / 20 ký tự
                    </span>
                  </div>
                  <textarea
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
                      "w-full rounded-xl border bg-white p-3 text-xs font-mm-ui text-mm-dark transition-colors focus:outline-none focus:ring-2 focus:ring-mm-blue-primary/20",
                      formErrors.aiDescription ? "border-rose-400" : "border-[#e5e7eb]"
                    )}
                  />
                  {formErrors.aiDescription && (
                    <p className="mt-1 text-xs text-rose-600">{formErrors.aiDescription}</p>
                  )}
                </div>
              </div>

              {/* Integrity Pledge Checkbox */}
              <div className="rounded-xl border border-[#e5e7eb] bg-[#f9fafb] p-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPledgeSigned}
                    onChange={(e) => {
                      setIsPledgeSigned(e.target.checked);
                      if (e.target.checked) setFormErrors((prev) => ({ ...prev, pledge: "" }));
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-mm-blue-primary focus:ring-mm-blue-primary"
                  />
                  <div className="text-xs text-[#374151] leading-relaxed font-mm-ui">
                    <span className="font-semibold text-mm-dark">Cam kết liêm chính học thuật:</span> Tôi xin cam đoan đây là công trình học tập do chính tôi thực hiện theo đúng các khai báo ở trên. Tôi hoàn toàn chịu trách nhiệm trước hội đồng khảo thí.
                  </div>
                </label>
                {formErrors.pledge && (
                  <p className="mt-1.5 text-xs text-rose-600">{formErrors.pledge}</p>
                )}
              </div>

              {/* Submit CTA */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <MmButton
                  type="submit"
                  variant="brand"
                  size="md"
                  loading={submitting}
                  disabled={submitting || deadlineStatus?.isPastCutoff || isUploadLocked}
                  className="rounded-full shadow-sm"
                >
                  <FileCheck2 className="h-4 w-4 mr-2" />
                  Nộp bài tập (Phiên bản v{(assignment.submissions?.length || 0) + 1})
                </MmButton>
              </div>
            </form>
          </div>
        </div>

        {/* Right Column: Schedule & Viva CTA & History */}
        <div className="lg:col-span-4 space-y-6">
          {/* Viva Defense Room Card (Sober, Academic, Non-Plastic) */}
          {vivaCardVisible && (
            <div className="rounded-2xl border border-[#dbeafe] bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-mm-blue-primary">
                <ShieldCheck className="h-4 w-4" />
                <span>Phòng Vấn Đáp Cô Lập</span>
              </div>
              <h3 className="mt-2 font-mm-display text-lg font-bold text-mm-dark">
                Bảo Vệ Đồ Án Viva Sandbox
              </h3>
              <p className="mt-1 text-xs text-[#6b7280] leading-relaxed">
                Hệ thống AI sẽ đặt {latestSubmissionMilestone?.viva_question_count || assignment.viva_question_count || 3} câu hỏi phản biện riêng cho mỗi thành viên, độ khó {latestSubmissionMilestone?.viva_difficulty || assignment.viva_difficulty || "MEDIUM"}.
              </p>

              {latestSubmission ? (
                <div className="mt-5 space-y-3 border-t border-[#f3f4f6] pt-4">
                  <div className="text-xs">
                    <span className="text-[#6b7280]">Đề tài đã nộp:</span>
                    <p className="font-semibold text-mm-dark line-clamp-2 mt-0.5">
                      {latestSubmission.project_title || assignment.title}
                    </p>
                    <p className="text-[11px] text-[#9ca3af] font-mm-mono mt-0.5">
                      Phiên bản v{latestSubmission.version} • {new Date(latestSubmission.submitted_at).toLocaleTimeString("vi-VN")}
                    </p>
                  </div>

                  {latestSubmission.my_viva_status === "COMPLETED" || latestSubmission.my_viva_status === "EXPIRED" || latestSubmission.status === "VIVA_COMPLETED" || latestSubmission.status === "GRADED" ? (
                    <div className="flex items-center justify-center gap-2 rounded-full border border-[#a7f3d0] bg-[#ecfdf5] px-4 py-2.5 text-xs font-semibold text-[#047857]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Đã hoàn tất vấn đáp Viva (v{latestSubmission.version})</span>
                    </div>
                  ) : (
                    <MmButton
                      variant="brand"
                      size="md"
                      fullWidth
                      onClick={() => navigate(`/viva/${latestSubmission.id}`)}
                      className="rounded-full shadow-sm"
                    >
                      <span>Vào Phòng Vấn Đáp Viva</span>
                      <ArrowRight className="h-4 w-4 ml-1.5" />
                    </MmButton>
                  )}
                </div>
              ) : (
                <div className="mt-4 rounded-xl bg-gray-50 p-3 text-center text-xs text-[#6b7280]">
                  Vui lòng nộp bài tập trước khi kích hoạt phòng thi Viva Sandbox.
                </div>
              )}
            </div>
          )}

          {/* Schedule & Late Penalty Summary */}
          <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-xs space-y-4">
            <h3 className="font-mm-display text-sm font-bold text-mm-dark border-b border-[#f3f4f6] pb-3">
              Quy chế nộp bài & Hạn chót
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-[#6b7280]">Hạn chót nộp (Due Date):</span>
                <p className="font-mm-mono font-semibold text-mm-dark mt-0.5">
                  {new Date(assignment.due_date).toLocaleString("vi-VN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
                <p className={clsx("mt-0.5 font-medium", deadlineStatus?.isPastDue ? "text-amber-600" : "text-[#15803d]")}>
                  {deadlineStatus?.text}
                </p>
              </div>

              {assignment.until_date && (
                <div className="border-t border-[#f3f4f6] pt-3">
                  <span className="text-[#6b7280]">Hạn cắt nộp trễ (Until Date):</span>
                  <p className="font-mm-mono font-semibold text-mm-dark mt-0.5">
                    {new Date(assignment.until_date).toLocaleString("vi-VN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                </div>
              )}

              <div className="border-t border-[#f3f4f6] pt-3">
                <span className="text-[#6b7280]">Quy định nộp trễ (BR-11):</span>
                <p className="font-medium text-mm-dark mt-0.5">
                  Trừ {assignment.late_penalty_percent}% điểm tối đa / mỗi ngày nộp muộn
                </p>
              </div>
            </div>
          </div>

          {/* Submission History Card */}
          <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-xs">
            <div className="mb-4 flex items-center justify-between border-b border-[#f3f4f6] pb-3">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-mm-blue-primary" />
                <h3 className="font-mm-display text-sm font-bold text-mm-dark">
                  Lịch sử nộp bài ({assignment.submissions?.length || 0})
                </h3>
              </div>
            </div>

            {assignment.submissions && assignment.submissions.length > 0 ? (
              <div className="space-y-3">
                {assignment.submissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="rounded-xl border border-[#e5e7eb] p-3.5 transition-colors hover:border-gray-300"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mm-display text-xs font-bold text-mm-dark">
                        Phiên bản v{sub.version}
                      </span>
                      <span
                        className={clsx(
                          "rounded-full px-2 py-0.5 font-mm-mono text-[10px] font-semibold",
                          sub.is_late
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]"
                        )}
                      >
                        {sub.is_late ? `Trễ (-${sub.late_penalty_applied} điểm)` : "Đúng hạn"}
                      </span>
                    </div>

                    {sub.project_title && (
                      <p className="mt-1.5 text-xs font-medium text-mm-dark line-clamp-1">
                        {sub.project_title}
                      </p>
                    )}

                    <div className="mt-1 text-[11px] text-[#9ca3af] font-mm-mono">
                      {new Date(sub.submitted_at).toLocaleString("vi-VN")}
                    </div>

                    <div className="mt-2 text-xs truncate">
                      {sub.git_repo_url ? (
                        <div className="flex items-center gap-1.5 text-mm-blue-primary text-[11px]">
                          <GitBranch className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">{sub.git_repo_url}</span>
                        </div>
                      ) : sub.file_url ? (
                        <div className="flex items-center gap-1.5 text-[#6b7280] text-[11px]">
                          <FileText className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">Tệp bài nộp đính kèm</span>
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between border-t border-[#f3f4f6] pt-2 text-[10px] text-[#6b7280]">
                      <span>Tự làm: {sub.self_contribution_pct}%</span>
                      <span className="font-medium text-mm-dark">{sub.status}</span>
                    </div>
                    <button type="button" onClick={() => setSelectedHistorySubmission(sub)} className="mt-3 min-h-10 w-full rounded-lg border border-[#cfe4ee] bg-[#f5fbfd] px-3 text-xs font-semibold text-[#0f4c6e] hover:bg-[#e8f6fc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7FBBDD]">
                      Xem hồ sơ phiên bản v{sub.version}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-[#9ca3af]">
                Chưa có lượt nộp bài nào.
              </div>
            )}
          </div>
        </div>
      </div>

      <MmModal
        open={Boolean(selectedHistorySubmission)}
        onClose={() => setSelectedHistorySubmission(null)}
        title={selectedHistorySubmission ? `Hồ sơ bài nộp phiên bản v${selectedHistorySubmission.version}` : "Hồ sơ bài nộp"}
        maxWidthClass="max-w-3xl"
      >
        {selectedHistorySubmission && <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1 text-sm">
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="font-semibold text-mm-dark">Thông tin phiên bản</h3>
            <dl className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
              <div><dt className="text-slate-500">Đã nộp lúc</dt><dd className="font-medium">{new Date(selectedHistorySubmission.submitted_at).toLocaleString("vi-VN")}</dd></div>
              <div><dt className="text-slate-500">Trạng thái</dt><dd className="font-medium">{selectedHistorySubmission.status}</dd></div>
              <div><dt className="text-slate-500">Hạn nộp</dt><dd className="font-medium">{selectedHistorySubmission.is_late ? `Nộp trễ · trừ ${selectedHistorySubmission.late_penalty_applied} điểm` : "Đúng hạn"}</dd></div>
              <div><dt className="text-slate-500">Đóng góp tự thực hiện</dt><dd className="font-medium">{selectedHistorySubmission.self_contribution_pct}%</dd></div>
            </dl>
            {selectedHistorySubmission.comments && <p className="mt-3 whitespace-pre-wrap border-t border-slate-200 pt-3 text-xs leading-5">Ghi chú: {selectedHistorySubmission.comments}</p>}
          </section>
          <section>
            <h3 className="font-semibold text-mm-dark">Tệp và liên kết đã nộp</h3>
            {selectedHistorySubmission.git_repo_url && <a className="mt-2 block break-all text-sm font-medium text-blue-700 underline" href={selectedHistorySubmission.git_repo_url} target="_blank" rel="noreferrer">Mở kho mã nguồn GitHub</a>}
            {(selectedHistorySubmission.artifacts ?? []).length > 0 ? <ul className="mt-2 space-y-2">{selectedHistorySubmission.artifacts?.map((artifact) => <li key={artifact.id} className="rounded-lg border border-slate-200 p-3 text-xs"><span className="font-medium">{artifact.original_name || artifact.artifact_type}</span><span className="ml-2 text-slate-500">{artifact.media_type || artifact.artifact_type}{artifact.byte_size ? ` · ${(artifact.byte_size / 1024).toFixed(0)} KB` : ""}</span>{artifact.artifact_type === "LINK" && artifact.source_url && <a className="mt-1 block break-all text-blue-700 underline" href={artifact.source_url} target="_blank" rel="noreferrer">{artifact.source_url}</a>}</li>)}</ul> : !selectedHistorySubmission.git_repo_url && <p className="mt-2 text-xs text-slate-500">Phiên bản này chưa lưu thông tin tệp đính kèm.</p>}
          </section>
          <section>
            <h3 className="font-semibold text-mm-dark">Bản tóm tắt đã lưu</h3>
            {selectedHistorySubmission.history_evidence?.summary_text ? <div className="mt-2 rounded-lg bg-slate-50 p-3"><MarkdownRenderer content={selectedHistorySubmission.history_evidence.summary_text}/></div> : <p className="mt-2 text-xs text-slate-500">Phiên bản này không có bản tóm tắt AI đã lưu.</p>}
          </section>
          <section>
            <h3 className="font-semibold text-mm-dark">Câu hỏi và câu trả lời Viva của bạn</h3>
            {(selectedHistorySubmission.history_evidence?.questions ?? []).length > 0 ? <div className="mt-2 space-y-3">{selectedHistorySubmission.history_evidence?.questions.map((question, index) => <article key={question.id || index} className="rounded-lg border border-slate-200 p-3"><p className="text-xs font-semibold">Câu {question.question_index || index + 1}{question.category ? ` · ${question.category}` : ""}: {question.question_text}</p><p className="mt-2 whitespace-pre-wrap rounded-md bg-slate-50 p-3 text-xs leading-5">{selectedHistorySubmission.history_evidence?.answers[question.id || ""]?.answer_text || "Chưa có câu trả lời được lưu."}</p></article>)}</div> : <p className="mt-2 text-xs text-slate-500">Phiên bản này chưa có câu hỏi Viva.</p>}
          </section>
        </div>}
      </MmModal>

      {/* Confirmation Modal for Resubmission (Subflow A-1) */}
      <MmModal
        open={showResubmitConfirm}
        onClose={() => setShowResubmitConfirm(false)}
        title="Xác nhận nộp phiên bản bài làm mới"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4 text-xs font-mm-ui text-mm-dark">
          <p className="leading-relaxed text-[#4b5563]">
            Bạn đang nộp phiên bản mới (<span className="font-semibold text-mm-dark">v{(assignment.submissions?.length || 0) + 1}</span>). Phiên bản trước đó vẫn được lưu trữ nguyên vẹn trong lịch sử để Giảng viên đối soát và sẽ tạo phiên vấn đáp Viva mới cho bản nộp này. Bạn có chắc chắn muốn tiếp tục?
          </p>
          <div className="flex justify-end gap-3 border-t border-[#f3f4f6] pt-3">
            <MmButton variant="ghost" onClick={() => setShowResubmitConfirm(false)}>
              Hủy bỏ
            </MmButton>
            <MmButton variant="brand" loading={submitting} onClick={() => void executeSubmit()}>
              Xác nhận nộp lại
            </MmButton>
          </div>
        </div>
      </MmModal>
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
