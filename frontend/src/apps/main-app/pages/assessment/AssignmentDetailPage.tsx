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
import { useNavigate, useParams, Link } from "react-router-dom";
import { AlertCircle, ArrowLeft, CheckCircle2, Download, FileText, Users } from "lucide-react";
import { AppShell, FrostedPageHeader } from "../../../../components/layouts";
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  GlassSurfaceCard,
  LoadingState,
} from "../../../../components/ui";
import type { Submission } from "../../../../types/assessment";
import { RichTextEditor } from "../../../../components/editors/RichTextEditor";
import { MarkdownRenderer } from "../../components/MarkdownRenderer";
import {
  AcademicIntegrityModal,
  type SignedPledgeResult,
} from "./AcademicIntegrityModal";
import { RubricPreviewCard } from "./RubricPreviewCard";
import { SubmissionFormCard } from "./components/SubmissionFormCard";
import { AssignmentSidebarCards } from "./components/AssignmentSidebarCards";
import { InstructorAssignmentDashboard } from "./components/InstructorAssignmentDashboard";
import { RepoRulesConfigCard } from "./components/RepoRulesConfigCard";
import { StudentRepoRulesNotice } from "./components/StudentRepoRulesNotice";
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
      <AppShell breadcrumbs={[{ label: "Khóa học", to: "/courses" }, { label: "Bài tập" }]}>
        <LoadingState label="Đang tải thông tin bài tập…" rows={4} />
      </AppShell>
    );
  }

  if (!assignment) {
    return (
      <AppShell breadcrumbs={[{ label: "Khóa học", to: "/courses" }, { label: "Bài tập" }]}>
        <EmptyState
          title="Không tìm thấy bài tập"
          description="Bài tập này có thể chưa được kích hoạt hoặc bạn không có quyền truy cập."
          actionLabel="Quay lại"
          onAction={() => navigate(-1)}
          icon={<AlertCircle className="w-6 h-6 text-[#C83246]" />}
        />
      </AppShell>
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
        <FrostedPageHeader
          title={assignment.title}
          meta={
            <Link
              to={courseId ? `/courses/${courseId}/assignments` : "/courses"}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] hover:text-[#0369A1]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Quay lại danh sách bài tập môn học</span>
            </Link>
          }
          badge={
            assignment.is_group_assignment ? (
              <Badge variant="primary" icon={<Users className="h-3.5 w-3.5" />}>
                Bài tập nhóm
              </Badge>
            ) : (
              <Badge variant="neutral">Đánh giá năng lực</Badge>
            )
          }
        />

        {isInstructor && (
          <GlassSurfaceCard
            variant="tint"
            padding="sm"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-xs font-medium text-[#334155]">
              Chế độ Giảng viên: Theo dõi toàn bộ bài nộp, đề xuất AI và nhật ký chấm điểm của sinh viên.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              {showGroupOrMilestoneManage && (
                <Link
                  to={
                    resolvedCourseId
                      ? `/courses/${resolvedCourseId}/assignments/${assignment.id}/groups`
                      : `/assignments/${assignment.id}/groups`
                  }
                >
                  <Button variant="secondary" size="sm" leftIcon={<Users className="h-4 w-4 text-[#0284C7]" />}>
                    {assignment.is_group_assignment ? "Quản trị Nhóm & Mốc" : "Quản lý Mốc tiến độ"}
                  </Button>
                </Link>
              )}
              {assignment.is_group_assignment && (
                <Link
                  to={
                    resolvedCourseId
                      ? `/courses/${resolvedCourseId}/assignments/${assignment.id}/peer-review`
                      : `/assignments/${assignment.id}/peer-review`
                  }
                >
                  <Button variant="secondary" size="sm" leftIcon={<CheckCircle2 className="h-4 w-4 text-[#2E7D5B]" />}>
                    Đánh giá chéo
                  </Button>
                </Link>
              )}
            </div>
          </GlassSurfaceCard>
        )}

        {!isInstructor && assignment.is_group_assignment && (
          <GlassSurfaceCard
            variant="tint"
            padding="sm"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <span className="text-sm font-semibold text-[#0F172A]">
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
                <Button variant="secondary" size="sm" leftIcon={<Users className="h-4 w-4 text-[#0284C7]" />}>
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
                <Button variant="primary" size="sm" leftIcon={<CheckCircle2 className="h-4 w-4" />}>
                  Đánh giá chéo thành viên
                </Button>
              </Link>
            </div>
          </GlassSurfaceCard>
        )}

        {isInstructor && assignmentId ? (
          <div className="space-y-6">
            <GlassSurfaceCard
              variant="elevated"
              padding="lg"
              className="border-[#BAE6FD] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  Chấm bài tập trung
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#475569]">
                  Mở hồ sơ từng sinh viên để xem tệp đã nộp, bản tóm tắt, biên bản vấn đáp và đề xuất điểm từ AI.
                </p>
              </div>
              {resolvedCourseId && (
                <Link to={`/courses/${resolvedCourseId}/assignments/${assignment.id}/speedgrader`}>
                  <Button variant="primary" leftIcon={<CheckCircle2 className="h-4 w-4" />}>
                    Mở buồng chấm bài
                  </Button>
                </Link>
              )}
            </GlassSurfaceCard>
            {resolvedCourseId && (
              <RepoRulesConfigCard assignmentId={assignment.id} milestones={milestones} />
            )}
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
                <StudentRepoRulesNotice assignmentId={assignment.id} milestoneId={selectedMilestoneId} />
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
                    {/<[a-z][\s\S]*>/i.test(assignment.instructions) ? (
                      <RichTextEditor value={assignment.instructions} onChange={() => {}} readOnly />
                    ) : (
                      <MarkdownRenderer content={assignment.instructions} />
                    )}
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

            <ConfirmDialog
              isOpen={showResubmitConfirm}
              onClose={() => setShowResubmitConfirm(false)}
              onConfirm={() => void executeSubmit()}
              title="Xác nhận nộp phiên bản bài làm mới"
              description={
                <>
                  Bạn đang nộp phiên bản mới (
                  <strong className="font-mono text-[#0F172A]">
                    v
                    {assignment.submission_schedule_mode === "MILESTONES"
                      ? (assignment.submissions?.filter((s) => s.milestone_id === selectedMilestoneId)
                          .length || 0) + 1
                      : (assignment.submissions?.length || 0) + 1}
                  </strong>
                  ). Phiên bản trước đó vẫn được lưu trữ nguyên vẹn trong lịch sử để Giảng viên đối soát. Bạn có chắc chắn muốn tiếp tục?
                </>
              }
              confirmLabel="Xác nhận nộp lại"
              cancelLabel="Hủy bỏ"
              variant="primary"
              loading={submitting}
            />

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
