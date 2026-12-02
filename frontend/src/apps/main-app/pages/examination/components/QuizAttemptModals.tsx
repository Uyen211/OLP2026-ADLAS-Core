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
import type { AttemptResultResponse, AttemptReviewSummaryResponse } from "../../../../../types/examination";
import { MmButton } from "../../../components/MmButton";
import { MmModal } from "../../../components/MmModal";

export const ManualScoreModal: React.FC<{
  attempt: AttemptReviewSummaryResponse | null;
  attemptDetail?: AttemptResultResponse | null;
  quizTitle?: string;
  score: string;
  setScore: (v: string) => void;
  reason: string;
  setReason: (v: string) => void;
  feedback: string;
  setFeedback: (v: string) => void;
  saving: boolean;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
}> = ({
  attempt, attemptDetail, quizTitle, score, setScore, reason, setReason, feedback, setFeedback, saving, onClose, onSubmit,
}) => (
  <MmModal
    open={Boolean(attempt)}
    title="Điều chỉnh điểm thủ công"
    subtitle={attempt ? `${attempt.student_name} · ${quizTitle ?? ""}` : undefined}
    maxWidthClass="max-w-3xl"
    onClose={() => { if (!saving) onClose(); }}
    closeOnBackdrop={false}
    footer={
      <>
        <MmButton variant="secondary" disabled={saving} onClick={onClose}>Hủy</MmButton>
        <MmButton
          variant="primary"
          loading={saving}
          disabled={saving}
          onClick={() => (document.getElementById("manual-score-adjustment-form") as HTMLFormElement | null)?.requestSubmit()}
        >
          Lưu điều chỉnh
        </MmButton>
      </>
    }
  >
    <form id="manual-score-adjustment-form" onSubmit={onSubmit} className="space-y-4">
      {attemptDetail && (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
          <div className="flex flex-wrap justify-between gap-2 font-semibold text-mm-heading">
            <span>Chi tiết bài làm ({attemptDetail.questions.length} câu)</span>
            {attemptDetail.submitted_at && (
              <span className="font-mm-mono">
                Nộp lúc: {new Date(attemptDetail.submitted_at).toLocaleString("vi-VN")}
              </span>
            )}
          </div>
          <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
            {attemptDetail.questions.map((q) => (
              <div key={q.attempt_question_id} className="rounded border border-slate-200 bg-white p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">Câu {q.question_order}: {q.question_text}</span>
                  <span className="shrink-0 font-mm-mono font-semibold text-blue-800">{q.earned_points ?? 0}/{q.default_points}</span>
                </div>
                <p className="mt-1 text-slate-600">
                  Trả lời: {q.essay_answer || (q.selected_keys?.length ? q.selected_keys.join(", ") : "Chưa trả lời")}
                  {q.correct_keys?.length ? ` · Đáp án đúng: ${q.correct_keys.join(", ")}` : ""}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
      <label className="block text-sm font-semibold text-mm-heading">
        Điểm mới / 10
        <input type="number" min="0" max="10" step="0.01" value={score} onChange={(e) => setScore(e.target.value)} className="mt-1 min-h-11 w-full rounded border border-mm-border px-3 font-mm-data" />
      </label>
      <label className="block text-sm font-semibold text-mm-heading">
        Lý do điều chỉnh (không bắt buộc)
        <textarea maxLength={4000} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Nhập lý do nếu cần lưu vết..." className="mt-1 w-full rounded border border-mm-border p-3 font-normal" />
      </label>
      <label className="block text-sm font-semibold text-mm-heading">
        Phản hồi gửi sinh viên (không bắt buộc)
        <textarea maxLength={1000} rows={3} value={feedback} onChange={(e) => setFeedback(e.target.value)} className="mt-1 w-full rounded border border-mm-border p-3 font-normal" />
      </label>
      <p className="rounded border border-blue-200 bg-blue-50 p-3 text-xs leading-relaxed text-blue-900">
        Điều chỉnh này chỉ áp dụng cho bài thi đang chọn, lưu thành lịch sử riêng và không tạo đơn phúc khảo hay thay đổi đáp án của bài thi khác.
      </p>
    </form>
  </MmModal>
);

export const ForceStopAttemptModal: React.FC<{
  attempt: AttemptReviewSummaryResponse | null;
  quizTitle?: string;
  reason: string;
  setReason: (v: string) => void;
  stopping: boolean;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
}> = ({ attempt, quizTitle, reason, setReason, stopping, onClose, onSubmit }) => (
  <MmModal
    open={Boolean(attempt)}
    title="Dừng phiên thi"
    subtitle={attempt ? `${attempt.student_name} · ${quizTitle ?? ""}` : undefined}
    closeOnBackdrop={false}
    onClose={() => { if (!stopping) onClose(); }}
    footer={
      <>
        <MmButton variant="secondary" disabled={stopping} onClick={onClose}>Quay lại</MmButton>
        <MmButton
          variant="danger"
          loading={stopping}
          disabled={reason.trim().length < 10}
          onClick={() => (document.getElementById("force-stop-attempt-form") as HTMLFormElement | null)?.requestSubmit()}
        >
          Dừng phiên và chấm lần lưu cuối
        </MmButton>
      </>
    }
  >
    <form id="force-stop-attempt-form" onSubmit={onSubmit} className="space-y-3">
      <p className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
        Máy chủ sẽ khóa attempt, giữ câu trả lời đã lưu gần nhất và tính điểm từ dữ liệu đó. Sinh viên không thể tiếp tục phiên sau thao tác này.
      </p>
      <label className="block text-sm font-semibold text-mm-heading">
        Lý do dừng (ít nhất 10 ký tự)
        <textarea required minLength={10} maxLength={2000} rows={4} value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full rounded border border-mm-border p-3 font-normal" />
      </label>
    </form>
  </MmModal>
);
