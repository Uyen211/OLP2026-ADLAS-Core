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
import { CheckCircle2, Clock, CloudOff, Maximize2, Send, ShieldAlert, WifiOff } from "lucide-react";
import { MmButton } from "../../../components/MmButton";
import { formatCountdown } from "../examHelpers";
import type { ExamSessionState } from "../hooks/useExamSession";

export const ExamHeaderBar: React.FC<{ session: ExamSessionState }> = ({ session }) => {
  const {
    quizInfo, attempt, answeredCount, syncStatus, isOffline, remainingSeconds,
    isCriticalTime, isFullscreen, setConfirmSubmitOpen,
    violationBanner, setViolationBanner, tabBlurCount, fullscreenExitCount, requestFullscreenSafely,
  } = session;
  if (!attempt) return null;
  return (
    <>      <header className="sticky top-0 z-30 border-b border-mm-border bg-mm-bg/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h1 className="truncate font-mm-mid text-base font-medium text-mm-heading sm:text-lg">
              {quizInfo?.title ?? "Phòng thi trực tuyến"}
            </h1>
            <p className="font-mm-ui text-xs text-mm-text-muted">
              Lượt thi #{attempt.attempt_number} · Đã làm {answeredCount}/
              {attempt.questions.length} câu
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Autosave Badge */}
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mm-ui text-xs font-medium ${
                syncStatus === "offline"
                  ? "bg-mm-warning-bg text-mm-warning"
                  : syncStatus === "error"
                    ? "bg-mm-danger-bg text-mm-danger"
                    : syncStatus === "saving"
                      ? "bg-mm-blue-light/30 text-mm-blue-hover"
                      : "bg-mm-success-bg text-mm-success"
              }`}
            >
              {syncStatus === "offline" ? (
                <>
                  <CloudOff className="h-3.5 w-3.5" />
                  <span>Lưu cục bộ (Offline)</span>
                </>
              ) : syncStatus === "saving" ? (
                <span>Đang đồng bộ...</span>
              ) : syncStatus === "error" ? (
                <span>Chờ đồng bộ lại</span>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Đã lưu tự động</span>
                </>
              )}
            </div>

            {/* Countdown Clock */}
            <div
              className={`inline-flex items-center gap-1.5 rounded-mm-btn border px-3.5 py-1.5 font-mm-mono text-base font-medium ${
                isCriticalTime
                  ? "animate-pulse border-mm-danger bg-mm-danger-bg text-mm-danger"
                  : "border-mm-border bg-mm-divider/40 text-mm-heading"
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{formatCountdown(remainingSeconds)}</span>
            </div>

            {!isFullscreen && (
              <MmButton
                variant="secondary"
                size="sm"
                onClick={() => void requestFullscreenSafely()}
              >
                <Maximize2 className="h-4 w-4" />
                <span className="hidden sm:inline">Toàn màn hình</span>
              </MmButton>
            )}

            <MmButton
              variant="brand"
              size="sm"
              onClick={() => setConfirmSubmitOpen(true)}
            >
              <Send className="h-4 w-4" />
              <span>Nộp bài</span>
            </MmButton>
          </div>
        </div>
      </header>

      {/* Banners: Offline E-10 & Proctoring Violations */}
      <div className="mx-auto max-w-7xl space-y-2 px-4 pt-4 sm:px-6">
        {isOffline && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-mm-panel border border-mm-warning/40 bg-mm-warning-bg px-4 py-3 text-mm-warning"
          >
            <WifiOff className="h-4 w-4 shrink-0" />
            <span className="font-mm-ui text-sm font-medium">
              [E-10] Mất kết nối mạng! Đáp án của bạn vẫn đang được lưu an toàn trên thiết bị và sẽ tự động đồng bộ ngay khi có mạng trở lại.
            </span>
          </div>
        )}

        {violationBanner && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-mm-panel border border-mm-danger/30 bg-mm-danger-bg px-4 py-3 text-mm-danger"
          >
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span className="font-mm-ui text-sm">
                {violationBanner} (Chuyển tab: {tabBlurCount} · Thoát Fullscreen:{" "}
                {fullscreenExitCount})
              </span>
            </div>
            <div className="flex items-center gap-2">
              {!isFullscreen && (
                <MmButton
                  variant="danger"
                  size="sm"
                  onClick={() => void requestFullscreenSafely()}
                >
                  Bật lại toàn màn hình
                </MmButton>
              )}
              <button
                type="button"
                onClick={() => setViolationBanner(null)}
                className="font-mm-ui text-xs underline"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
