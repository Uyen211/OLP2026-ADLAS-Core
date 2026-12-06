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
import { Award, CheckCircle2, Clock, Send, Shield, ShieldAlert, Sparkles } from "lucide-react";
import { clsx } from "clsx";
import type { VivaQuestion, VivaStartResponse, VivaViolationLog } from "../../../../../types/assessment";
import { MmButton } from "../../../components/MmButton";
import { VivaViolationBanner } from "./VivaViolationBanner";

export const VivaCompletedView: React.FC<{
  fullName?: string | null;
  sessionData: VivaStartResponse | null;
  violationCount: number;
  onBack: () => void;
}> = ({ fullName, sessionData, violationCount, onBack }) => (
  <div className="mx-auto max-w-2xl px-4 py-16 text-center">
    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#A7F3D0] bg-[#ECFDF5] text-[#2E7D5B]">
      <Award className="h-8 w-8" />
    </div>
    <h1 className="mt-5 font-display text-2xl font-bold text-[#0F172A]">Hoàn thành phiên vấn đáp trực tuyến</h1>
    <p className="mt-1 text-xs text-[#64748B]">
      Biên bản câu trả lời của bạn đã được niêm phong kỹ thuật số và chuyển tới hội đồng chấm điểm.
    </p>
    <div className="mt-8 rounded-[18px] border border-[rgba(15,23,42,0.08)] bg-white p-6 text-left shadow-sm">
      <h3 className="border-b border-[rgba(15,23,42,0.06)] pb-3 text-xs font-bold uppercase tracking-wider text-[#0F172A]">
        Biên bản kết thúc phiên vấn đáp trực tuyến
      </h3>
      <dl className="mt-4 grid grid-cols-2 gap-4 text-xs">
        <div>
          <dt className="text-[#64748B]">Thí sinh thực hiện:</dt>
          <dd className="mt-0.5 font-bold text-[#0F172A]">{fullName || "Thí sinh"}</dd>
        </div>
        <div>
          <dt className="text-[#64748B]">Số câu hỏi đã hoàn tất:</dt>
          <dd className="mt-0.5 font-mono font-bold text-[#2E7D5B] tabular-nums">
            {sessionData?.total_questions || 3} / {sessionData?.total_questions || 3} câu
          </dd>
        </div>
        <div>
          <dt className="text-[#64748B]">Tổng số sự kiện giám sát:</dt>
          <dd className={clsx("mt-0.5 font-mono font-bold tabular-nums", violationCount > 0 ? "text-[#B47B1E]" : "text-[#2E7D5B]")}>
            {violationCount} lần ghi nhận
          </dd>
        </div>
        <div>
          <dt className="text-[#64748B]">Trạng thái phiên:</dt>
          <dd className="mt-0.5 font-mono font-bold text-[#0284C7]">SEALED (Đã niêm phong)</dd>
        </div>
      </dl>
    </div>
    <div className="mt-8 flex justify-center gap-4">
      <MmButton variant="brand" size="md" onClick={onBack} className="rounded-full shadow-sm">
        Quay lại trang chi tiết bài nộp
      </MmButton>
    </div>
  </div>
);

interface VivaQuestionViewProps {
  meName?: string | null;
  meCode?: string | null;
  currentQuestion: VivaQuestion | null;
  currentIdx: number;
  totalQuestions: number;
  totalDurationMinutes: number;
  progressPercent: number;
  remainingSeconds: number;
  formattedTime: string;
  violationLogs: VivaViolationLog[];
  windowBlurWarning: boolean;
  lastBlurTimestamp: string;
  answerText: string;
  wordCount: number;
  shakeInput: boolean;
  submitting: boolean;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  onOpenViolations: () => void;
  onDismissBlurWarning: () => void;
  onAnswerChange: (value: string) => void;
  onPaste: (e: React.SyntheticEvent) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onSubmit: () => void;
}

