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
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  Unlock,
} from "lucide-react";
import { assessmentService } from "../../../../services/assessmentService";
import type { AssignmentDetail } from "../../../../types/assessment";
import type { CourseStatus } from "../../../../types/course";
import { ConfirmModal } from "../../components/ConfirmModal";
import { MmButton } from "../../components/MmButton";
import { MmCard } from "../../components/MmCard";
import { RoleBadge } from "../../components/RoleBadge";
import { CourseWorkspaceLayout } from "../../layouts/CourseWorkspaceLayout";
import { AssignmentFormModal } from "../assessment/AssignmentFormModal";
import { CreateQuizMatrixModal } from "../examination/CreateQuizMatrixModal";
import { QuizAttemptReviewModal } from "../examination/QuizAttemptReviewModal";
import { QuizSecuritySettingsModal } from "../examination/QuizSecuritySettingsModal";
import { CloneTemplateModal } from "./CloneTemplateModal";
import { CourseAnnouncementsTab } from "./components/CourseAnnouncementsTab";
import { CourseAssignmentsHub } from "./components/CourseAssignmentsHub";
import { CourseLoSection } from "./components/CourseLoSection";
import { CourseSyllabusSection } from "./components/CourseSyllabusSection";
import { STATUS_CONFIRM_COPY, useCourseDetailData } from "./hooks/useCourseDetailData";
import { LoFormModal } from "./LoFormModal";
import { StudentDashboard } from "./StudentDashboard";
import { StudentRosterPage } from "./StudentRosterPage";
import { CourseMaterialsTab } from "../learning/CourseMaterialsTab";

