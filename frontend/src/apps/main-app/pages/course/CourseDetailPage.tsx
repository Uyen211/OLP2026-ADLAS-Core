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

import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { assessmentService } from "../../../../services/assessmentService";
import type { AssignmentDetail } from "../../../../types/assessment";
import { EmptyState, LoadingState } from "../../../../components/ui";
import { ConfirmModal } from "../../components/ConfirmModal";
import { CourseWorkspaceLayout } from "../../layouts/CourseWorkspaceLayout";
import { CourseDetailHeader } from "./components/CourseDetailHeader";
import { STATUS_CONFIRM_COPY, useCourseDetailData } from "./hooks/useCourseDetailData";
import { CourseOverviewView } from "./views/CourseOverviewView";

const CourseMaterialsView = React.lazy(() =>
  import("./views/CourseMaterialsView").then((m) => ({ default: m.CourseMaterialsView }))
);
const CourseAssessmentsView = React.lazy(() =>
  import("./views/CourseAssessmentsView").then((m) => ({ default: m.CourseAssessmentsView }))
);
const CourseAnnouncementsTab = React.lazy(() =>
  import("./components/CourseAnnouncementsTab").then((m) => ({ default: m.CourseAnnouncementsTab }))
);
const StudentRosterPage = React.lazy(() =>
  import("./StudentRosterPage").then((m) => ({ default: m.StudentRosterPage }))
);
const CloneTemplateModal = React.lazy(() =>
  import("./CloneTemplateModal").then((m) => ({ default: m.CloneTemplateModal }))
);
const LoFormModal = React.lazy(() =>
  import("./LoFormModal").then((m) => ({ default: m.LoFormModal }))
);
const AssignmentFormModal = React.lazy(() =>
  import("../assessment/AssignmentFormModal").then((m) => ({ default: m.AssignmentFormModal }))
);
const CreateQuizMatrixModal = React.lazy(() =>
  import("../examination/CreateQuizMatrixModal").then((m) => ({ default: m.CreateQuizMatrixModal }))
);
const QuizSecuritySettingsModal = React.lazy(() =>
  import("../examination/QuizSecuritySettingsModal").then((m) => ({
    default: m.QuizSecuritySettingsModal,
  }))
);
const QuizAttemptReviewModal = React.lazy(() =>
  import("../examination/QuizAttemptReviewModal").then((m) => ({
    default: m.QuizAttemptReviewModal,
  }))
);

