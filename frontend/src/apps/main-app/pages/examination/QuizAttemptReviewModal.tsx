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
  const [manualAttempt, setManualAttempt] = useState<AttemptReviewSummaryResponse | null>(null);
  const [manualScore, setManualScore] = useState("");
  const [manualReason, setManualReason] = useState("");
  const [manualFeedback, setManualFeedback] = useState("");
  const [savingManual, setSavingManual] = useState(false);
  const [stopAttempt, setStopAttempt] = useState<AttemptReviewSummaryResponse | null>(null);
  const [stopReason, setStopReason] = useState("");
  const [stoppingAttempt, setStoppingAttempt] = useState(false);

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

  const openManualAdjustment = (attempt: AttemptReviewSummaryResponse) => {
    setManualAttempt(attempt);
    setManualScore(String(attempt.final_score ?? attempt.auto_score ?? 0));
    setManualReason("");
    setManualFeedback("");
  };

  const submitManualAdjustment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!manualAttempt) return;
    const score = Number(manualScore);
    if (!Number.isFinite(score) || score < 0 || score > 10 || manualReason.trim().length < 30) return;
    setSavingManual(true);
    try {
      const result = await examinationService.manuallyAdjustScore(manualAttempt.id, {
        new_score: score,
        reason: manualReason.trim(),
        feedback: manualFeedback.trim() || null,
      });
      showToast("success", `Đã ghi nhận điều chỉnh điểm riêng cho ${manualAttempt.student_name}.`);
      setAttempts((rows) => rows.map((row) => row.id === result.quiz_submission_id ? { ...row, final_score: result.new_score } : row));
      setManualAttempt(null);
      await loadAttempts();
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể điều chỉnh điểm bài thi.");
    } finally {
      setSavingManual(false);
    }
  };

  const submitForceStop = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!stopAttempt || stopReason.trim().length < 10) return;
    setStoppingAttempt(true);
    try {
      await examinationService.forceStopAttempt(stopAttempt.id, stopReason.trim());
      showToast("success", `Đã dừng phiên thi của ${stopAttempt.student_name}; điểm lấy từ lần lưu gần nhất.`);
      setStopAttempt(null);
      setStopReason("");
      await loadAttempts();
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể dừng phiên thi.");
    } finally {
      setStoppingAttempt(false);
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

      <MmModal
        open={Boolean(manualAttempt)}
        title="Điều chỉnh điểm thủ công"
        subtitle={manualAttempt ? `${manualAttempt.student_name} · ${quiz?.title}` : undefined}
        onClose={() => { if (!savingManual) setManualAttempt(null); }}
        closeOnBackdrop={false}
        footer={<><MmButton variant="secondary" disabled={savingManual} onClick={() => setManualAttempt(null)}>Hủy</MmButton><MmButton variant="primary" loading={savingManual} disabled={!manualReason.trim() || manualReason.trim().length < 30} onClick={() => (document.getElementById("manual-score-adjustment-form") as HTMLFormElement | null)?.requestSubmit()}>Lưu điều chỉnh</MmButton></>}
      >
        <form id="manual-score-adjustment-form" onSubmit={(event) => void submitManualAdjustment(event)} className="space-y-4">
          <label className="block text-sm font-semibold text-mm-heading">Điểm mới / 10<input type="number" min="0" max="10" step="0.1" value={manualScore} onChange={(event) => setManualScore(event.target.value)} className="mt-1 min-h-11 w-full rounded border border-mm-border px-3 font-mm-data" /></label>
          <label className="block text-sm font-semibold text-mm-heading">Lý do bắt buộc (ít nhất 30 ký tự)<textarea required minLength={30} maxLength={4000} rows={4} value={manualReason} onChange={(event) => setManualReason(event.target.value)} className="mt-1 w-full rounded border border-mm-border p-3 font-normal" /></label>
          <label className="block text-sm font-semibold text-mm-heading">Phản hồi gửi sinh viên (không bắt buộc)<textarea maxLength={1000} rows={3} value={manualFeedback} onChange={(event) => setManualFeedback(event.target.value)} className="mt-1 w-full rounded border border-mm-border p-3 font-normal" /></label>
          <p className="rounded border border-blue-200 bg-blue-50 p-3 text-xs leading-relaxed text-blue-900">Điều chỉnh này chỉ áp dụng cho bài thi đang chọn, lưu thành lịch sử riêng và không tạo đơn phúc khảo hay thay đổi đáp án của bài thi khác.</p>
        </form>
      </MmModal>

      <MmModal
        open={Boolean(stopAttempt)}
        title="Dừng phiên thi"
        subtitle={stopAttempt ? `${stopAttempt.student_name} · ${quiz?.title}` : undefined}
        closeOnBackdrop={false}
        onClose={() => { if (!stoppingAttempt) setStopAttempt(null); }}
        footer={<><MmButton variant="secondary" disabled={stoppingAttempt} onClick={() => setStopAttempt(null)}>Quay lại</MmButton><MmButton variant="danger" loading={stoppingAttempt} disabled={stopReason.trim().length < 10} onClick={() => (document.getElementById("force-stop-attempt-form") as HTMLFormElement | null)?.requestSubmit()}>Dừng phiên và chấm lần lưu cuối</MmButton></>}
      >
        <form id="force-stop-attempt-form" onSubmit={(event) => void submitForceStop(event)} className="space-y-3">
          <p className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">Máy chủ sẽ khóa attempt, giữ câu trả lời đã lưu gần nhất và tính điểm từ dữ liệu đó. Sinh viên không thể tiếp tục phiên sau thao tác này.</p>
          <label className="block text-sm font-semibold text-mm-heading">Lý do dừng (ít nhất 10 ký tự)<textarea required minLength={10} maxLength={2000} rows={4} value={stopReason} onChange={(event) => setStopReason(event.target.value)} className="mt-1 w-full rounded border border-mm-border p-3 font-normal" /></label>
        </form>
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