export const VivaQuestionView: React.FC<VivaQuestionViewProps> = ({
  meName, meCode, currentQuestion, currentIdx, totalQuestions, totalDurationMinutes,
  progressPercent, remainingSeconds, formattedTime, violationLogs, windowBlurWarning,
  lastBlurTimestamp, answerText, wordCount, shakeInput, submitting, textareaRef,
  onOpenViolations, onDismissBlurWarning, onAnswerChange, onPaste, onKeyDown, onSubmit,
}) => (
  <div className="min-h-screen bg-[#F5FBFD] text-[#0F2236]">
    <header className="sticky top-0 z-30 border-b border-[#e5e7eb] bg-white/95 shadow-xs backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-mm-dark text-white">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mm-display text-sm font-bold text-mm-dark">Phòng Vấn Đáp Viva Sandbox</span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#a7f3d0] bg-[#ecfdf5] px-2 py-0.5 text-[10px] font-semibold text-[#047857]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#10b981]" />Đang giám sát
              </span>
            </div>
            <span className="text-[11px] text-[#6b7280]">
              Thí sinh: {meName || "Học viên"} • MSSV: {meCode || "SV2026"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className={clsx(
            "flex items-center gap-1.5 rounded-full border px-4 py-1.5 font-mm-mono text-sm font-bold transition-all motion-reduce:animate-none motion-reduce:transition-none",
            remainingSeconds < 120 ? "animate-pulse border-rose-300 bg-rose-50 text-rose-600" : remainingSeconds < 300 ? "border-amber-300 bg-amber-50 text-amber-700" : "border-[#e5e7eb] bg-white text-mm-dark"
          )}>
            <Clock className="h-4 w-4 text-mm-blue-primary" />
            <span role="timer" aria-label={`Thời gian còn lại ${formattedTime}`} aria-live="off">{formattedTime}</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {violationLogs.length > 0 ? (
            <button type="button" onClick={onOpenViolations} className="flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Vi phạm: {violationLogs.length} (Chi tiết)</span>
            </button>
          ) : (
            <span className="hidden text-xs font-medium text-[#059669] sm:inline">Chưa có vi phạm</span>
          )}
          <div className="font-mm-mono text-xs font-semibold text-[#4b5563]">Câu {currentIdx} / {totalQuestions}</div>
        </div>
      </div>
      <div className="h-1 w-full bg-[#f3f4f6]" role="progressbar" aria-label="Tiến độ câu hỏi vấn đáp" aria-valuemin={0} aria-valuemax={totalQuestions} aria-valuenow={currentIdx} aria-valuetext={`Câu ${currentIdx} trên ${totalQuestions}`}>
        <div className="h-1 bg-mm-blue-primary transition-all duration-300" style={{ width: `${progressPercent}%` }} />
      </div>
    </header>

    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <VivaViolationBanner visible={windowBlurWarning} lastBlurTimestamp={lastBlurTimestamp} onDismiss={onDismissBlurWarning} />
      {currentQuestion && (
        <div className="mb-6 rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-xs sm:p-8">
          <div className="mb-4 flex items-center justify-between border-b border-[#f3f4f6] pb-3">
            <span className="inline-flex items-center gap-1.5 font-mm-ui text-xs font-semibold uppercase tracking-wider text-mm-blue-primary">
              <Sparkles className="h-3.5 w-3.5" /><span>Câu hỏi phản biện #{currentIdx}</span>
            </span>
            <span className="font-mm-mono text-[11px] text-[#9ca3af]">Tổng thời lượng: {totalDurationMinutes} phút</span>
          </div>
          <h2 className="font-mm-display text-lg font-semibold leading-relaxed text-mm-dark sm:text-xl">{currentQuestion.question_text}</h2>
        </div>
      )}
      <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-xs sm:p-8">
        <div className="mb-4 flex items-center justify-between">
          <label className="block font-mm-display text-sm font-bold text-mm-dark">Câu trả lời của bạn:</label>
          <span className={clsx("rounded-full border px-3 py-1 font-mm-mono text-xs font-medium transition-colors", wordCount >= 50 ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]" : "border-[#e5e7eb] bg-gray-50 text-[#6b7280]")}>
            {wordCount} / 50 từ tối thiểu
          </span>
        </div>
        <div className={clsx("relative", shakeInput && "animate-shake")}>
          <textarea
            ref={textareaRef}
            rows={8}
            value={answerText}
            onChange={(e) => onAnswerChange(e.target.value)}
            onPaste={onPaste}
            onKeyDown={onKeyDown}
            onContextMenu={(e) => e.preventDefault()}
            placeholder="Nhập câu trả lời trực tiếp của bạn tại đây... (Thao tác Paste bị khóa; cần tối thiểu 50 từ trước khi nộp)"
            className={clsx(
              "w-full rounded-xl border p-4 font-mm-ui text-sm leading-relaxed text-mm-dark transition-all focus:outline-none focus:ring-2",
              shakeInput ? "border-rose-500 bg-rose-50/20 ring-2 ring-rose-500" : "border-[#e5e7eb] bg-white focus:border-mm-blue-primary focus:ring-mm-blue-primary/20"
            )}
          />
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#f3f4f6] pt-4">
          <div className="text-xs text-[#6b7280]">
            {wordCount < 50 ? (
              <span className="text-amber-700">Cần thêm ít nhất {50 - wordCount} từ nữa để gửi câu trả lời.</span>
            ) : (
              <span className="flex items-center gap-1 font-medium text-[#059669]"><CheckCircle2 className="h-3.5 w-3.5" />Đã đạt độ dài quy định (&ge; 50 từ).</span>
            )}
          </div>
          <MmButton variant="brand" size="md" disabled={wordCount < 50 || submitting} loading={submitting} onClick={onSubmit} className="rounded-full shadow-sm">
            <span>{currentIdx < totalQuestions ? "Gửi câu trả lời & Tiếp tục" : "Hoàn tất buổi vấn đáp"}</span>
            <Send className="ml-2 h-4 w-4" />
          </MmButton>
        </div>
      </div>
    </main>
  </div>
);
