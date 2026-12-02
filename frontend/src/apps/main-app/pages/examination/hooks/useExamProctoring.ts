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

import { useEffect, useRef } from "react";
import type { AttemptStartResponse, ViolationEventPayload } from "../../../../../types/examination";
import { showToast } from "../../../components/Toast";

export function useExamProctoring(params: {
  attempt: AttemptStartResponse | null;
  setViolationBanner: (msg: string | null) => void;
  setIsFullscreen: (v: boolean) => void;
  pendingTabBlurDeltaRef: React.MutableRefObject<number>;
  pendingFullscreenDeltaRef: React.MutableRefObject<number>;
  pendingViolationRef: React.MutableRefObject<ViolationEventPayload | null>;
  seqRef: React.MutableRefObject<number>;
  flushAutosave: (submissionId: string) => Promise<void>;
}) {
  const {
    attempt, setViolationBanner, setIsFullscreen, pendingTabBlurDeltaRef,
    pendingFullscreenDeltaRef, pendingViolationRef, seqRef, flushAutosave,
  } = params;
  const lastBlurEventAtRef = useRef<number>(0);

  useEffect(() => {
    if (!attempt) return;
    if (attempt.security_mode === "PRACTICE" || !attempt.strict_mode_enabled) return;

    const submissionId = attempt.submission_id;
    const isControlled = attempt.security_mode === "CONTROLLED";

    const reportViolation = (
      type: ViolationEventPayload["type"],
      message: string,
      opts: { tabBlur?: boolean; fsExit?: boolean }
    ) => {
      setViolationBanner(message);
      if (opts.tabBlur) pendingTabBlurDeltaRef.current += 1;
      if (opts.fsExit) pendingFullscreenDeltaRef.current += 1;
      pendingViolationRef.current = { type, timestamp: new Date().toISOString(), detail: message };
      seqRef.current += 1;
      void flushAutosave(submissionId);
    };

    const handleBlurOrHidden = (isHidden: boolean) => {
      const now = Date.now();
      if (now - lastBlurEventAtRef.current < 500) return;
      lastBlurEventAtRef.current = now;
      reportViolation(
        "TAB_BLUR",
        isHidden
          ? "Cảnh báo chuyển tab / ẩn cửa sổ thi! Hệ thống đã ghi nhận vào nhật ký giám sát."
          : "Cảnh báo rời tiêu điểm cửa sổ phòng thi! Hành vi này đã được ghi nhận.",
        { tabBlur: true }
      );
    };

    const handleVisibilityChange = () => {
      if (document.hidden) handleBlurOrHidden(true);
    };

    const handleWindowBlur = () => {
      if (!document.hidden) handleBlurOrHidden(false);
    };

    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active) {
        reportViolation(
          "FULLSCREEN_EXIT",
          "Bạn vừa thoát chế độ toàn màn hình (Fullscreen). Vui lòng bật lại toàn màn hình để tiếp tục.",
          { fsExit: true }
        );
      }
    };

    const handleBlockClipboard = (event: ClipboardEvent) => {
      if (!isControlled) return;
      event.preventDefault();
      showToast("error", "Chế độ phòng thi giám sát chặt (CONTROLLED) không cho phép sao chép hoặc dán nội dung.");
      reportViolation("COPY_PASTE_ATTEMPT", "Hành vi sao chép/dán bị chặn trong chế độ CONTROLLED.", {});
    };

    const handleBlockContextMenu = (event: MouseEvent) => {
      if (!isControlled) return;
      event.preventDefault();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("copy", handleBlockClipboard);
    document.addEventListener("paste", handleBlockClipboard);
    document.addEventListener("cut", handleBlockClipboard);
    document.addEventListener("contextmenu", handleBlockContextMenu);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("copy", handleBlockClipboard);
      document.removeEventListener("paste", handleBlockClipboard);
      document.removeEventListener("cut", handleBlockClipboard);
      document.removeEventListener("contextmenu", handleBlockContextMenu);
    };
  }, [attempt, flushAutosave, pendingFullscreenDeltaRef, pendingTabBlurDeltaRef, pendingViolationRef, seqRef, setIsFullscreen, setViolationBanner]);
}
