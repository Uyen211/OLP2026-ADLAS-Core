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
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  BookMarked,
  ClipboardCheck,
  Clock,
  FileCheck2,
  KeyRound,
  Play,
  Plus,
} from "lucide-react";
import { ConfirmModal } from "../../components/ConfirmModal";
import { MmButton } from "../../components/MmButton";
import { MmCard } from "../../components/MmCard";
import { PillTabs, type PillTabItem } from "../../components/PillTabs";
import { StudentLayout } from "../../layouts/StudentLayout";
import { TeacherLayout } from "../../layouts/TeacherLayout";
import { QuestionBankTab } from "./components/QuestionBankTab";
import { QuizListTab } from "./components/QuizListTab";
import { RegradeInboxTab } from "./components/RegradeInboxTab";
import { CreateQuizMatrixModal } from "./CreateQuizMatrixModal";
import {
  formatDateTime,
  getLastSubmissionStorageKey,
  GRADE_RELEASE_LABELS,
  QUIZ_STATUS_META,
} from "./examHelpers";
import { type ManagementTab, useExamManagement } from "./hooks/useExamManagement";
import { QuestionFormModal } from "./QuestionFormModal";
import { QuizAttemptReviewModal } from "./QuizAttemptReviewModal";
import { QuizSecuritySettingsModal } from "./QuizSecuritySettingsModal";
import { RegradeReviewModal } from "./RegradeReviewModal";

