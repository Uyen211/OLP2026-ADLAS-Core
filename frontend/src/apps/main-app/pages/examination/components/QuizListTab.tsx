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
import { Link } from "react-router-dom";
import { Award, BarChart3, ClipboardCheck, Clock, KeyRound, Plus, Send, Settings, ShieldCheck } from "lucide-react";
import { MmButton } from "../../../components/MmButton";
import { MmCard } from "../../../components/MmCard";
import { formatDateTime, GRADE_RELEASE_LABELS, QUIZ_STATUS_META, SECURITY_MODE_LABELS } from "../examHelpers";
import type { ExamManagementState } from "../hooks/useExamManagement";

export const QuizListTab: React.FC<{ em: ExamManagementState }> = ({ em }) => {
  const {
    banks, quizzes, setCreateQuizOpen, setSettingsQuiz,
    publishingQuizId, publishingGradesId, handlePublishQuiz, handlePublishGrades,
  } = em;
  return (                <div className="space-y-4">
                  {quizzes.length === 0 ? (
                    <MmCard variant="standard" className="py-12 text-center">
                      <ClipboardCheck className="mx-auto mb-3 h-10 w-10 text-mm-text-muted" />
                      <p className="font-mm-ui text-base text-mm-heading">
                        Chưa có kỳ thi nào trong môn học này
                      </p>
                      <p className="mt-1 font-mm-ui text-sm text-mm-text-secondary">
                        Tạo đề thi từ ngân hàng câu hỏi (bốc ngẫu nhiên và cố định nội dung) để bắt đầu tổ chức kiểm tra.
                      </p>
                      <div className="mt-4">
                        <MmButton
                          variant="brand"
                          disabled={banks.length === 0}
                          onClick={() => setCreateQuizOpen(true)}
                        >
                          <Plus className="h-4 w-4" />
                          <span>Tạo đề thi đầu tiên</span>
                        </MmButton>
                      </div>
                    </MmCard>
                  ) : (
                    quizzes.map((quiz) => {
                      const statusMeta = QUIZ_STATUS_META[quiz.status];
                      return (
                        <MmCard
                          key={quiz.id}
                          variant="standard"
                          radius="card"
                          padding="lg"
                        >
                          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                            <div className="space-y-2.5">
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
                                <span className="inline-flex items-center gap-1 rounded-mm-tag bg-mm-divider px-2.5 py-0.5 font-mm-ui text-xs text-mm-text-secondary">
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  {SECURITY_MODE_LABELS[quiz.security_mode]}
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-mm-tag bg-mm-divider px-2.5 py-0.5 font-mm-data text-xs text-mm-text-secondary">
                                  Đã làm: {quiz.attempted_students ?? 0}/{quiz.total_students ?? 0}
                                </span>
                                {(quiz.flagged_count ?? 0) > 0 && (
                                  <span className="inline-flex items-center gap-1 rounded-mm-tag bg-rose-50 px-2.5 py-0.5 font-mm-ui text-xs font-semibold text-rose-700">
                                    {quiz.flagged_count} lượt gắn cờ
                                  </span>
                                )}
                                {(quiz.pending_essay_count ?? 0) > 0 && (
                                  <span className="inline-flex items-center gap-1 rounded-mm-tag bg-amber-50 px-2.5 py-0.5 font-mm-ui text-xs font-semibold text-amber-800">
                                    {quiz.pending_essay_count} tự luận chờ chấm
                                  </span>
                                )}
                                {quiz.has_passcode && (
                                  <span className="inline-flex items-center gap-1 rounded-mm-tag bg-mm-warning-bg px-2.5 py-0.5 font-mm-mono text-xs text-mm-warning">
                                    <KeyRound className="h-3.5 w-3.5" />
                                    Mã phòng thi: {quiz.passcode ?? "Đã đặt"}
                                  </span>
                                )}
                              </div>

                              <h2 className="font-mm-mid text-xl font-medium text-mm-heading">
                                <Link to={`/courses/${quiz.course_id}/exams/${quiz.id}/dashboard`} className="hover:text-mm-blue-deep hover:underline">
                                  {quiz.title}
                                </Link>
                              </h2>

                              <div className="flex flex-wrap gap-x-6 gap-y-1 font-mm-ui text-xs text-mm-text-secondary">
                                <span>
                                  Mở đề: {formatDateTime(quiz.available_from)}
                                </span>
                                <span>
                                  Đóng đề: {formatDateTime(quiz.available_until)}
                                </span>
                                <span>
                                  Công bố điểm:{" "}
                                  {GRADE_RELEASE_LABELS[quiz.grade_release_policy]}
                                </span>
                                {quiz.late_entry_minutes > 0 && (
                                  <span>
                                    Cho vào muộn: {quiz.late_entry_minutes} phút ({quiz.late_entry_policy === "FULL_DURATION" ? "đủ thời lượng" : "co tới hạn vào muộn"})
                                  </span>
                                )}
                                {quiz.grades_published_at && (
                                  <span className="text-mm-success">
                                    Đã công bố điểm lúc:{" "}
                                    {formatDateTime(quiz.grades_published_at)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <MmButton
                                variant="secondary"
                                size="sm"
                                onClick={() => setSettingsQuiz(quiz)}
                              >
                                <Settings className="h-4 w-4" />
                                <span>Cấu hình phòng thi</span>
                              </MmButton>

                              <Link to={`/courses/${quiz.course_id}/exams/${quiz.id}/dashboard`}>
                                <MmButton variant="secondary" size="sm">
                                  <BarChart3 className="h-4 w-4" />
                                  <span>Thống kê đề thi</span>
                                </MmButton>
                              </Link>

                              {quiz.status !== "DRAFT" && (
                                <Link to={`/courses/${quiz.course_id}/exams/${quiz.id}/review`}>
                                  <MmButton variant="secondary" size="sm">
                                    <ShieldCheck className="h-4 w-4" />
                                    <span>Giám sát &amp; Phán quyết</span>
                                  </MmButton>
                                </Link>
                              )}

                              {quiz.status === "DRAFT" && (
                                <MmButton
                                  variant="brand"
                                  size="sm"
                                  loading={publishingQuizId === quiz.id}
                                  onClick={() => handlePublishQuiz(quiz)}
                                >
                                  <Send className="h-4 w-4" />
                                  <span>Xuất bản đề</span>
                                </MmButton>
                              )}

                              {quiz.status !== "DRAFT" &&
                                !quiz.grades_published_at && (
                                  <MmButton
                                    variant="primary"
                                    size="sm"
                                    loading={publishingGradesId === quiz.id}
                                    onClick={() => handlePublishGrades(quiz)}
                                  >
                                    <Award className="h-4 w-4" />
                                    <span>Công bố điểm</span>
                                  </MmButton>
                                )}
                            </div>
                          </div>
                        </MmCard>
                      );
                    })
                  )}
                </div>
  );
};
