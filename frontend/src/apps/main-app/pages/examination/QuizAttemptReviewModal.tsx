/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React, { useCallback, useEffect, useState } from "react";
import { Eye, ShieldAlert, XCircle } from "lucide-react";
import { examinationService } from "../../../../services/examinationService";
import { ApiError } from "../../../../services/httpClient";
import type {
  AttemptReviewSummaryResponse,
  QuizSummaryResponse,
  ResultQuestionAnalysis,
} from "../../../../types/examination";
import { AlertTimelineDrawer } from "../../../../features/tv3/examination/components/AlertTimelineDrawer";
import type { StrictViolationEvent } from "../../../../features/tv3/examination/hooks/useStrictExamGuard";
import { MmButton } from "../../components/MmButton";
import { MmModal } from "../../components/MmModal";
import { showToast } from "../../components/Toast";

export interface QuizAttemptReviewModalProps {
  open: boolean;
  quiz: QuizSummaryResponse | null;
  onClose: () => void;
}

export const QuizAttemptReviewModal: React.FC<QuizAttemptReviewModalProps> = ({
  open,
  quiz,
  onClose,
}) => {
  const [attempts, setAttempts] = useState<AttemptReviewSummaryResponse[]>([]);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [timelineAttempt, setTimelineAttempt] = useState<AttemptReviewSummaryResponse | null>(null);
  const [gradingAttemptId, setGradingAttemptId] = useState<string | null>(null);
  const [essayQuestions, setEssayQuestions] = useState<ResultQuestionAnalysis[]>([]);
  const [essayScores, setEssayScores] = useState<Record<string, number>>({});

  const loadAttempts = useCallback(async () => {
    if (!open || !quiz) return;
    setLoading(true);
    try {
      const list = await examinationService.listQuizAttempts(quiz.id, flaggedOnly);
      setAttempts(list);
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể tải danh sách bài làm."
      );
    } finally {
      setLoading(false);
    }
  }, [open, quiz, flaggedOnly]);

  useEffect(() => {
    void loadAttempts();
  }, [loadAttempts]);

  const handleDecision = async (
    attempt: AttemptReviewSummaryResponse,
    decision: "ACCEPTED" | "INVALIDATED",
    scores: Record<string, number> = {}
  ) => {
    setSubmittingId(attempt.id);
    try {
      await examinationService.finalizeAttemptReview(attempt.id, {
        review_decision: decision,
        essay_scores: scores,
        instructor_note:
          decision === "INVALIDATED"
            ? "Hủy kết quả do vi phạm quy chế phòng thi."
            : "Đã đối soát nhật ký giám sát và chấp nhận kết quả.",
      });
      showToast(
        "success",
        decision === "ACCEPTED"
          ? `Đã phê duyệt bài làm của ${attempt.student_name}.`
          : `Đã hủy kết quả bài làm của ${attempt.student_name}.`
      );
      await loadAttempts();
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể lưu phán quyết."
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const openEssayGrading = async (attempt: AttemptReviewSummaryResponse) => {
    setSubmittingId(attempt.id);
    try {
      const result = await examinationService.getAttemptResult(attempt.id);
      const essays = result.questions.filter((question) => question.question_type === "ESSAY");
      setEssayQuestions(essays);
      setEssayScores(Object.fromEntries(essays.map((question) => [
        question.attempt_question_id,
        Number(question.earned_points ?? 0),
      ])));
      setGradingAttemptId(attempt.id);
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể tải bài tự luận.");
    } finally {
      setSubmittingId(null);
    }
  };

  const toViolations = (rawLogs: Array<Record<string, unknown>>): StrictViolationEvent[] =>
    rawLogs.map((item, idx) => ({
      id: String(item.id || `v-${idx}`),
      type: String(item.type || item.violation_type || "TAB_SWITCH") as StrictViolationEvent["type"],
      timestamp: String(item.timestamp || item.recorded_at || new Date().toISOString()),
      strikeNumber: Number(item.strike_number ?? item.strikeNumber ?? idx + 1),
      message: String(item.message || item.detail || "Cảnh báo vi phạm quy chế phòng thi."),
    }));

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
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {a.status !== "FINALIZED" && (
                      <MmButton
                        variant="secondary"
                        size="sm"
                        loading={submittingId === a.id}
                        onClick={() => void openEssayGrading(a)}
                      >
                        Chấm tự luận
                      </MmButton>
                    )}
                    <MmButton
                      variant="secondary"
                      size="sm"
                      onClick={() => setTimelineAttempt(a)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Alert Timeline ({(a.violation_logs ?? []).length})</span>
                    </MmButton>
                    {a.is_flagged && a.status !== "FINALIZED" && <MmButton
                      variant="danger"
                      size="sm"
                      loading={submittingId === a.id}
                      onClick={() => void handleDecision(a, "INVALIDATED")}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Hủy bài</span>
                    </MmButton>}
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
                              step="0.1"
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

      <AlertTimelineDrawer
        isOpen={Boolean(timelineAttempt)}
        onClose={() => setTimelineAttempt(null)}
        violations={timelineAttempt ? toViolations(timelineAttempt.violation_logs ?? []) : []}
        studentName={timelineAttempt?.student_name ?? undefined}
      />
    </>
  );
};
