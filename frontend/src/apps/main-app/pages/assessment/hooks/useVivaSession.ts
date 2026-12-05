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

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { assessmentService } from "../../../../../services/assessmentService";
import type { VivaQuestion, VivaStartResponse, VivaViolationLog } from "../../../../../types/assessment";
import { toast } from "../../../components/Toast";
import { resolveErrorMessage } from "../../../constants/errorMessages";

export function useVivaSession(submissionId?: string) {
  const [sessionData, setSessionData] = useState<VivaStartResponse | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<VivaQuestion | null>(null);
  const [loading, setLoading] = useState(true);
  const [isCompleted, setIsCompleted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [answerText, setAnswerText] = useState("");
  const [questionStartTime, setQuestionStartTime] = useState<number>(Date.now());
  const [showBriefingModal, setShowBriefingModal] = useState(true);
  const [briefingAccepted, setBriefingAccepted] = useState(false);
  const [shakeInput, setShakeInput] = useState(false);
  const [windowBlurWarning, setWindowBlurWarning] = useState(false);
  const [lastBlurTimestamp, setLastBlurTimestamp] = useState("");
  const [preparingSession, setPreparingSession] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [showViolationsModal, setShowViolationsModal] = useState(false);
  const [violationLogs, setViolationLogs] = useState<VivaViolationLog[]>([]);
  const [remainingSeconds, setRemainingSeconds] = useState(900);

  const preparingStartedAt = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const handleTimeExpireRef = useRef<() => void>(() => {});

  const wordCount = useMemo(() => {
    const trimmed = answerText.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [answerText]);

  const initSession = useCallback(async (shouldStart = false) => {
    if (!submissionId) return;
    try {
      setLoading(true);
      setPreparingSession(false);
      setSessionError(null);
      const state = await assessmentService.getVivaState(submissionId).catch(() => null);
      if (state?.status === "PREPARING" || state?.status === "GENERATING") {
        preparingStartedAt.current ??= Date.now();
        if (Date.now() - preparingStartedAt.current >= 120_000) {
          setSessionError("Hệ thống chưa chuẩn bị xong bộ câu hỏi sau 2 phút. Bạn có thể thử tải lại hoặc quay về bài nộp.");
          setPreparingSession(false);
          return;
        }
        setPreparingSession(true);
        return;
      }
      if (state?.status === "COMPLETED" || state?.status === "TIMEOUT") {
        setIsCompleted(true);
        setShowBriefingModal(false);
        return;
      }
      if (state?.status === "FAILED") {
        setSessionError("Hệ thống gặp lỗi khi chuẩn bị câu hỏi vấn đáp. Vui lòng thử lại hoặc liên hệ giảng viên.");
        return;
      }
      if (state?.status === "HUMAN_REVIEW") {
        setSessionError("Bài nộp đã được chuyển sang chế độ chờ giảng viên chấm thủ công.");
        return;
      }
      if (!shouldStart && !briefingAccepted) {
        return;
      }
      const data = await assessmentService.startVivaSession(submissionId);
      preparingStartedAt.current = null;
      setSessionData(data);
      if (data.status === "FAILED") {
        setSessionError("Hệ thống gặp lỗi khi chuẩn bị câu hỏi vấn đáp. Vui lòng thử lại hoặc liên hệ giảng viên.");
        return;
      }
      if (data.status === "HUMAN_REVIEW") {
        setSessionError("Bài nộp đã được chuyển sang chế độ chờ giảng viên chấm thủ công.");
        return;
      }
      setCurrentQuestion(data.question ?? null);
      setRemainingSeconds(
        typeof data.remaining_seconds === "number"
          ? data.remaining_seconds
          : data.total_duration_seconds || 900
      );
      setQuestionStartTime(Date.now());
      if (data.violation_logs) setViolationLogs(data.violation_logs);
      if (data.status === "COMPLETED" || data.status === "TIMEOUT" || data.status === "EXPIRED") {
        setIsCompleted(true);
        setShowBriefingModal(false);
      }
    } catch (err: any) {
      if (err?.code === "E-VIVA-03" || err?.code === "E-VIVA-04") {
        setPreparingSession(false);
        setIsCompleted(true);
        setShowBriefingModal(false);
        return;
      }
      if (err?.code === "E-VIVA-PREPARING") {
        preparingStartedAt.current ??= Date.now();
        if (Date.now() - preparingStartedAt.current >= 120_000) {
          setSessionError("Hệ thống chưa chuẩn bị xong bộ câu hỏi sau 2 phút. Bạn có thể thử tải lại hoặc quay về bài nộp.");
          setPreparingSession(false);
          return;
        }
        setPreparingSession(true);
        return;
      }
      setPreparingSession(false);
      setSessionError(resolveErrorMessage(err?.code, err?.message || "Không thể khởi tạo phiên vấn đáp Viva."));
    } finally {
      setLoading(false);
    }
  }, [submissionId, briefingAccepted]);

  useEffect(() => {
    void initSession(briefingAccepted);
  }, [initSession, briefingAccepted]);

  useEffect(() => {
    if (!preparingSession) return;
    const retryTimer = window.setTimeout(() => void initSession(briefingAccepted), 4000);
    return () => window.clearTimeout(retryTimer);
  }, [preparingSession, initSession, briefingAccepted]);

  useEffect(() => {
    if (!submissionId || !briefingAccepted || isCompleted) return;
    const onPageHide = () => {
      const token = localStorage.getItem("adlas_access_token") || localStorage.getItem("access_token");
      if (token) {
        void fetch(`/api/v1/assessments/submissions/${submissionId}/viva/abandon`, {
          method: "POST",
          keepalive: true,
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      if (!isCompleted) {
        void assessmentService.abandonVivaSession(submissionId).catch(() => {});
      }
    };
  }, [submissionId, briefingAccepted, isCompleted]);

  const handleTimeExpire = useCallback(async () => {
    if (!submissionId) return;
    toast.error("Hết giờ làm bài vấn đáp! Hệ thống đang tự động niêm phong phiên thi...");
    try {
      const timeSpent = Math.max(0, Math.floor((Date.now() - questionStartTime) / 1000));
      const result = await assessmentService.timeoutVivaSession(submissionId, {
        question_id: currentQuestion?.id,
        answer_text: answerText.trim() || undefined,
        time_spent_seconds: timeSpent,
      });
      if (result.is_completed) setIsCompleted(true);
      else await initSession();
    } catch {
      toast.error("Chưa nhận được xác nhận kết thúc từ máy chủ. Hãy kết nối lại hoặc tải lại phòng thi để đồng bộ trạng thái.");
      await initSession();
    }
  }, [submissionId, currentQuestion, answerText, questionStartTime, initSession]);

  useEffect(() => {
    handleTimeExpireRef.current = () => void handleTimeExpire();
  }, [handleTimeExpire]);

  useEffect(() => {
    if (!briefingAccepted || isCompleted) return;
    timerRef.current = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          handleTimeExpireRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [briefingAccepted, isCompleted]);

  useEffect(() => {
    if (!briefingAccepted || isCompleted) return;
    const handleBlur = () => {
      const nowIso = new Date().toISOString();
      setViolationLogs((prev) => [
        { type: "WINDOW_BLUR", timestamp: nowIso, details: { reason: "Mất tiêu điểm cửa sổ / Chuyển tab hoặc ứng dụng" } },
        ...prev,
      ]);
      setLastBlurTimestamp(new Date().toLocaleTimeString("vi-VN"));
      setWindowBlurWarning(true);
      if (submissionId) {
        assessmentService
          .recordSecurityViolation(submissionId, { violation_type: "WINDOW_BLUR", details: { timestamp: nowIso } })
          .catch(() => {});
      }
    };
    window.addEventListener("blur", handleBlur);
    return () => window.removeEventListener("blur", handleBlur);
  }, [briefingAccepted, isCompleted, submissionId]);

  const triggerPasteBlock = useCallback((e: React.SyntheticEvent) => {
    e.preventDefault();
    setShakeInput(true);
    const nowIso = new Date().toISOString();
    setViolationLogs((prev) => [
      { type: "PASTE_ATTEMPT", timestamp: nowIso, details: { reason: "Cố gắng dán nội dung từ Clipboard (Ctrl+V / Paste)" } },
      ...prev,
    ]);
    toast.error(resolveErrorMessage("E-9"));
    if (submissionId) {
      assessmentService
        .recordSecurityViolation(submissionId, { violation_type: "PASTE_ATTEMPT", details: { timestamp: nowIso } })
        .catch(() => {});
    }
    setTimeout(() => setShakeInput(false), 600);
  }, [submissionId]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") || (e.shiftKey && e.key === "Insert")) {
      triggerPasteBlock(e);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!currentQuestion || !submissionId) return;
    if (wordCount < 50) {
      toast.error(resolveErrorMessage("E-VIVA-WORD-COUNT"));
      textareaRef.current?.focus();
      return;
    }
    try {
      setSubmitting(true);
      const timeSpent = Math.max(0, Math.floor((Date.now() - questionStartTime) / 1000));
      const res = await assessmentService.submitVivaAnswer(submissionId, {
        question_id: currentQuestion.id,
        answer_text: answerText.trim(),
        time_spent_seconds: timeSpent,
      });
      toast.success("Đã ghi nhận câu trả lời!");
      if (res.is_completed || !res.next_question) setIsCompleted(true);
      else {
        setCurrentQuestion(res.next_question);
        setAnswerText("");
        setQuestionStartTime(Date.now());
        textareaRef.current?.focus();
      }
    } catch (err: any) {
      toast.error(resolveErrorMessage(err?.code, err?.message || "Lỗi khi gửi câu trả lời."));
    } finally {
      setSubmitting(false);
    }
  };

  const formattedTime = useMemo(() => {
    const mins = Math.floor(remainingSeconds / 60);
    const secs = remainingSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }, [remainingSeconds]);

  return {
    sessionData, currentQuestion, loading, isCompleted, submitting,
    answerText, setAnswerText, showBriefingModal, setShowBriefingModal,
    setBriefingAccepted, setQuestionStartTime, shakeInput,
    windowBlurWarning, setWindowBlurWarning, lastBlurTimestamp,
    preparingSession, sessionError, showViolationsModal, setShowViolationsModal,
    violationLogs, remainingSeconds, formattedTime, wordCount, textareaRef,
    initSession, triggerPasteBlock, handleKeyDown, handleSubmitAnswer,
  };
}
