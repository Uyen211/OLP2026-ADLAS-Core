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
import { Link } from "react-router-dom";
import { AlertCircle, ArrowLeft, CheckCircle2, Clock, KeyRound, Maximize2, ShieldCheck } from "lucide-react";
import { FormField, mmInputClass } from "../../../components/FormField";
import { MmButton } from "../../../components/MmButton";
import { MmCard } from "../../../components/MmCard";
import { formatDateTime, SECURITY_MODE_LABELS } from "../examHelpers";
import type { ExamSessionState } from "../hooks/useExamSession";

export const ExamPrecheckGate: React.FC<{ courseId: string; session: ExamSessionState }> = ({ courseId, session }) => {
  const {
    quizInfo, activeSessionInfo: activeSession, loadingGate, gateError,
    passcode: passcodeInput, setPasscode: setPasscodeInput,
    starting, handleStartExam,
  } = session;
  return (      <div className="min-h-screen bg-[#F5FBFD] text-[#0F2236] px-4 py-10">
        <div className="mx-auto max-w-xl space-y-6">
          <Link
            to={`/courses/${courseId}/exams`}
            className="inline-flex items-center gap-1.5 font-mm-ui text-sm font-medium text-mm-text-secondary hover:text-mm-heading"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại danh sách kỳ thi</span>
          </Link>

          <MmCard variant="ambient" radius="card-lg" padding="lg">
            {loadingGate ? (
              <div className="space-y-3 py-8">
                <div className="h-7 w-2/3 animate-pulse rounded-mm-btn bg-mm-divider" />
                <div className="h-24 animate-pulse rounded-mm-panel bg-mm-divider/60" />
              </div>
            ) : !quizInfo ? (
              <div className="py-8 text-center">
                <AlertCircle className="mx-auto mb-3 h-10 w-10 text-mm-danger" />
                <p className="font-mm-ui text-sm text-mm-text-secondary">
                  {gateError || "Không tìm thấy thông tin kỳ thi."}
                </p>
              </div>
            ) : (
              <form onSubmit={handleStartExam} className="space-y-5">
                <div>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-mm-blue-light/30 px-3 py-0.5 font-mm-ui text-xs font-medium text-mm-blue-hover">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {SECURITY_MODE_LABELS[quizInfo.security_mode]}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-mm-divider px-3 py-0.5 font-mm-data text-xs text-mm-text-secondary">
                      <Clock className="h-3.5 w-3.5" />
                      {quizInfo.time_limit_mins} phút · {quizInfo.question_count} câu
                    </span>
                  </div>
                  <h1 className="font-mm-display text-[26px] font-semibold tracking-tight text-mm-heading">
                    {quizInfo.title}
                  </h1>
                  <p className="mt-1 font-mm-ui text-xs text-mm-text-secondary">
                    Thời gian mở đề: {formatDateTime(quizInfo.available_from)} —{" "}
                    {formatDateTime(quizInfo.available_until)}
                  </p>
                </div>

                {activeSession?.has_active_session && (
                  <div className="flex items-start gap-2.5 rounded-mm-panel border border-mm-blue-hover/30 bg-mm-blue-light/20 px-4 py-3 text-mm-blue-deep">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="font-mm-ui text-sm">
                      Bạn đang có một phiên thi chưa nộp. Bấm tiếp tục để khôi phục bài làm và bản nháp đã lưu.
                    </div>
                  </div>
                )}

                {gateError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-mm-panel border border-mm-danger/30 bg-mm-danger-bg px-4 py-3 text-mm-danger"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span className="font-mm-ui text-sm">{gateError}</span>
                  </div>
                )}

                <div className="rounded-mm-panel border border-mm-border bg-mm-divider/30 p-4 font-mm-ui text-xs leading-relaxed text-mm-text-secondary">
                  <p className="mb-1.5 font-medium text-mm-heading">
                    Quy chế phòng thi trực tuyến ADLAS:
                  </p>
                  <ul className="list-disc space-y-1 pl-4">
                    <li>
                      Trình duyệt sẽ tự động kích hoạt chế độ toàn màn hình (Fullscreen) khi bắt đầu.
                    </li>
                    <li>
                      Mọi thao tác chuyển tab, rời cửa sổ hoặc thoát Fullscreen đều được ghi nhận về máy chủ.
                    </li>
                    <li>
                      Đáp án được tự động lưu tức thì trên thiết bị và đồng bộ liên tục lên máy chủ.
                    </li>
                  </ul>
                </div>

                {quizInfo.has_passcode && !activeSession?.has_active_session && (
                  <FormField
                    label="Mật khẩu phòng thi (Passcode)"
                    htmlFor="exam-passcode"
                    required
                    helper="Nhập đúng mật khẩu do Giảng viên cung cấp tại phòng thi"
                  >
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mm-text-muted" />
                      <input
                        id="exam-passcode"
                        type="text"
                        autoFocus
                        value={passcodeInput}
                        onChange={(e) => setPasscodeInput(e.target.value)}
                        placeholder="Nhập mật khẩu phòng thi..."
                        className={`${mmInputClass(false)} pl-9 font-mm-mono`}
                      />
                    </div>
                  </FormField>
                )}

                <MmButton
                  type="submit"
                  variant="brand"
                  size="lg"
                  fullWidth
                  loading={starting}
                >
                  <Maximize2 className="h-4 w-4" />
                  <span>
                    {activeSession?.has_active_session
                      ? "Tiếp tục bài thi & Bật toàn màn hình"
                      : "Bắt đầu làm bài & Bật toàn màn hình"}
                  </span>
                </MmButton>
              </form>
            )}
          </MmCard>
      </div>
    </div>
  );
};
