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

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React from "react";
import { CheckCircle2, Eye, ShieldAlert, XCircle } from "lucide-react";
import type { QuizSummaryResponse } from "../../../../types/examination";
import { AlertTimelineDrawer } from "./components/AlertTimelineDrawer";
import { MmButton } from "../../components/MmButton";
import { MmModal } from "../../components/MmModal";
import { ForceStopAttemptModal, ManualScoreModal } from "./components/QuizAttemptModals";
import { useQuizAttemptReview } from "./hooks/useQuizAttemptReview";

export interface QuizAttemptReviewModalProps {
  open: boolean;
  quiz: QuizSummaryResponse | null;
  onClose: () => void;
}

export const QuizAttemptReviewModal: React.FC<QuizAttemptReviewModalProps> = ({
  open, quiz, onClose,
}) => {
  const {
    attempts, flaggedOnly, setFlaggedOnly, loading, submittingId, timelineAttempt, setTimelineAttempt,
    gradingAttemptId, setGradingAttemptId, essayQuestions, essayScores, setEssayScores,
    manualAttempt, setManualAttempt, manualAttemptDetail, manualScore, setManualScore, manualReason, setManualReason,
    manualFeedback, setManualFeedback, savingManual, stopAttempt, setStopAttempt, stopReason,
    setStopReason, stoppingAttempt, handleDecision, openEssayGrading, openManualAdjustment,
    submitManualAdjustment, submitForceStop, toViolations,
  } = useQuizAttemptReview(open, quiz);

  return (
    <>
      <MmModal
        open={open}
        title={`Giám sát & Phán quyết Bài thi: ${quiz?.title ?? ""}`}
        subtitle="Mặc định mọi bài thi đều hợp lệ — chỉ bấm Hủy bài đối với trường hợp vi phạm quy chế"
        maxWidthClass="max-w-4xl"
        onClose={onClose}
        footer={
          <MmButton variant="secondary" onClick={onClose}>
            Đóng
          </MmButton>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-mm-heading">
              <input
                type="checkbox"
                checked={flaggedOnly}
                onChange={(e) => setFlaggedOnly(e.target.checked)}
                className="h-4 w-4 rounded border-mm-border"
              />
              <span>Chỉ hiển thị bài có cảnh báo vi phạm</span>
            </label>
            <span className="font-mm-data text-xs text-mm-text-secondary">
              Tổng số bài: {attempts.length}
            </span>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-mm-text-secondary">
              Đang tải danh sách bài thi...
            </div>
          ) : attempts.length === 0 ? (
            <div className="rounded-mm-panel border border-mm-border bg-mm-bg py-10 text-center text-sm text-mm-text-secondary">
              Chưa có bài làm nào phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            <div className="divide-y divide-mm-divider rounded-mm-panel border border-mm-border bg-white">
              {attempts.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mm-ui text-sm font-semibold text-mm-heading">
                        {a.student_name}
                      </span>
                      {a.is_flagged && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-mm-danger-bg px-2 py-0.5 text-[11px] font-bold text-mm-danger">
                          <ShieldAlert className="h-3 w-3" />
                          Cảnh báo ({a.strike_count} lần)
                        </span>
                      )}
                      {a.review_decision && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            a.review_decision === "ACCEPTED"
                              ? "bg-mm-success-bg text-mm-success"
                              : "bg-mm-danger-bg text-mm-danger"
                          }`}
                        >
                          {a.review_decision === "INVALIDATED" ? "Đã hủy bài" : "Hợp lệ"}
                        </span>
                      )}
                    </div>
                    <p className="font-mm-ui text-xs text-mm-text-secondary">
                      {a.student_email} | Lần {a.attempt_number} | Trạng thái: {a.status ?? "SUBMITTED"} | Điểm:{" "}
                      <strong className="font-mm-data text-mm-heading">
                        {a.final_score ?? a.auto_score ?? "—"}
                      </strong>
                    </p>
                    {a.activity_timeline?.length ? (
                      <p className="text-[11px] text-mm-text-secondary">
                        Nhật ký phiên: {a.activity_timeline.map((event) => `${event.sequence_no}. ${event.event_type}`).join(" · ")}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {a.status === "IN_PROGRESS" && (
                      <MmButton variant="danger" size="sm" onClick={() => { setStopAttempt(a); setStopReason(""); }}>
                        Dừng phiên thi
                      </MmButton>
                    )}
                    {quiz?.has_essay && a.status !== "IN_PROGRESS" && a.status !== "FINALIZED" && (
                      <MmButton
                        variant="secondary"
                        size="sm"
                        loading={submittingId === a.id}
                        onClick={() => void openEssayGrading(a)}
                      >
                        Chấm tự luận
                      </MmButton>
                    )}
                    {a.status !== "IN_PROGRESS" && (a.final_score != null || a.auto_score != null) && (
                      <MmButton variant="secondary" size="sm" onClick={() => openManualAdjustment(a)}>
                        Điều chỉnh điểm
                      </MmButton>
                    )}
                    <MmButton
                      variant="secondary"
                      size="sm"
                      onClick={() => setTimelineAttempt(a)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Nhật ký vi phạm ({(a.violation_logs ?? []).length})</span>
                    </MmButton>
                    {a.is_flagged && a.status !== "FINALIZED" && (
                      <>
                        <MmButton
                          variant="primary"
                          size="sm"
                          loading={submittingId === a.id}
                          onClick={() => void handleDecision(a, "ACCEPTED")}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Chấp nhận bài hợp lệ</span>
                        </MmButton>
                        <MmButton
                          variant="danger"
                          size="sm"
                          loading={submittingId === a.id}
                          onClick={() => void handleDecision(a, "INVALIDATED")}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Hủy bài</span>
                        </MmButton>
                      </>
                    )}
                  </div>
                  {gradingAttemptId === a.id && (
                    <div className="basis-full space-y-4 rounded-mm-panel border border-mm-border bg-mm-bg p-4">
                      {essayQuestions.length === 0 ? (
                        <p className="text-sm text-mm-text-secondary">Bài thi không có câu tự luận cần chấm.</p>
                      ) : essayQuestions.map((question) => (
                        <div key={question.attempt_question_id} className="space-y-2">
                          <div className="flex justify-between gap-4 text-sm font-semibold text-mm-heading">
                            <span>{question.question_order}. {question.question_text}</span>
                            <span className="shrink-0 font-mm-data">Tối đa {question.default_points}</span>
                          </div>
                          <div className="whitespace-pre-wrap rounded border border-mm-border bg-white p-3 text-sm text-mm-body">
                            {question.essay_answer || "(Sinh viên để trống câu trả lời)"}
                          </div>
                          <label className="flex items-center gap-2 text-sm text-mm-heading">
                            Điểm đạt được
                            <input
                              type="number"
                              min={0}
                              max={Number(question.default_points)}
                              step="0.01"
                              value={essayScores[question.attempt_question_id] ?? 0}
                              onChange={(event) => setEssayScores((current) => ({
                                ...current,
                                [question.attempt_question_id]: Number(event.target.value),
                              }))}
                              className="w-24 rounded border border-mm-border px-2 py-1 font-mm-data"
                            />
                          </label>
                        </div>
                      ))}
                      <div className="flex justify-end gap-2">
                        <MmButton variant="secondary" size="sm" onClick={() => setGradingAttemptId(null)}>Đóng</MmButton>
                        {essayQuestions.length > 0 && (
                          <MmButton
                            size="sm"
                            loading={submittingId === a.id}
                            onClick={() => void handleDecision(a, "ACCEPTED", essayScores)}
                          >
                            Lưu điểm tự luận
                          </MmButton>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </MmModal>

      <ManualScoreModal
        attempt={manualAttempt}
        attemptDetail={manualAttemptDetail}
        quizTitle={quiz?.title}
        score={manualScore}
        setScore={setManualScore}
        reason={manualReason}
        setReason={setManualReason}
        feedback={manualFeedback}
        setFeedback={setManualFeedback}
        saving={savingManual}
        onClose={() => setManualAttempt(null)}
        onSubmit={(event) => void submitManualAdjustment(event)}
      />

      <ForceStopAttemptModal
        attempt={stopAttempt}
        quizTitle={quiz?.title}
        reason={stopReason}
        setReason={setStopReason}
        stopping={stoppingAttempt}
        onClose={() => setStopAttempt(null)}
        onSubmit={(event) => void submitForceStop(event)}
      />

      <AlertTimelineDrawer
        isOpen={Boolean(timelineAttempt)}
        onClose={() => setTimelineAttempt(null)}
        violations={timelineAttempt ? toViolations(timelineAttempt.violation_logs ?? []) : []}
        studentName={timelineAttempt?.student_name ?? undefined}
      />
    </>
  );
};
