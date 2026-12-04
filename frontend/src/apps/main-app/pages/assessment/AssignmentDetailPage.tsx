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
import { useNavigate, useParams, Link } from "react-router-dom";
import { AlertCircle, ArrowLeft, CheckCircle2, Download, FileText, Users } from "lucide-react";
import { AppShell } from "../../../../components/layouts";
import type { Submission } from "../../../../types/assessment";
import { MmButton } from "../../components/MmButton";
import { MmModal } from "../../components/MmModal";
import { MarkdownRenderer } from "../../components/MarkdownRenderer";
import {
  AcademicIntegrityModal,
  type SignedPledgeResult,
} from "./AcademicIntegrityModal";
import { RubricPreviewCard } from "./RubricPreviewCard";
import { SubmissionFormCard } from "./components/SubmissionFormCard";
import { AssignmentSidebarCards } from "./components/AssignmentSidebarCards";
import { InstructorAssignmentDashboard } from "./components/InstructorAssignmentDashboard";
import { StudentMilestoneGradeSummary } from "./components/StudentMilestoneGradeSummary";
import { SubmissionHistorySection } from "./components/SubmissionHistorySection";
import { useAssignmentDetail } from "./hooks/useAssignmentDetail";

export const AssignmentDetailPage: React.FC = () => {
  const { courseId, assignmentId } = useParams<{ courseId: string; assignmentId: string }>();
  const navigate = useNavigate();
  const {
    assignment, loading, submitting, projectTitle, setProjectTitle,
    selectedFiles, setSelectedFiles, linkUrls, setLinkUrls, studentComments, setStudentComments,
    milestones, selectedMilestoneId, setSelectedMilestoneId,
    selfContributionPct, setSelfContributionPct, selectedAiTools, setSelectedAiTools,
    aiUsageDescription, setAiUsageDescription, isPledgeSigned, setIsPledgeSigned,
    showResubmitConfirm, setShowResubmitConfirm, activeCourseRole,
    rubric, rubricLoading, learningObjectives, pledgeStatus, setPledgeStatus,
    pledgeModalOpen, setPledgeModalOpen, formErrors, setFormErrors,
    handleToolToggle, addSelectedFiles, deadlineStatus, executeSubmit, handleSubmit,
  } = useAssignmentDetail(courseId, assignmentId);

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
        <p className="mt-2 font-mm-ui text-sm text-[#6b7280]">
          Bài tập này có thể chưa được kích hoạt hoặc bạn không có quyền truy cập.
        </p>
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
  const vivaCardVisible = latestSubmission
    ? Boolean(assignment.is_viva_required || latestSubmissionMilestone?.is_viva_required)
    : Boolean(assignment.is_viva_required || milestones.find((item) => item.id === selectedMilestoneId)?.is_viva_required);
  const isInstructor =
    assignment.my_role === "INSTRUCTOR" || activeCourseRole === "INSTRUCTOR";
  const resolvedCourseId = courseId || assignment.course_id;
  const normalizedAiPolicy = (assignment.ai_policy_level || "YELLOW").toUpperCase();
  const requiresIntegrityModal = true;
  const isUploadLocked =
    !isInstructor && requiresIntegrityModal && !pledgeStatus?.signed;
  const showGroupOrMilestoneManage =
    assignment.is_group_assignment || assignment.submission_schedule_mode === "MILESTONES";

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
        { label: "Bài tập", to: resolvedCourseId ? `/courses/${resolvedCourseId}?tab=assignments` : "/courses" },
        { label: assignment.title },
      ]}
      isInstructorOverride={isInstructor}
    >
      <div className="space-y-6">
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

          <div className="flex flex-wrap items-center gap-2">
            {assignment.is_group_assignment && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7FBBDD] bg-[#EAF6FA] px-3 py-1 text-xs font-semibold text-[#0F2236]">
                <Users className="h-3.5 w-3.5" />
                <span>Bài tập nhóm</span>
              </span>
            )}
          </div>
        </div>

        {isInstructor && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[rgba(15,34,54,0.12)] bg-[#EAF6FA]/60 px-5 py-3.5">
            <p className="text-xs font-medium text-[#0F2236]">
              Chế độ Giảng viên: Bạn có thể kiểm tra toàn bộ bài nộp, đề xuất AI và nhật ký chấm điểm của sinh viên.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              {showGroupOrMilestoneManage && (
                <Link to={resolvedCourseId ? `/courses/${resolvedCourseId}/assignments/${assignment.id}/groups` : `/assignments/${assignment.id}/groups`}>
                  <button type="button" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] font-semibold text-xs border border-[#F58B05]/40 bg-[#FFFBEB] text-[#B45309] hover:bg-[#FDE68A]/40 transition-colors shadow-xs">
                    <Users className="h-4 w-4" />
                    <span>{assignment.is_group_assignment ? "Quản trị Nhóm & Mốc" : "Quản lý Mốc tiến độ"}</span>
                  </button>
                </Link>
              )}
              {assignment.is_group_assignment && (
                <Link to={resolvedCourseId ? `/courses/${resolvedCourseId}/assignments/${assignment.id}/peer-review` : `/assignments/${assignment.id}/peer-review`}>
                  <button type="button" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] font-semibold text-xs border border-[rgba(15,34,54,0.2)] bg-white text-[#0F2236] hover:bg-[#F5FBFD] hover:border-[#7FBBDD] transition-colors shadow-xs">
                    <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                    <span>Đánh giá chéo</span>
                  </button>
                </Link>
              )}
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
          <div className="space-y-6">
            <section className="rounded-2xl border border-[#F58B05]/30 bg-[#FFFBEB]/70 p-6 sm:p-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F2236]">Chấm bài trong SpeedGrader</h2>
                  <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#4A5F75]">
                    Mở hồ sơ từng sinh viên để xem tệp đã nộp, bản tóm tắt, Viva và đề xuất AI trong tab chấm điểm.
                  </p>
                </div>
                {resolvedCourseId && (
                  <Link to={`/courses/${resolvedCourseId}/assignments/${assignment.id}/speedgrader`}>
                    <button type="button" className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] font-semibold text-sm bg-[#0F2236] text-white hover:bg-[#173452] transition-colors shadow-sm">
                      <CheckCircle2 className="h-4 w-4 text-[#F58B05]" />
                      <span>Mở SpeedGrader</span>
                    </button>
                  </Link>
                )}
              </div>
            </section>
            {resolvedCourseId && (
              <InstructorAssignmentDashboard
                courseId={resolvedCourseId}
                assignment={assignment}
                milestones={milestones}
              />
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="lg:col-span-8 space-y-8">
                <div className="rounded-2xl border border-[rgba(15,34,54,0.12)] bg-white p-6 sm:p-7 shadow-xs">
                  <div className="mb-4 border-b border-[rgba(15,34,54,0.08)] pb-3">
                    <h2 className="font-display text-lg font-bold text-[#0F2236]">
                      Nội dung đề bài &amp; Hướng dẫn thực hiện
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

                {rubric && rubric.exists && (
                  <RubricPreviewCard
                    rubric={rubric}
                    loading={rubricLoading}
                    learningObjectives={learningObjectives}
                    isInstructor={false}
                  />
                )}
                {milestones.length > 0 && (
                  <StudentMilestoneGradeSummary milestones={milestones} submissions={assignment.submissions ?? []} maxPoints={assignment.max_points ?? 10} />
                )}

                <SubmissionFormCard
                  assignment={assignment} pledgeStatus={pledgeStatus} milestones={milestones}
                  selectedMilestoneId={selectedMilestoneId} setSelectedMilestoneId={setSelectedMilestoneId}
                  projectTitle={projectTitle} setProjectTitle={setProjectTitle}
                  selectedFiles={selectedFiles} setSelectedFiles={setSelectedFiles}
                  linkUrls={linkUrls} setLinkUrls={setLinkUrls}
                  studentComments={studentComments} setStudentComments={setStudentComments}
                  isUploadLocked={isUploadLocked} normalizedAiPolicy={normalizedAiPolicy}
                  selfContributionPct={selfContributionPct} setSelfContributionPct={setSelfContributionPct}
                  selectedAiTools={selectedAiTools} handleToolToggle={handleToolToggle}
                  aiUsageDescription={aiUsageDescription} setAiUsageDescription={setAiUsageDescription}
                  isPledgeSigned={isPledgeSigned} setIsPledgeSigned={setIsPledgeSigned}
                  formErrors={formErrors} setFormErrors={setFormErrors} submitting={submitting}
                  deadlineStatus={deadlineStatus ? { isClosed: deadlineStatus.isPastCutoff, isPastCutoff: deadlineStatus.isPastCutoff } : { isClosed: false }}
                  addSelectedFiles={addSelectedFiles} handleSubmit={(e) => void handleSubmit(e)}
                  onOpenPledgeModal={() => setPledgeModalOpen(true)}
                />
              </div>

              <div className="lg:col-span-4 space-y-6">
                <AssignmentSidebarCards
                  assignment={assignment} vivaCardVisible={vivaCardVisible}
                  milestones={milestones} submissions={assignment.submissions ?? []}
                  latestSubmission={latestSubmission} latestSubmissionMilestone={latestSubmissionMilestone}
                  deadlineStatus={deadlineStatus} onEnterViva={(id) => navigate(`/viva/${id}`)}
                />
                <SubmissionHistorySection submissions={assignment.submissions ?? []} milestones={milestones} />
              </div>
            </div>

            <MmModal open={showResubmitConfirm} onClose={() => setShowResubmitConfirm(false)} title="Xác nhận nộp phiên bản bài làm mới" maxWidthClass="max-w-md">
              <div className="space-y-4 text-xs font-mm-ui text-mm-dark">
                <p className="leading-relaxed text-[#4b5563]">
                  Bạn đang nộp phiên bản mới (
                  <span className="font-semibold text-mm-dark">
                    v
                    {assignment.submission_schedule_mode === "MILESTONES"
                      ? (assignment.submissions?.filter((s) => s.milestone_id === selectedMilestoneId).length || 0) + 1
                      : (assignment.submissions?.length || 0) + 1}
                  </span>
                  ). Phiên bản trước đó vẫn được lưu trữ nguyên vẹn trong lịch sử để Giảng viên đối soát. Bạn có chắc chắn muốn tiếp tục?
                </p>
                <div className="flex justify-end gap-3 border-t border-[#f3f4f6] pt-3">
                  <MmButton variant="ghost" onClick={() => setShowResubmitConfirm(false)}>Hủy bỏ</MmButton>
                  <MmButton variant="brand" loading={submitting} onClick={() => void executeSubmit()}>Xác nhận nộp lại</MmButton>
                </div>
              </div>
            </MmModal>

            <AcademicIntegrityModal
              open={pledgeModalOpen} assignmentId={assignment.id} assignmentTitle={assignment.title}
              aiPolicyLevel={assignment.ai_policy_level} pledgeStatus={pledgeStatus}
              initialSelfContributionPct={selfContributionPct} initialToolsUsed={selectedAiTools}
              initialUsageDescription={aiUsageDescription} onCancel={() => setPledgeModalOpen(false)}
              onSigned={handlePledgeSigned}
            />
          </>
        )}
      </div>
    </AppShell>
  );
};
