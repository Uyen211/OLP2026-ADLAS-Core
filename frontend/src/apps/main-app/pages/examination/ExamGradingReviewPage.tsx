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

import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Eye, ShieldAlert, XCircle } from "lucide-react";
import { examinationService } from "../../../../services/examinationService";
import { ApiError } from "../../../../services/httpClient";
import type { AttemptResultResponse, AttemptReviewSummaryResponse, QuizDetailResponse } from "../../../../types/examination";
import { MmButton } from "../../components/MmButton";
import { MmCard } from "../../components/MmCard";
import { showToast } from "../../components/Toast";
import { TeacherLayout } from "../../layouts/TeacherLayout";
import { AlertTimelineDrawer } from "./components/AlertTimelineDrawer";
import { ForceStopAttemptModal } from "./components/QuizAttemptModals";
import { useQuizAttemptReview } from "./hooks/useQuizAttemptReview";

export const ExamGradingReviewPage: React.FC = () => {
  const { courseId = "", quizId = "" } = useParams<{ courseId: string; quizId: string }>();
  const [quiz, setQuiz] = useState<QuizDetailResponse | null>(null);
  const [selectedAttempt, setSelectedAttempt] = useState<AttemptReviewSummaryResponse | null>(null);
  const [attemptDetail, setAttemptDetail] = useState<AttemptResultResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [essayScores, setEssayScores] = useState<Record<string, number>>({});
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
        setEssayScores(Object.fromEntries(essays.map((q) => [q.attempt_question_id, Number(q.earned_points ?? 0)])));
      })
      .catch(() => setAttemptDetail(null))
      .finally(() => setLoadingDetail(false));
  }, [selectedAttempt]);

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
              Mặc định mọi bài thi đều hợp lệ — chấm câu tự luận, xem nhật ký vi phạm và điều chỉnh điểm trực tiếp trên cùng một trang.
            </p>
          </div>
          <Link to={`/courses/${courseId}/exams/${quizId}/dashboard`}>
            <MmButton variant="secondary" size="sm">Xem thống kê đề thi</MmButton>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            <MmCard variant="standard" padding="md">
              <div className="mb-3 flex items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-mm-heading">
                  <input type="checkbox" checked={flaggedOnly} onChange={(e) => setFlaggedOnly(e.target.checked)} className="h-4 w-4 rounded border-mm-border" />
                  <span>Chỉ bài có cảnh báo</span>
                </label>
                <span className="font-mm-data text-xs text-mm-text-muted">{attempts.length} bài</span>
              </div>

              {loading ? (
                <p className="py-8 text-center text-xs text-mm-text-secondary">Đang tải danh sách bài thi...</p>
              ) : attempts.length === 0 ? (
                <p className="py-8 text-center text-xs text-mm-text-secondary">Chưa có bài làm nào.</p>
              ) : (
                <div className="max-h-[65vh] divide-y divide-mm-divider overflow-y-auto">
                  {attempts.map((a) => {
                    const active = selectedAttempt?.id === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setSelectedAttempt(a)}
                        className={`w-full p-3 text-left transition-colors ${active ? "bg-mm-blue-light/25" : "hover:bg-slate-50"}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mm-ui text-sm font-semibold text-mm-heading">{a.student_name}</span>
                          <span className="font-mm-data text-sm font-bold text-mm-blue-deep">
                            {a.final_score ?? a.auto_score ?? "—"}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-mm-text-secondary">
                          <span>Lần {a.attempt_number}</span>
                          {a.is_flagged && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-mm-danger-bg px-1.5 py-0.5 font-semibold text-mm-danger">
                              <ShieldAlert className="h-3 w-3" /> {a.strike_count} cảnh báo
                            </span>
                          )}
                          {a.review_decision && (
                            <span className={a.review_decision === "INVALIDATED" ? "text-mm-danger font-semibold" : "text-mm-success font-semibold"}>
                              {a.review_decision === "INVALIDATED" ? "Đã hủy bài" : "Hợp lệ"}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </MmCard>
          </div>

          <div className="space-y-4 lg:col-span-8">
            {!selectedAttempt ? (
              <MmCard variant="standard" className="py-14 text-center text-sm text-mm-text-secondary">
                Chọn một bài làm bên trái để xem chi tiết, chấm tự luận hoặc điều chỉnh điểm.
              </MmCard>
            ) : (
              <MmCard variant="standard" padding="lg" className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mm-divider pb-4">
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
                        <MmButton variant="primary" size="sm" loading={submittingId === selectedAttempt.id} onClick={() => void handleDecision(selectedAttempt, "ACCEPTED", essayScores)}>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{quiz?.has_essay ? "Lưu điểm tự luận & Hợp lệ" : "Xác nhận hợp lệ"}</span>
                        </MmButton>
                        <MmButton variant="danger" size="sm" loading={submittingId === selectedAttempt.id} onClick={() => void handleDecision(selectedAttempt, "INVALIDATED")}>
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Hủy bài</span>
                        </MmButton>
                      </>
                    )}
                  </div>
                </div>

                {loadingDetail ? (
                  <p className="py-8 text-center text-xs text-mm-text-secondary">Đang tải chi tiết câu trả lời...</p>
                ) : attemptDetail ? (
                  <div className="space-y-3">
                    <h3 className="font-mm-display text-sm font-bold text-mm-heading">Chi tiết bài làm ({attemptDetail.questions.length} câu)</h3>
                    {attemptDetail.questions.map((q) => (
                      <div key={q.attempt_question_id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-semibold text-slate-900">Câu {q.question_order}: {q.question_text}</p>
                          <span className="shrink-0 font-mm-mono text-xs font-bold text-blue-800">{q.earned_points ?? 0} / {q.default_points} điểm</span>
                        </div>
                        <p className="rounded-lg bg-white border border-slate-200 p-2.5 text-xs text-slate-700 whitespace-pre-wrap">
                          <strong>Bài làm:</strong> {q.essay_answer || (q.selected_keys?.length ? q.selected_keys.join(", ") : "Chưa trả lời")}
                        </p>
                        {q.question_type === "ESSAY" && (
                          <div className="flex items-center gap-3 pt-1">
                            <label className="text-xs font-semibold text-mm-heading">Điểm tự luận (tối đa {q.default_points}):</label>
                            <input
                              type="number"
                              min={0}
                              max={Number(q.default_points)}
                              step="0.25"
                              value={essayScores[q.attempt_question_id] ?? 0}
                              onChange={(e) => setEssayScores((prev) => ({ ...prev, [q.attempt_question_id]: Number(e.target.value) }))}
                              className="w-28 rounded-lg border border-mm-border bg-white px-2.5 py-1.5 font-mm-data text-sm"
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : null}

                {selectedAttempt.status !== "IN_PROGRESS" && (
                  <form onSubmit={handleSaveManualScore} className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-3">
                    <h3 className="font-mm-display text-sm font-bold text-mm-heading">Điều chỉnh điểm thủ công</h3>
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
                      Phản hồi gửi sinh viên (không bắt buộc)
                      <textarea rows={2} maxLength={1000} value={adjFeedback} onChange={(e) => setAdjFeedback(e.target.value)} className="mt-1 w-full rounded-lg border border-mm-border bg-white p-2.5 text-xs font-normal" />
                    </label>
                    <div className="flex justify-end">
                      <MmButton type="submit" variant="brand" size="sm" loading={savingAdj}>Lưu điều chỉnh điểm</MmButton>
                    </div>
                  </form>
                )}
              </MmCard>
            )}
          </div>
        </div>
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
