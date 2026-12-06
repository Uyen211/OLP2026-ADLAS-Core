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

import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Eye, XCircle } from "lucide-react";
import { examinationService } from "../../../../services/examinationService";
import { ApiError } from "../../../../services/httpClient";
import type { AttemptResultResponse, AttemptReviewSummaryResponse, QuizDetailResponse } from "../../../../types/examination";
import { MmButton } from "../../components/MmButton";
import { MmCard } from "../../components/MmCard";
import { showToast } from "../../components/Toast";
import { TeacherLayout } from "../../layouts/TeacherLayout";
import { AlertTimelineDrawer } from "./components/AlertTimelineDrawer";
import { ExamEssayColumn, type EssayProposalItem } from "./components/ExamEssayColumn";
import { ForceStopAttemptModal } from "./components/QuizAttemptModals";
import { useQuizAttemptReview } from "./hooks/useQuizAttemptReview";

export const ExamGradingReviewPage: React.FC = () => {
  const { courseId = "", quizId = "" } = useParams<{ courseId: string; quizId: string }>();
  const [quiz, setQuiz] = useState<QuizDetailResponse | null>(null);
  const [selectedAttempt, setSelectedAttempt] = useState<AttemptReviewSummaryResponse | null>(null);
  const [attemptDetail, setAttemptDetail] = useState<AttemptResultResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [essayScores, setEssayScores] = useState<Record<string, number>>({});
  const [essayFeedbacks, setEssayFeedbacks] = useState<Record<string, string>>({});
  const [essayProposals, setEssayProposals] = useState<Record<string, EssayProposalItem>>({});
  const [proposingAi, setProposingAi] = useState(false);
  const [adjScore, setAdjScore] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [adjFeedback, setAdjFeedback] = useState("");
  const [savingAdj, setSavingAdj] = useState(false);

  useEffect(() => {
    if (!quizId) return;
    void examinationService.getQuizDetail(quizId).then(setQuiz).catch(() => {});
  }, [quizId]);

  const {
    attempts, flaggedOnly, setFlaggedOnly, loading, submittingId,
    timelineAttempt, setTimelineAttempt, stopAttempt, setStopAttempt,
    stopReason, setStopReason, stoppingAttempt, handleDecision,
    submitForceStop, toViolations, loadAttempts,
  } = useQuizAttemptReview(Boolean(quiz), quiz);

  useEffect(() => {
    if (attempts.length > 0 && (!selectedAttempt || !attempts.some((a) => a.id === selectedAttempt.id))) {
      setSelectedAttempt(attempts[0]);
    }
  }, [attempts, selectedAttempt]);

  useEffect(() => {
    if (!selectedAttempt) {
      setAttemptDetail(null);
      return;
    }
    setAdjScore(String(selectedAttempt.final_score ?? selectedAttempt.auto_score ?? 0));
    setAdjReason("");
    setAdjFeedback("");
    if (selectedAttempt.status === "IN_PROGRESS") {
      setAttemptDetail(null);
      return;
    }
    setLoadingDetail(true);
    setAdjScore(
      selectedAttempt.final_score != null
        ? String(selectedAttempt.final_score)
        : selectedAttempt.auto_score != null
          ? String(selectedAttempt.auto_score)
          : ""
    );
    setAdjReason("");
    setAdjFeedback("");
    void examinationService
      .getAttemptResult(selectedAttempt.id)
      .then((res) => {
        setAttemptDetail(res);
        const essays = res.questions.filter((q) => q.question_type === "ESSAY");
        const initialEssayScores = Object.fromEntries(essays.map((q) => [q.attempt_question_id, Number(q.earned_points ?? 0)]));
        setEssayScores(initialEssayScores);
        setEssayFeedbacks(Object.fromEntries(essays.map((q) => [q.attempt_question_id, q.instructor_feedback || ""])));
        setEssayProposals(
          Object.fromEntries(
            essays
              .filter((q) => q.ai_essay_proposal)
              .map((q) => [q.attempt_question_id, q.ai_essay_proposal!])
          )
        );
        if (selectedAttempt.final_score == null && res.questions.length > 0) {
          const totalMax = res.questions.reduce((sum, q) => sum + Number(q.default_points ?? 0), 0);
          const totalEarned = res.questions.reduce((sum, q) => {
            const pts = q.question_type === "ESSAY"
              ? (initialEssayScores[q.attempt_question_id] ?? Number(q.earned_points ?? 0))
              : Number(q.earned_points ?? 0);
            return sum + pts;
          }, 0);
          const score10 = totalMax > 0 ? Math.round(((totalEarned / totalMax) * 10) * 100) / 100 : 0;
          setAdjScore(score10.toFixed(2));
        }
      })
      .catch(() => setAttemptDetail(null))
      .finally(() => setLoadingDetail(false));
  }, [selectedAttempt]);

  useEffect(() => {
    if (!attemptDetail || !selectedAttempt || selectedAttempt.final_score != null || attemptDetail.questions.length === 0) {
      return;
    }
    const totalMax = attemptDetail.questions.reduce((sum, q) => sum + Number(q.default_points ?? 0), 0);
    const totalEarned = attemptDetail.questions.reduce((sum, q) => {
      const pts = q.question_type === "ESSAY"
        ? (essayScores[q.attempt_question_id] ?? Number(q.earned_points ?? 0))
        : Number(q.earned_points ?? 0);
      return sum + pts;
    }, 0);
    const score10 = totalMax > 0 ? Math.round(((totalEarned / totalMax) * 10) * 100) / 100 : 0;
    setAdjScore(score10.toFixed(2));
  }, [essayScores, attemptDetail, selectedAttempt]);

  const handleSaveManualScore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAttempt) return;
    if (adjScore.trim() === "") {
      showToast("error", "Vui lòng nhập điểm mới từ 0 đến 10.");
      return;
    }
    const score = Number(adjScore);
    if (!Number.isFinite(score) || score < 0 || score > 10) {
      showToast("error", "Điểm phải nằm trong khoảng từ 0 đến 10.");
      return;
    }
    setSavingAdj(true);
    try {
      await examinationService.manuallyAdjustScore(selectedAttempt.id, {
        new_score: score,
        reason: adjReason.trim(),
        feedback: adjFeedback.trim() || null,
      });
      showToast("success", `Đã lưu điều chỉnh điểm cho ${selectedAttempt.student_name}.`);
      await loadAttempts();
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể lưu điều chỉnh điểm.");
    } finally {
      setSavingAdj(false);
    }
  };

  const handleRunEssayAi = async () => {
    if (!selectedAttempt) return;
    setProposingAi(true);
    try {
      const res = await examinationService.aiProposeEssays(selectedAttempt.id);
      setEssayProposals(res.proposals || {});
      showToast("success", "Đã tạo đề xuất điểm & nhận xét AI cho các câu tự luận.");
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể chạy AI chấm tự luận.");
    } finally {
      setProposingAi(false);
    }
  };

  const essayQuestions = (attemptDetail?.questions ?? []).filter((q) => q.question_type === "ESSAY");
  const objectiveQuestions = (attemptDetail?.questions ?? []).filter((q) => q.question_type !== "ESSAY");

  return (
    <TeacherLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link to={`/courses/${courseId}/exams`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-mm-blue-deep hover:underline">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Quay lại Quản lý kỳ thi</span>
            </Link>
            <h1 className="mt-1 font-mm-display text-2xl font-bold text-mm-heading">
              Giám sát, Chấm tự luận &amp; Điều chỉnh điểm: {quiz?.title ?? ""}
            </h1>
            <p className="text-xs text-mm-text-secondary">
              Chọn sinh viên phía trên, chấm tự luận với trợ lý AI ở cột trái và đối chiếu trắc nghiệm tự động ở cột phải.
            </p>
          </div>
          <Link to={`/courses/${courseId}/exams/${quizId}/dashboard`}>
            <MmButton variant="secondary" size="sm">Xem thống kê đề thi</MmButton>
          </Link>
        </div>

        <MmCard variant="standard" padding="md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-bold text-mm-heading">Chọn sinh viên / lượt thi:</label>
              <select
                aria-label="Chọn sinh viên để chấm"
                value={selectedAttempt?.id ?? ""}
                onChange={(e) => {
                  const found = attempts.find((a) => a.id === e.target.value) || null;
                  setSelectedAttempt(found);
                }}
                disabled={loading || attempts.length === 0}
                className="min-w-[260px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
              >
                {attempts.length === 0 ? (
                  <option value="">Chưa có bài làm nào</option>
                ) : (
                  attempts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.student_name} — Lần {a.attempt_number} · Điểm: {a.final_score ?? a.auto_score ?? "—"}
                      {a.is_flagged ? ` (${a.strike_count} cảnh báo)` : ""}
                    </option>
                  ))
                )}
              </select>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-mm-heading">
              <input type="checkbox" checked={flaggedOnly} onChange={(e) => setFlaggedOnly(e.target.checked)} className="h-4 w-4 rounded border-mm-border" />
              <span>Chỉ bài có cảnh báo ({attempts.length} bài)</span>
            </label>
          </div>
        </MmCard>

        {!selectedAttempt ? (
          <MmCard variant="standard" className="py-14 text-center text-sm text-mm-text-secondary">
            Chọn một sinh viên từ danh sách phía trên để chấm tự luận và đối chiếu trắc nghiệm.
          </MmCard>
        ) : (
          <div className="space-y-4">
            <MmCard variant="standard" padding="md">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-mm-display text-lg font-bold text-mm-heading">{selectedAttempt.student_name}</h2>
                  <p className="font-mm-data text-xs text-mm-text-secondary">
                    Lần thi #{selectedAttempt.attempt_number} · Trạng thái: {selectedAttempt.status} · Điểm tự động: {selectedAttempt.auto_score ?? "—"} · Điểm hiện tại: {selectedAttempt.final_score ?? selectedAttempt.auto_score ?? "—"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <MmButton variant="secondary" size="sm" onClick={() => setTimelineAttempt(selectedAttempt)}>
                    <Eye className="h-3.5 w-3.5" />
                    <span>Nhật ký vi phạm ({(selectedAttempt.violation_logs ?? []).length})</span>
                  </MmButton>
                  {selectedAttempt.status === "IN_PROGRESS" && (
                    <MmButton variant="danger" size="sm" onClick={() => { setStopAttempt(selectedAttempt); setStopReason(""); }}>
                      Dừng phiên thi
                    </MmButton>
                  )}
                  {selectedAttempt.status !== "IN_PROGRESS" && (
                    <>
                      <MmButton
                        variant="primary"
                        size="sm"
                        loading={submittingId === selectedAttempt.id}
                        onClick={() => void handleDecision(selectedAttempt, "ACCEPTED", essayScores, essayFeedbacks)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{quiz?.has_essay ? "Lưu điểm & Gửi nhận xét cho SV" : "Xác nhận hợp lệ"}</span>
                      </MmButton>
                      <MmButton variant="danger" size="sm" loading={submittingId === selectedAttempt.id} onClick={() => void handleDecision(selectedAttempt, "INVALIDATED")}>
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Hủy bài</span>
                      </MmButton>
                    </>
                  )}
                </div>
              </div>
            </MmCard>

            {loadingDetail ? (
              <MmCard variant="standard" className="py-10 text-center text-xs text-mm-text-secondary">
                Đang tải chi tiết câu trả lời...
              </MmCard>
            ) : attemptDetail ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <ExamEssayColumn
                  essays={essayQuestions}
                  essayScores={essayScores}
                  setEssayScores={setEssayScores}
                  essayFeedbacks={essayFeedbacks}
                  setEssayFeedbacks={setEssayFeedbacks}
                  proposals={essayProposals}
                  proposingAi={proposingAi}
                  onRunAi={() => void handleRunEssayAi()}
                />

                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="border-b border-slate-100 pb-3">
                    <h3 className="font-mm-display text-sm font-bold text-slate-900">
                      Phần Trắc nghiệm tự động chấm ({objectiveQuestions.length} câu)
                    </h3>
                    <p className="text-[11px] text-slate-500">Điểm được hệ thống chấm tự động theo đáp án đề thi</p>
                  </div>
                  {objectiveQuestions.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-500">Đề thi này không có câu trắc nghiệm.</p>
                  ) : (
                    objectiveQuestions.map((q) => (
                      <div key={q.attempt_question_id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900">Câu {q.question_order}: {q.question_text}</p>
                          <span className={`shrink-0 rounded-full px-2.5 py-0.5 font-mm-mono text-[11px] font-bold ${q.is_correct ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
                            {q.earned_points ?? 0} / {q.default_points} điểm
                          </span>
                        </div>
                        <div className="space-y-1 pt-1">
                          {(q.options_snapshot ?? []).map((opt) => (
                            <div key={opt.key} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700">
                              <strong className="mr-1.5">{opt.key}.</strong>
                              {opt.text}
                            </div>
                          ))}
                        </div>
                        <p className="pt-1 text-xs text-slate-700">
                          <strong>SV chọn:</strong> {q.selected_keys?.length ? q.selected_keys.join(", ") : "Chưa trả lời"}
                          {q.correct_keys?.length ? ` · Đáp án đúng: ${q.correct_keys.join(", ")}` : ""}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : null}

            {selectedAttempt.status !== "IN_PROGRESS" && (
              <form onSubmit={handleSaveManualScore} className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-3">
                <h3 className="font-mm-display text-sm font-bold text-mm-heading">Điều chỉnh điểm tổng thủ công (nếu cần)</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block text-xs font-semibold text-mm-heading">
                    Điểm mới / 10
                    <input type="number" min="0" max="10" step="0.01" value={adjScore} onChange={(e) => setAdjScore(e.target.value)} className="mt-1 w-full rounded-lg border border-mm-border bg-white px-3 py-2 font-mm-data text-sm" />
                  </label>
                  <label className="block text-xs font-semibold text-mm-heading sm:col-span-2">
                    Lý do điều chỉnh (không bắt buộc)
                    <input type="text" maxLength={4000} value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="Nhập ghi chú nếu cần lưu vết..." className="mt-1 w-full rounded-lg border border-mm-border bg-white px-3 py-2 text-xs font-normal" />
                  </label>
                </div>
                <label className="block text-xs font-semibold text-mm-heading">
                  Phản hồi chung gửi sinh viên (không bắt buộc)
                  <textarea rows={2} maxLength={1000} value={adjFeedback} onChange={(e) => setAdjFeedback(e.target.value)} className="mt-1 w-full rounded-lg border border-mm-border bg-white p-2.5 text-xs font-normal" />
                </label>
                <div className="flex justify-end">
                  <MmButton type="submit" variant="brand" size="sm" loading={savingAdj}>Lưu điều chỉnh điểm</MmButton>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      <AlertTimelineDrawer
        isOpen={Boolean(timelineAttempt)}
        studentName={timelineAttempt?.student_name ?? ""}
        violations={toViolations(timelineAttempt?.violation_logs ?? [])}
        onClose={() => setTimelineAttempt(null)}
      />
      <ForceStopAttemptModal
        attempt={stopAttempt}
        quizTitle={quiz?.title}
        reason={stopReason}
        setReason={setStopReason}
        stopping={stoppingAttempt}
        onClose={() => setStopAttempt(null)}
        onSubmit={(e) => void submitForceStop(e)}
      />
    </TeacherLayout>
  );
};
