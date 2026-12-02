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

/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track */
/* SPDX-License-Identifier: MIT */

import { useCallback, useEffect, useState } from "react";
import { examinationService } from "../../../../../services/examinationService";
import { ApiError } from "../../../../../services/httpClient";
import type { AttemptResultResponse, AttemptReviewSummaryResponse, QuizSummaryResponse, ResultQuestionAnalysis } from "../../../../../types/examination";
import type { StrictViolationEvent } from "./useStrictExamGuard";
import { showToast } from "../../../components/Toast";

export function useQuizAttemptReview(open: boolean, quiz: QuizSummaryResponse | null) {
  const [attempts, setAttempts] = useState<AttemptReviewSummaryResponse[]>([]);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [timelineAttempt, setTimelineAttempt] = useState<AttemptReviewSummaryResponse | null>(null);
  const [gradingAttemptId, setGradingAttemptId] = useState<string | null>(null);
  const [essayQuestions, setEssayQuestions] = useState<ResultQuestionAnalysis[]>([]);
  const [essayScores, setEssayScores] = useState<Record<string, number>>({});
  const [manualAttempt, setManualAttempt] = useState<AttemptReviewSummaryResponse | null>(null);
  const [manualAttemptDetail, setManualAttemptDetail] = useState<AttemptResultResponse | null>(null);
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
      setAttempts(await examinationService.listQuizAttempts(quiz.id, flaggedOnly));
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể tải danh sách bài làm.");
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
        instructor_note: decision === "INVALIDATED"
          ? "Hủy kết quả do vi phạm quy chế phòng thi."
          : "Đã đối soát nhật ký giám sát và chấp nhận kết quả.",
      });
      showToast("success", decision === "ACCEPTED"
        ? `Đã phê duyệt bài làm của ${attempt.student_name}.`
        : `Đã hủy kết quả bài làm của ${attempt.student_name}.`);
      await loadAttempts();
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể lưu phán quyết.");
    } finally {
      setSubmittingId(null);
    }
  };

  const openEssayGrading = async (attempt: AttemptReviewSummaryResponse) => {
    setSubmittingId(attempt.id);
    try {
      const result = await examinationService.getAttemptResult(attempt.id);
      const essays = result.questions.filter((q) => q.question_type === "ESSAY");
      setEssayQuestions(essays);
      setEssayScores(Object.fromEntries(essays.map((q) => [q.attempt_question_id, Number(q.earned_points ?? 0)])));
      setGradingAttemptId(attempt.id);
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể tải bài tự luận.");
    } finally {
      setSubmittingId(null);
    }
  };

  const openManualAdjustment = (attempt: AttemptReviewSummaryResponse) => {
    setManualAttempt(attempt);
    setManualAttemptDetail(null);
    setManualScore(String(attempt.final_score ?? attempt.auto_score ?? 0));
    setManualReason("");
    setManualFeedback("");
    void examinationService.getAttemptResult(attempt.id).then((res) => setManualAttemptDetail(res)).catch(() => {});
  };

  const submitManualAdjustment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!manualAttempt) return;
    const score = Number(manualScore);
    if (!Number.isFinite(score) || score < 0 || score > 10) {
      showToast("error", "Điểm phải nằm trong khoảng từ 0 đến 10.");
      return;
    }
    setSavingManual(true);
    try {
      const result = await examinationService.manuallyAdjustScore(manualAttempt.id, {
        new_score: score, reason: manualReason.trim(), feedback: manualFeedback.trim() || null,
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

  return {
    attempts, flaggedOnly, setFlaggedOnly, loading, submittingId, timelineAttempt, setTimelineAttempt,
    gradingAttemptId, setGradingAttemptId, essayQuestions, essayScores, setEssayScores,
    manualAttempt, setManualAttempt, manualAttemptDetail, manualScore, setManualScore, manualReason, setManualReason,
    manualFeedback, setManualFeedback, savingManual, stopAttempt, setStopAttempt, stopReason,
    setStopReason, stoppingAttempt, handleDecision, openEssayGrading, openManualAdjustment,
    submitManualAdjustment, submitForceStop, toViolations, loadAttempts,
  };
}
