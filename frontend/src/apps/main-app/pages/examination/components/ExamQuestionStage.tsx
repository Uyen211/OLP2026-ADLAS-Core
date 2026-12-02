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

import React from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Flag, Send } from "lucide-react";
import { MathCodeContent } from "../../../components/MathCodeContent";
import { MmButton } from "../../../components/MmButton";
import { MmCard } from "../../../components/MmCard";
import { MmModal } from "../../../components/MmModal";
import { QUESTION_TYPE_LABELS, toNumeric } from "../examHelpers";
import { hasAnswerValue } from "../hooks/examSessionUtils";
import type { ExamSessionState } from "../hooks/useExamSession";

export const ExamQuestionStage: React.FC<{ session: ExamSessionState }> = ({ session }) => {
  const {
    attempt, currentQuestion, currentIdx, setCurrentIdx, answers, flaggedIds: flagged,
    answeredCount, unansweredCount, confirmSubmitOpen: submitModalOpen, setConfirmSubmitOpen: setSubmitModalOpen,
    submitting, handleSelectSingle, handleEssayChange, handleToggleMulti, handleToggleFlag, handleFinalSubmit,
  } = session;
  if (!attempt) return null;
  return (
    <>      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* Left: Question Area */}
        <section className="space-y-4 lg:col-span-8">
          {currentQuestion && (
            <MmCard variant="standard" radius="card" padding="lg">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-mm-divider pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-mm-dark px-3 py-1 font-mm-mono text-xs font-medium text-white">
                    Câu {currentIdx + 1} / {attempt.questions.length}
                  </span>
                  <span className="rounded-mm-tag bg-mm-divider px-2.5 py-1 font-mm-ui text-xs text-mm-text-secondary">
                    {QUESTION_TYPE_LABELS[currentQuestion.question_type]}
                  </span>
                  <span className="font-mm-data text-xs text-mm-text-muted">
                    {toNumeric(currentQuestion.default_points)} điểm
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleFlag(currentQuestion.id)}
                  className={`inline-flex items-center gap-1.5 rounded-mm-btn border px-3 py-1.5 font-mm-ui text-xs font-medium transition-colors ${
                    flagged.includes(currentQuestion.id)
                      ? "border-mm-warning bg-mm-warning-bg text-mm-warning"
                      : "border-mm-border bg-mm-bg text-mm-text-secondary hover:bg-mm-divider/40"
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>
                    {flagged.includes(currentQuestion.id)
                      ? "Đã cắm cờ xem lại"
                      : "Cắm cờ xem lại"}
                  </span>
                </button>
              </div>

              <div className="mb-6">
                <MathCodeContent
                  content={currentQuestion.question_text}
                  className="text-base text-mm-heading"
                />
              </div>

              {currentQuestion.question_type === "ESSAY" ? (
                <div className="space-y-2">
                  <label className="block font-mm-ui text-xs font-medium text-mm-text-secondary">
                    Bài làm tự luận (điểm tự luận sẽ được giảng viên chấm thủ công; điểm tự động tạm tính theo phần trắc nghiệm)
                  </label>
                  <textarea
                    rows={7}
                    value={
                      typeof answers[currentQuestion.id] === "string"
                        ? (answers[currentQuestion.id] as string)
                        : Array.isArray(answers[currentQuestion.id])
                          ? String((answers[currentQuestion.id] as string[])[0] ?? "")
                          : ""
                    }
                    onChange={(e) => handleEssayChange(currentQuestion.id, e.target.value)}
                    placeholder="Nhập câu trả lời tự luận của bạn tại đây..."
                    className="w-full rounded-mm-panel border border-mm-border bg-mm-bg p-4 font-mm-ui text-sm text-mm-heading placeholder:text-mm-text-muted focus:border-mm-blue-hover focus:outline-none focus:ring-2 focus:ring-mm-blue-hover/20"
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  {currentQuestion.options_snapshot.map((opt) => {
                    const key = opt.key;
                    const ans = answers[currentQuestion.id];
                    const isSelected =
                      currentQuestion.question_type === "MULTI_SELECT"
                        ? Array.isArray(ans) && ans.includes(key)
                        : ans === key;

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          currentQuestion.question_type === "MULTI_SELECT"
                            ? handleToggleMulti(currentQuestion.id, key)
                            : handleSelectSingle(currentQuestion.id, key)
                        }
                        className={`flex w-full items-start gap-3 rounded-mm-panel border p-4 text-left transition-all ${
                          isSelected
                            ? "border-mm-blue-hover bg-mm-blue-light/20 ring-1 ring-mm-blue-hover/30"
                            : "border-mm-border bg-mm-bg hover:border-mm-blue-400 hover:bg-mm-divider/20"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mm-mono text-xs font-medium ${
                            isSelected
                              ? "bg-mm-blue-hover text-white"
                              : "bg-mm-divider text-mm-heading"
                          }`}
                        >
                          {key}
                        </span>
                        <MathCodeContent
                          content={opt.text}
                          inline
                          className="pt-0.5 text-sm text-mm-heading"
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="mt-6 flex items-center justify-between border-t border-mm-divider pt-4">
                <MmButton
                  variant="secondary"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Câu trước</span>
                </MmButton>

                {currentIdx < attempt.questions.length - 1 ? (
                  <MmButton
                    variant="brand"
                    onClick={() =>
                      setCurrentIdx((i) =>
                        Math.min(attempt.questions.length - 1, i + 1)
                      )
                    }
                  >
                    <span>Câu tiếp theo</span>
                    <ChevronRight className="h-4 w-4" />
                  </MmButton>
                ) : (
                  <MmButton
                    variant="brand"
                    onClick={() => setSubmitModalOpen(true)}
                  >
                    <Send className="h-4 w-4" />
                    <span>Hoàn thành & Nộp bài</span>
                  </MmButton>
                )}
              </div>
            </MmCard>
          )}
        </section>

        {/* Right: Question Palette Grid */}
        <aside className="lg:col-span-4">
          <MmCard variant="standard" radius="card" padding="md" className="sticky top-24">
            <h2 className="font-mm-mid text-base font-medium text-mm-heading">
              Bảng điều hướng câu hỏi
            </h2>
            <p className="mt-0.5 font-mm-ui text-xs text-mm-text-secondary">
              Bấm vào số thứ tự để chuyển nhanh tới câu hỏi
            </p>

            <div className="mt-4 grid grid-cols-5 gap-2">
              {attempt.questions.map((q, idx) => {
                const isCurrent = idx === currentIdx;
                const isFlagged = flagged.includes(q.id);
                const isAnswered = hasAnswerValue(answers[q.id]);

                let styleClass =
                  "border-mm-border bg-mm-bg text-mm-heading hover:bg-mm-divider/40";
                if (isFlagged) {
                  styleClass =
                    "border-mm-warning bg-mm-warning-bg text-mm-warning";
                } else if (isAnswered) {
                  styleClass =
                    "border-mm-blue-hover bg-mm-blue-hover text-white";
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`relative flex h-10 items-center justify-center rounded-mm-btn border font-mm-mono text-sm font-medium transition-all ${styleClass} ${
                      isCurrent ? "ring-2 ring-mm-dark ring-offset-1" : ""
                    }`}
                  >
                    {idx + 1}
                    {isFlagged && (
                      <span
                        aria-hidden="true"
                        className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-mm-warning"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 space-y-2 border-t border-mm-divider pt-4 font-mm-ui text-xs text-mm-text-secondary">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <span className="h-3 w-3 rounded bg-mm-blue-hover" />
                  Đã trả lời
                </span>
                <span className="font-mm-data font-medium text-mm-heading">
                  {answeredCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <span className="h-3 w-3 rounded border border-mm-border bg-mm-bg" />
                  Chưa trả lời
                </span>
                <span className="font-mm-data font-medium text-mm-heading">
                  {unansweredCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <span className="h-3 w-3 rounded border border-mm-warning bg-mm-warning-bg" />
                  Đã cắm cờ xem lại
                </span>
                <span className="font-mm-data font-medium text-mm-heading">
                  {flagged.length}
                </span>
              </div>
            </div>

            <div className="mt-5">
              <MmButton
                variant="primary"
                fullWidth
                onClick={() => setSubmitModalOpen(true)}
              >
                <Send className="h-4 w-4" />
                <span>Nộp bài thi</span>
              </MmButton>
            </div>
          </MmCard>
        </aside>
      </main>

      {/* Confirm Submit Modal */}
      <MmModal
        open={submitModalOpen}
        title="Xác nhận nộp bài thi?"
        subtitle="Sau khi nộp bài, hệ thống sẽ khóa bài làm và tiến hành chấm điểm tự động."
        onClose={() => !submitting && setSubmitModalOpen(false)}
        footer={
          <>
            <MmButton
              variant="secondary"
              disabled={submitting}
              onClick={() => setSubmitModalOpen(false)}
            >
              Tiếp tục làm bài
            </MmButton>
            <MmButton
              variant="brand"
              loading={submitting}
              onClick={() => void handleFinalSubmit(false)}
            >
              Xác nhận nộp bài
            </MmButton>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-mm-panel border border-mm-border bg-mm-divider/30 p-3">
              <p className="font-mm-data text-2xl font-medium text-mm-blue-hover">
                {answeredCount}
              </p>
              <p className="font-mm-ui text-xs text-mm-text-secondary">
                Đã trả lời
              </p>
            </div>
            <div className="rounded-mm-panel border border-mm-border bg-mm-divider/30 p-3">
              <p className="font-mm-data text-2xl font-medium text-mm-danger">
                {unansweredCount}
              </p>
              <p className="font-mm-ui text-xs text-mm-text-secondary">
                Chưa làm
              </p>
            </div>
            <div className="rounded-mm-panel border border-mm-border bg-mm-divider/30 p-3">
              <p className="font-mm-data text-2xl font-medium text-mm-warning">
                {flagged.length}
              </p>
              <p className="font-mm-ui text-xs text-mm-text-secondary">
                Đang cắm cờ
              </p>
            </div>
          </div>

          {unansweredCount > 0 && (
            <div className="flex items-start gap-2 rounded-mm-panel border border-mm-warning/40 bg-mm-warning-bg px-3.5 py-2.5 text-mm-warning">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="font-mm-ui text-sm">
                Bạn vẫn còn {unansweredCount} câu chưa chọn đáp án. Bạn có chắc chắn muốn nộp bài ngay không?
              </span>
            </div>
          )}
        </div>
      </MmModal>
    </>
  );
};
