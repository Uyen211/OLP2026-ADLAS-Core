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

import React from "react";
import { CheckCircle2, FileCheck2, MessageSquareWarning, XCircle } from "lucide-react";
import type { RegradeSummaryResponse, ResultQuestionAnalysis } from "../../../../../types/examination";
import { MathCodeContent } from "../../../components/MathCodeContent";
import { MmButton } from "../../../components/MmButton";
import { MmCard } from "../../../components/MmCard";
import { QUESTION_TYPE_LABELS, REGRADE_STATUS_META, toNumeric } from "../examHelpers";

export const ResultQuestionCard: React.FC<{
  question: ResultQuestionAnalysis;
  existingRegrade?: RegradeSummaryResponse;
  isRegradeOpen: boolean;
  onRequestRegrade: (question: ResultQuestionAnalysis) => void;
}> = ({ question: q, existingRegrade, isRegradeOpen, onRequestRegrade }) => (
  <MmCard variant="standard" radius="card" padding="lg">
    <div className="flex flex-col justify-between gap-3 border-b border-mm-divider pb-3 sm:flex-row sm:items-center">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-mm-dark px-3 py-0.5 font-mm-mono text-xs font-medium text-white">
          Câu {q.question_order}
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mm-ui text-xs font-medium ${
            q.question_type === "ESSAY"
              ? "bg-mm-info-bg text-mm-info"
              : q.is_correct
                ? "bg-mm-success-bg text-mm-success"
                : "bg-mm-danger-bg text-mm-danger"
          }`}
        >
          {q.question_type === "ESSAY" ? (
            <span>Chờ giảng viên chấm</span>
          ) : q.is_correct ? (
            <><CheckCircle2 className="h-3.5 w-3.5" /><span>Chính xác</span></>
          ) : (
            <><XCircle className="h-3.5 w-3.5" /><span>Chưa chính xác</span></>
          )}
        </span>
        <span className="rounded-mm-tag bg-mm-divider px-2 py-0.5 font-mm-ui text-xs text-mm-text-secondary">
          {QUESTION_TYPE_LABELS[q.question_type]}
        </span>
        <span className="font-mm-data text-xs text-mm-text-muted">
          Điểm đạt: {toNumeric(q.earned_points).toFixed(2)} / {toNumeric(q.default_points).toFixed(2)}
        </span>
      </div>

      {existingRegrade ? (
        <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-mm-ui text-xs font-medium ${REGRADE_STATUS_META[existingRegrade.status].className}`}>
          <FileCheck2 className="h-3.5 w-3.5" />
          <span>Phúc khảo: {REGRADE_STATUS_META[existingRegrade.status].label}</span>
        </span>
      ) : (
        <MmButton
          variant="secondary"
          size="sm"
          disabled={!isRegradeOpen}
          title={isRegradeOpen ? "Gửi đơn phúc khảo câu hỏi này" : "Đã quá thời hạn 48 giờ phúc khảo (E-REG-01)"}
          onClick={() => onRequestRegrade(q)}
        >
          <MessageSquareWarning className="h-3.5 w-3.5" />
          <span>{isRegradeOpen ? "Gửi đơn phúc khảo" : "Quá hạn phúc khảo (E-REG-01)"}</span>
        </MmButton>
      )}
    </div>

    <div className="mt-4">
      <MathCodeContent content={q.question_text} className="text-sm text-mm-heading" />
    </div>

    {q.question_type === "ESSAY" ? (
      <div className="mt-4 space-y-2.5">
        <div className="rounded-mm-panel border border-mm-divider bg-mm-bg p-3.5 text-sm text-mm-heading">
          <div className="mb-1 font-mm-ui text-xs font-medium text-mm-text-secondary">Bài làm tự luận của bạn:</div>
          <div className="whitespace-pre-wrap font-mm-ui text-sm text-mm-heading">
            {q.essay_answer || "Bạn chưa nhập câu trả lời."}
          </div>
        </div>
        {q.instructor_feedback && (
          <div className="rounded-mm-panel border border-sky-200 bg-sky-50/70 p-3.5 text-sm text-slate-800">
            <div className="mb-1 font-mm-ui text-xs font-semibold text-sky-900">Nhận xét của giảng viên:</div>
            <div className="whitespace-pre-wrap font-mm-ui text-xs leading-relaxed text-slate-800">
              {q.instructor_feedback}
            </div>
          </div>
        )}
      </div>
    ) : (
      <div className="mt-4 space-y-2">
        {q.options_snapshot.map((opt) => {
          const isSelected = q.selected_keys.includes(opt.key);
          const isCorrectOpt = q.correct_keys.includes(opt.key);
          let rowClass = "border-mm-divider bg-mm-bg text-mm-text-secondary";
          let textExtraClass = "";
          if (isCorrectOpt) {
            rowClass = "border-mm-success/40 bg-mm-success-bg/60 text-mm-success";
          } else if (isSelected && !isCorrectOpt) {
            rowClass = "border-mm-danger/40 bg-mm-danger-bg/70 text-mm-danger";
            textExtraClass = "line-through";
          }
          return (
            <div key={opt.key} className={`flex items-start justify-between gap-3 rounded-mm-panel border px-3.5 py-2.5 text-sm ${rowClass}`}>
              <div className="flex items-start gap-2.5">
                <span className="font-mm-mono text-xs font-medium">{opt.key}.</span>
                <MathCodeContent content={opt.text} inline className={`text-sm text-inherit ${textExtraClass}`} />
              </div>
              <div className="flex shrink-0 items-center gap-1.5 font-mm-ui text-xs">
                {isSelected && <span className="rounded-mm-tag bg-white/80 px-2 py-0.5 text-mm-heading">Bạn chọn</span>}
                {isCorrectOpt && <span className="rounded-mm-tag bg-mm-success px-2 py-0.5 text-white">Đáp án đúng</span>}
              </div>
            </div>
          );
        })}
      </div>
    )}

    {q.explanation_snapshot && (
      <div className="mt-4 rounded-mm-panel border border-mm-border bg-mm-divider/30 p-3.5">
        <p className="mb-1 font-mm-ui text-xs font-medium text-mm-text-muted">Lời giải thích</p>
        <MathCodeContent content={q.explanation_snapshot} className="text-sm text-mm-text-secondary" />
      </div>
    )}

    {existingRegrade?.reviewer_feedback && (
      <div className="mt-3 rounded-mm-panel border border-mm-blue-hover/25 bg-mm-blue-light/15 p-3.5">
        <p className="font-mm-ui text-xs font-medium text-mm-blue-hover">Phản hồi phúc khảo từ Giảng viên</p>
        <p className="mt-1 font-mm-ui text-sm text-mm-heading">{existingRegrade.reviewer_feedback}</p>
      </div>
    )}
  </MmCard>
);