export const ExamManagementPage: React.FC = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const em = useExamManagement(courseId);
  const {
    course, loading, activeTab, setActiveTab, banks, questions, quizzes, filterBankId,
    questionModalOpen, setQuestionModalOpen, editingQuestion, setEditingQuestion,
    deletingQuestion, setDeletingQuestion, deletingQuestionLoading, deletingBank, setDeletingBank,
    deletingBankLoading, createQuizOpen, setCreateQuizOpen, settingsQuiz, setSettingsQuiz,
    reviewingAttemptsQuiz, setReviewingAttemptsQuiz, regrades, reviewingRegrade, setReviewingRegrade,
    isInstructor, loadInstructorData, loadRegrades, handleDeleteBank, handleDeleteQuestion,
  } = em;
  const Layout = isInstructor ? TeacherLayout : StudentLayout;

  const tabs: PillTabItem<ManagementTab>[] = [
    {
      value: "bank",
      label: "Ngân hàng câu hỏi",
      count: questions.length,
      icon: <BookMarked className="h-4 w-4" />,
    },
    {
      value: "quizzes",
      label: "Kỳ thi & Phòng thi",
      count: quizzes.length,
      icon: <ClipboardCheck className="h-4 w-4" />,
    },
    {
      value: "regrades",
      label: "Đơn phúc khảo",
      count: regrades.filter((r) => r.status === "PENDING").length || undefined,
      icon: <FileCheck2 className="h-4 w-4" />,
    },
  ];

  return (
    <Layout>
      {loading ? (
        <div className="space-y-4">
          <div className="h-10 w-72 animate-pulse rounded-mm-btn bg-mm-divider" />
          <div className="h-64 animate-pulse rounded-mm-card bg-mm-divider/60" />
        </div>
      ) : !course ? (
        <MmCard variant="standard" className="py-12 text-center">
          <p className="font-mm-ui text-base text-mm-text-secondary">
            Không tìm thấy môn học hoặc bạn không có quyền truy cập.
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
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="font-mm-data text-xs text-mm-text-muted">
                  {course.course_code} · {course.section_code} · {course.semester}
                </p>
                <h1 className="mt-1 font-mm-display text-[30px] font-semibold tracking-tight text-mm-heading">
                  Ngân hàng đề & Khảo thí
                </h1>
              </div>

              {isInstructor && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <MmButton
                    variant="secondary"
                    onClick={() => {
                      setEditingQuestion(null);
                      setQuestionModalOpen(true);
                    }}
                    disabled={banks.length === 0}
                  >
                    <Plus className="h-4 w-4" />
                    <span>Soạn câu hỏi</span>
                  </MmButton>
                  <MmButton
                    variant="brand"
                    onClick={() => setCreateQuizOpen(true)}
                    disabled={banks.length === 0}
                  >
                    <ClipboardCheck className="h-4 w-4" />
                    <span>Tạo đề theo ma trận</span>
                  </MmButton>
                </div>
              )}
            </div>
          </div>

          {isInstructor ? (
            <>
              <PillTabs items={tabs} value={activeTab} onChange={setActiveTab} />

              {activeTab === "bank" && <QuestionBankTab courseId={courseId} em={em} />}
              {activeTab === "quizzes" && <QuizListTab em={em} />}
              {activeTab === "regrades" && <RegradeInboxTab em={em} />}
            </>
          ) : (
            <div className="space-y-4">
              {quizzes.length === 0 ? (
                <MmCard variant="standard" className="py-12 text-center">
                  <ClipboardCheck className="mx-auto mb-3 h-10 w-10 text-mm-text-muted" />
                  <p className="font-mm-ui text-base text-mm-heading">
                    Hiện chưa có kỳ thi nào được xuất bản trong môn học này.
                  </p>
                </MmCard>
              ) : (
                quizzes.map((quiz) => {
                  const statusMeta = QUIZ_STATUS_META[quiz.status];
                  const savedSubId = localStorage.getItem(
                    getLastSubmissionStorageKey(quiz.id)
                  );
                  const resolvedSubId = quiz.latest_submission_id || savedSubId;
                  const usedAttempts = quiz.used_attempts ?? 0;
                  const outOfAttempts = quiz.max_attempts > 0 && usedAttempts >= quiz.max_attempts;
                  return (
                    <MmCard
                      key={quiz.id}
                      variant="standard"
                      radius="card"
                      padding="lg"
                    >
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full px-3 py-0.5 font-mm-ui text-xs font-medium ${statusMeta.className}`}
                            >
                              {statusMeta.label}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-mm-tag bg-mm-divider px-2.5 py-0.5 font-mm-data text-xs text-mm-text-secondary">
                              <Clock className="h-3.5 w-3.5" />
                              {quiz.time_limit_mins} phút · {quiz.question_count} câu
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-mm-tag bg-mm-divider px-2.5 py-0.5 font-mm-data text-xs text-mm-text-secondary">
                              Lượt làm: {usedAttempts}/{quiz.max_attempts}
                            </span>
                            {quiz.latest_score != null && (
                              <span className="inline-flex items-center gap-1 rounded-mm-tag bg-emerald-50 px-2.5 py-0.5 font-mm-data text-xs font-semibold text-emerald-700">
                                Điểm: {quiz.latest_score}
                              </span>
                            )}
                            {quiz.regrade_status && (
                              <span className="inline-flex items-center gap-1 rounded-mm-tag bg-sky-50 px-2.5 py-0.5 font-mm-ui text-xs font-medium text-sky-800">
                                Phúc khảo: {quiz.regrade_status}
                              </span>
                            )}
                            {quiz.has_passcode && (
                              <span className="inline-flex items-center gap-1 rounded-mm-tag bg-mm-warning-bg px-2.5 py-0.5 font-mm-ui text-xs text-mm-warning">
                                <KeyRound className="h-3.5 w-3.5" />
                                Yêu cầu Passcode
                              </span>
                            )}
                          </div>

                          <h2 className="font-mm-mid text-xl font-medium text-mm-heading">
                            {quiz.title}
                          </h2>

                          <p className="font-mm-ui text-xs text-mm-text-secondary">
                            Khung giờ mở đề: {formatDateTime(quiz.available_from)} —{" "}
                            {formatDateTime(quiz.available_until)} · Công bố điểm: {GRADE_RELEASE_LABELS[quiz.grade_release_policy]}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <MmButton
                            variant="secondary"
                            onClick={() =>
                              navigate(
                                resolvedSubId
                                  ? `/courses/${course.id}/exams/${quiz.id}/result?submissionId=${resolvedSubId}`
                                  : `/courses/${course.id}/exams/${quiz.id}/result`
                              )
                            }
                          >
                            <Award className="h-4 w-4" />
                            <span>Xem kết quả</span>
                          </MmButton>
                          <MmButton
                            variant="brand"
                            disabled={outOfAttempts}
                            onClick={() =>
                              navigate(`/courses/${course.id}/exams/${quiz.id}/take`)
                            }
                          >
                            <Play className="h-4 w-4" />
                            <span>{outOfAttempts ? "Đã hết lượt" : "Vào phòng thi"}</span>
                          </MmButton>
                        </div>
                      </div>
                    </MmCard>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {course && isInstructor && (
        <>
          <QuestionFormModal
            open={questionModalOpen}
            courseId={course.id}
            banks={banks}
            learningObjectives={course.learning_objectives}
            editingQuestion={editingQuestion}
            defaultBankId={filterBankId || undefined}
            onClose={() => {
              setQuestionModalOpen(false);
              setEditingQuestion(null);
            }}
            onSaved={() => void loadInstructorData()}
          />

          <CreateQuizMatrixModal
            open={createQuizOpen}
            courseId={course.id}
            banks={banks}
            questions={questions}
            learningObjectives={course.learning_objectives}
            onClose={() => setCreateQuizOpen(false)}
            onCreated={() => void loadInstructorData()}
          />

          <QuizSecuritySettingsModal
            open={Boolean(settingsQuiz)}
            quiz={settingsQuiz}
            onClose={() => setSettingsQuiz(null)}
            onUpdated={() => void loadInstructorData()}
          />

          <QuizAttemptReviewModal
            open={Boolean(reviewingAttemptsQuiz)}
            quiz={reviewingAttemptsQuiz}
            onClose={() => setReviewingAttemptsQuiz(null)}
          />

          <RegradeReviewModal
            open={Boolean(reviewingRegrade)}
            regrade={reviewingRegrade}
            onClose={() => setReviewingRegrade(null)}
            onReviewed={() => void loadRegrades()}
          />

          <ConfirmModal
            open={Boolean(deletingQuestion)}
            title="Xóa câu hỏi khỏi ngân hàng?"
            description="Nếu câu hỏi đã từng được chụp Snapshot vào đề thi, hệ thống sẽ thực hiện xóa mềm để bảo toàn lịch sử đề thi (BR-EXAM-01)."
            confirmLabel="Xác nhận xóa"
            danger
            loading={deletingQuestionLoading}
            onConfirm={handleDeleteQuestion}
            onCancel={() => setDeletingQuestion(null)}
          />

          <ConfirmModal
            open={Boolean(deletingBank)}
            title={`Xóa danh mục "${deletingBank?.category_name ?? ""}"?`}
            description="Chỉ có thể xóa danh mục khi không còn câu hỏi hoạt động bên trong."
            confirmLabel="Xóa danh mục"
            danger
            loading={deletingBankLoading}
            onConfirm={handleDeleteBank}
            onCancel={() => setDeletingBank(null)}
          />
        </>
      )}
    </Layout>
  );
};