const STATUS_BADGE: Record<CourseStatus, { label: string; className: string }> = {
  UNPUBLISHED: {
    label: "Bản nháp",
    className: "bg-mm-btn-secondary text-mm-text-secondary",
  },
  PUBLISHED: {
    label: "Đang mở",
    className: "bg-mm-success-bg text-mm-success",
  },
  ENROLLMENT_CLOSED: {
    label: "Đóng ghi danh",
    className: "bg-mm-warning-bg text-mm-warning",
  },
  ARCHIVED: {
    label: "Đã lưu trữ (Chỉ đọc)",
    className: "bg-mm-divider text-mm-text-muted",
  },
};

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
  const statusConfirmCopy = STATUS_CONFIRM_COPY;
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
    <CourseWorkspaceLayout course={course} activeSegment={activeTab === "announcements" ? "announcements" : activeTab === "materials" ? "materials" : activeTab === "assignments" ? "assignments" : activeTab === "roster" ? "roster" : "overview"}>
      {loading ? (
        <div className="space-y-4">
          <div className="h-10 w-64 animate-pulse rounded-mm-btn bg-mm-divider" />
          <div className="h-72 animate-pulse rounded-mm-card bg-mm-divider/60" />
        </div>
      ) : !course ? (
        <MmCard variant="standard" className="py-12 text-center">
          <p className="font-mm-ui text-base text-mm-text-secondary">
            Không tìm thấy môn học yêu cầu hoặc bạn không có quyền truy cập.
          </p>
          <Link to="/courses" className="mt-4 inline-block">
            <MmButton variant="secondary">
              <ArrowLeft className="h-4 w-4" />
              <span>Quay lại danh sách môn học</span>
            </MmButton>
          </Link>
        </MmCard>
      ) : (
        <div className="space-y-6">
          <div>
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-mm-tag bg-mm-divider px-2.5 py-0.5 font-mm-data text-xs font-medium text-mm-text-secondary">
                    {course.course_code} · {course.section_code}
                  </span>
                  <span className="font-mm-data text-xs text-mm-text-muted">
                    {course.semester} · {course.credits} tín chỉ
                  </span>
                  <RoleBadge role={course.my_role} />
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-0.5 font-mm-ui text-xs font-medium ${STATUS_BADGE[course.status].className}`}
                  >
                    {STATUS_BADGE[course.status].label}
                  </span>
                  {course.is_template && (
                    <span className="inline-flex items-center rounded-full bg-mm-dark px-3 py-0.5 font-mm-ui text-xs font-medium text-white">
                      Môn mẫu
                    </span>
                  )}
                </div>

              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canEdit && !course.is_template && (
                  <>
                    {course.status === "UNPUBLISHED" && (
                      <MmButton
                        variant="brand"
                        onClick={() => setPendingStatusTarget("PUBLISHED")}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Xuất bản môn học</span>
                      </MmButton>
                    )}
                    {course.status === "PUBLISHED" && (
                      <MmButton
                        variant="secondary"
                        onClick={() => setPendingStatusTarget("ENROLLMENT_CLOSED")}
                      >
                        <Lock className="h-4 w-4" />
                        <span>Đóng ghi danh</span>
                      </MmButton>
                    )}
                    {course.status === "ENROLLMENT_CLOSED" && (
                      <MmButton
                        variant="secondary"
                        onClick={() => setPendingStatusTarget("PUBLISHED")}
                      >
                        <Unlock className="h-4 w-4" />
                        <span>Mở lại ghi danh</span>
                      </MmButton>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {canEdit && course.status === "UNPUBLISHED" && (
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center">
              <div>
                <p className="font-semibold">Môn học đang ở trạng thái Nháp</p>
                <p className="text-xs text-amber-800">
                  Sinh viên chưa thể tham gia bằng mã lớp. Hãy bấm <strong>Xuất bản ngay</strong> để mở lớp cho sinh viên.
                </p>
              </div>
              <MmButton
                variant="brand"
                size="sm"
                onClick={() => setPendingStatusTarget("PUBLISHED")}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Xuất bản ngay</span>
              </MmButton>
            </div>
          )}

          {activeTab === "announcements" && (
            <CourseAnnouncementsTab courseId={course.id} isInstructor={isInstructor} />
          )}

          {activeTab === "overview" && (
            <>
              {course.my_role === "STUDENT" && <StudentDashboard key={course.id} courseId={course.id} />}
              <CourseSyllabusSection
                courseCode={course.course_code}
                name={name}
                credits={credits}
                syllabusHtml={syllabusHtml}
                canEdit={canEdit}
                savingSyllabus={savingSyllabus}
                onNameChange={setName}
                onCreditsChange={setCredits}
                onSyllabusChange={setSyllabusHtml}
                onOpenImportTemplate={() => setImportTplOpen(true)}
                onSubmit={(e) => void handleSaveSyllabus(e)}
              />
            </>
          )}

          {activeTab === "materials" && (
            <CourseMaterialsTab
              courseId={course.id}
              canEdit={canEdit}
              socraticRole={course.my_role}
              availableLos={course.learning_objectives}
            />
          )}

          {course && activeTab === "overview" && (
            <CourseLoSection
              learningObjectives={course.learning_objectives}
              canEdit={canEdit}
              reordering={reordering}
              onAddLo={() => { setEditingLo(null); setLoModalOpen(true); }}
              onMoveLo={(idx, dir) => void handleMoveLo(idx, dir)}
              onEditLo={(lo) => { setEditingLo(lo); setLoModalOpen(true); }}
              onDeleteLo={setDeletingLo}
            />
          )}

          {activeTab === "assignments" && (
            <CourseAssignmentsHub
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
          {activeTab === "roster" && (
            <StudentRosterPage
              courseIdProp={course.id}
              courseProp={course}
              embedded
              onCourseUpdated={(updated) => setCourse(updated)}
            />
          )}
        </div>
      )}

      {course && (
        <>
          <CloneTemplateModal
            open={importTplOpen}
            mode="import-into-course"
            targetCourseId={course.id}
            onClose={() => setImportTplOpen(false)}
            onImportedSyllabus={() => void loadCourse()}
          />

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
          <QuizSecuritySettingsModal open={Boolean(securityQuiz)} quiz={securityQuiz} onClose={() => setSecurityQuiz(null)} onUpdated={() => { setSecurityQuiz(null); void loadCourse(); }} />

          <QuizAttemptReviewModal
            open={Boolean(reviewingQuiz)}
            quiz={reviewingQuiz}
            onClose={() => setReviewingQuiz(null)}
          />
          <ConfirmModal
            open={Boolean(pendingStatusTarget)}
            title={
              pendingStatusTarget ? statusConfirmCopy[pendingStatusTarget].title : ""
            }
            description={
              pendingStatusTarget ? statusConfirmCopy[pendingStatusTarget].desc : ""
            }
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