export const CourseDetailPage: React.FC = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const {
    course, setCourse, assignments, quizzes, banks, questions, hubFilter, setHubFilter,
    quizModalOpen, setQuizModalOpen, reviewingQuiz, setReviewingQuiz,
    securityQuiz, setSecurityQuiz, loading, activeTab,
    name, setName, credits, setCredits, syllabusHtml, setSyllabusHtml,
    savingSyllabus, importTplOpen, setImportTplOpen, loModalOpen, setLoModalOpen,
    editingLo, setEditingLo, deletingLo, setDeletingLo, deletingLoLoading,
    reordering, pendingStatusTarget, setPendingStatusTarget, transitioningStatus,
    assignmentModalOpen, setAssignmentModalOpen, publishingAssignmentId,
    isInstructor, canEdit, loadCourse,
    handleSaveSyllabus, handleStatusTransition, handleDeleteLo, handleMoveLo, handlePublishAssignment,
  } = useCourseDetailData(courseId);

  const [editingAssignment, setEditingAssignment] = useState<AssignmentDetail | null>(null);

  const handleEditAssignment = async (assignmentId: string) => {
    try {
      const detail = await assessmentService.getAssignmentDetail(assignmentId);
      setEditingAssignment(detail);
      setAssignmentModalOpen(true);
    } catch {
      // Non-blocking fallback
    }
  };

  return (
    <CourseWorkspaceLayout course={course} activeSegment={activeTab}>
      {loading ? (
        <LoadingState label="Đang tải không gian môn học…" rows={4} />
      ) : !course ? (
        <EmptyState
          title="Không tìm thấy môn học"
          description="Môn học yêu cầu không tồn tại hoặc bạn không có quyền truy cập."
          actionLabel="Quay lại danh sách môn học"
          onAction={() => window.history.back()}
          icon={
            <Link to="/courses" aria-label="Quay lại">
              <ArrowLeft className="w-5 h-5 text-[#0284C7]" />
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <CourseDetailHeader
            course={course}
            activeTab={activeTab}
            canEdit={canEdit}
            onRequestStatusChange={setPendingStatusTarget}
          />

          {activeTab === "overview" && (
            <CourseOverviewView
              course={course}
              name={name}
              credits={credits}
              syllabusHtml={syllabusHtml}
              canEdit={canEdit}
              savingSyllabus={savingSyllabus}
              reordering={reordering}
              onNameChange={setName}
              onCreditsChange={setCredits}
              onSyllabusChange={setSyllabusHtml}
              onOpenImportTemplate={() => setImportTplOpen(true)}
              onSaveSyllabus={(e) => void handleSaveSyllabus(e)}
              onAddLo={() => {
                setEditingLo(null);
                setLoModalOpen(true);
              }}
              onMoveLo={(idx, dir) => void handleMoveLo(idx, dir)}
              onEditLo={(lo) => {
                setEditingLo(lo);
                setLoModalOpen(true);
              }}
              onDeleteLo={setDeletingLo}
            />
          )}

          {activeTab !== "overview" && (
            <React.Suspense fallback={<LoadingState label="Đang tải phân khu…" rows={3} />}>
              {activeTab === "materials" && (
                <CourseMaterialsView course={course} canEdit={canEdit} />
              )}

              {activeTab === "assignments" && (
                <CourseAssessmentsView
                  courseId={course.id}
                  assignments={assignments}
                  quizzes={quizzes}
                  hubFilter={hubFilter}
                  canEdit={canEdit}
                  isInstructor={isInstructor}
                  publishingAssignmentId={publishingAssignmentId}
                  onChangeFilter={setHubFilter}
                  onOpenCreateAssignment={() => {
                    setEditingAssignment(null);
                    setAssignmentModalOpen(true);
                  }}
                  onEditAssignment={(id) => void handleEditAssignment(id)}
                  onPublishAssignment={(id) => void handlePublishAssignment(id)}
                />
              )}

              {activeTab === "announcements" && (
                <CourseAnnouncementsTab courseId={course.id} isInstructor={isInstructor} />
              )}

              {activeTab === "roster" && (
                <StudentRosterPage
                  courseIdProp={course.id}
                  courseProp={course}
                  embedded
                  onCourseUpdated={(updated) => setCourse(updated)}
                />
              )}
            </React.Suspense>
          )}
        </div>
      )}

      {course && (
        <>
          <React.Suspense fallback={null}>
            {importTplOpen && (
              <CloneTemplateModal
                open={importTplOpen}
                mode="import-into-course"
                targetCourseId={course.id}
                onClose={() => setImportTplOpen(false)}
                onImportedSyllabus={() => void loadCourse()}
              />
            )}
            {loModalOpen && (
              <LoFormModal
                open={loModalOpen}
                courseId={course.id}
                editingLo={editingLo}
                onClose={() => {
                  setLoModalOpen(false);
                  setEditingLo(null);
                }}
                onSaved={() => void loadCourse()}
              />
            )}
            {assignmentModalOpen && (
              <AssignmentFormModal
                open={assignmentModalOpen}
                courseId={course.id}
                editingAssignment={editingAssignment}
                onClose={() => {
                  setAssignmentModalOpen(false);
                  setEditingAssignment(null);
                }}
                onSaved={() => void loadCourse()}
              />
            )}
            {quizModalOpen && (
              <CreateQuizMatrixModal
                open={quizModalOpen}
                courseId={course.id}
                banks={banks}
                questions={questions}
                learningObjectives={course.learning_objectives}
                onClose={() => setQuizModalOpen(false)}
                onCreated={() => {
                  setQuizModalOpen(false);
                  void loadCourse();
                }}
              />
            )}
            {securityQuiz && (
              <QuizSecuritySettingsModal
                open={Boolean(securityQuiz)}
                quiz={securityQuiz}
                onClose={() => setSecurityQuiz(null)}
                onUpdated={() => {
                  setSecurityQuiz(null);
                  void loadCourse();
                }}
              />
            )}
            {reviewingQuiz && (
              <QuizAttemptReviewModal
                open={Boolean(reviewingQuiz)}
                quiz={reviewingQuiz}
                onClose={() => setReviewingQuiz(null)}
              />
            )}
          </React.Suspense>
          <ConfirmModal
            open={Boolean(deletingLo)}
            title={`Xóa chuẩn đầu ra ${deletingLo?.code ?? ""}?`}
            description="Chuẩn đầu ra sẽ bị xóa khỏi môn học nếu chưa được tham chiếu bởi học liệu hoặc bài kiểm tra."
            confirmLabel="Xóa chuẩn đầu ra"
            danger
            loading={deletingLoLoading}
            onConfirm={handleDeleteLo}
            onCancel={() => setDeletingLo(null)}
          />
          <ConfirmModal
            open={Boolean(pendingStatusTarget)}
            title={pendingStatusTarget ? STATUS_CONFIRM_COPY[pendingStatusTarget].title : ""}
            description={pendingStatusTarget ? STATUS_CONFIRM_COPY[pendingStatusTarget].desc : ""}
            confirmLabel="Xác nhận"
            danger={pendingStatusTarget === "ARCHIVED"}
            loading={transitioningStatus}
            onConfirm={handleStatusTransition}
            onCancel={() => setPendingStatusTarget(null)}
          />
        </>
      )}
    </CourseWorkspaceLayout>
  );
};
