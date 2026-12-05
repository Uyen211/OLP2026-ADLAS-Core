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
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../../../../../stores/authStore";
import { examinationService } from "../../../../../services/examinationService";
import { ApiError } from "../../../../../services/httpClient";
import { notifyExamState, rememberExamCourse } from "../../../../../stores/examGuard";
import type {
  AttemptStartResponse,
  StudentAnswersMap, ViolationEventPayload,
} from "../../../../../types/examination";
import { showToast } from "../../../components/Toast";
import { getDraftStorageKey, getLastSubmissionStorageKey } from "../examHelpers";
import { hasAnswerValue, mergeAttemptWithLocalDraft, writeLocalDraft } from "./examSessionUtils";
import { useExamGateLoader } from "./useExamGateLoader";
import { useExamOnlineSync } from "./useExamOnlineSync";
import { useExamProctoring } from "./useExamProctoring";

export type SyncStatus = "idle" | "saving" | "saved" | "offline" | "error";

export function useExamSession(courseId: string, quizId: string) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.me);
  const actor = user?.id ?? null;
  const { quizInfo, activeSession, loadingGate, gateError, setGateError } = useExamGateLoader(quizId);
  const [passcodeInput, setPasscodeInput] = useState("");
  const [starting, setStarting] = useState(false);

  // Active exam state
  const [attempt, setAttempt] = useState<AttemptStartResponse | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<StudentAnswersMap>({});
  const [flagged, setFlagged] = useState<string[]>([]);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [violationBanner, setViolationBanner] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(
    Boolean(document.fullscreenElement)
  );
  const [tabBlurCount, setTabBlurCount] = useState(0);
  const [fullscreenExitCount, setFullscreenExitCount] = useState(0);

  // Submit modal state
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Mutable refs for race-free 2-tier autosave
  const seqRef = useRef(0);
  const answersRef = useRef<StudentAnswersMap>({});
  const flaggedRef = useRef<string[]>([]);
  const pendingTabBlurDeltaRef = useRef(0);
  const pendingFullscreenDeltaRef = useRef(0);
  const pendingViolationRef = useRef<ViolationEventPayload | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    flaggedRef.current = flagged;
  }, [flagged]);

  // Flush current state to POST /autosave
  const flushAutosave = useCallback(
    async (submissionId: string) => {
      if (!navigator.onLine) {
        setIsOffline(true);
        setSyncStatus("offline");
        return;
      }

      const currentSeq = Math.max(1, seqRef.current);
      seqRef.current = currentSeq;

      const tabDelta = pendingTabBlurDeltaRef.current;
      const fsDelta = pendingFullscreenDeltaRef.current;
      const violationEvent = pendingViolationRef.current;

      pendingTabBlurDeltaRef.current = 0;
      pendingFullscreenDeltaRef.current = 0;
      pendingViolationRef.current = null;

      setSyncStatus("saving");
      try {
        const res = await examinationService.autosaveAttempt(submissionId, {
          seq_num: currentSeq,
          answers: answersRef.current,
          flagged_questions: flaggedRef.current,
          tab_blur_delta: tabDelta,
          fullscreen_exit_delta: fsDelta,
          violation_event: violationEvent,
        });
        setRemainingSeconds(res.remaining_seconds);
        setTabBlurCount(res.tab_blur_count);
        setFullscreenExitCount(res.fullscreen_exit_count);
        setIsOffline(false);
        setSyncStatus("saved");
      } catch (err) {
        // Restore unsent violation deltas if network dropped
        pendingTabBlurDeltaRef.current += tabDelta;
        pendingFullscreenDeltaRef.current += fsDelta;
        if (violationEvent && !pendingViolationRef.current) {
          pendingViolationRef.current = violationEvent;
        }

        if (err instanceof ApiError && err.code === "NETWORK_ERROR") {
          setIsOffline(true);
          setSyncStatus("offline");
        } else if (err instanceof ApiError && (err.code === "E-EXAM-CLOSED" || err.status === 403 || err.status === 409)) {
          setSyncStatus("error");
          const msg = err.message || "Phiên thi đã bị đóng hoặc dừng bởi giảng viên.";
          setViolationBanner(msg);
          showToast("error", msg);
        } else {
          setSyncStatus("error");
        }
      }
    },
    []
  );

  // Schedule 2-tier autosave: immediate localStorage + 300ms debounced server POST
  const persistAndScheduleSync = useCallback(
    (nextAnswers: StudentAnswersMap, nextFlagged: string[]) => {
      if (!attempt) return;
      const nextSeq = seqRef.current + 1;
      seqRef.current = nextSeq;
      answersRef.current = nextAnswers;
      flaggedRef.current = nextFlagged;

      writeLocalDraft({
        submission_id: attempt.submission_id,
        quiz_id: attempt.quiz_id,
        seq_num: nextSeq,
        answers: nextAnswers,
        flagged_questions: nextFlagged,
        updated_at: new Date().toISOString(),
      });

      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }

      if (!navigator.onLine) {
        setIsOffline(true);
        setSyncStatus("offline");
        return;
      }

      setSyncStatus("saving");
      debounceTimerRef.current = window.setTimeout(() => {
        void flushAutosave(attempt.submission_id);
      }, 300);
    },
    [attempt, flushAutosave]
  );

  const requestFullscreenSafely = useCallback(async () => {
    try {
      const docEl = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
      if (!document.fullscreenElement) {
        if (docEl.requestFullscreen) {
          await docEl.requestFullscreen();
        } else if (docEl.webkitRequestFullscreen) {
          await docEl.webkitRequestFullscreen();
        }
      }
      if (document.fullscreenElement) {
        setIsFullscreen(true);
        setViolationBanner(null);
      }
    } catch {
      showToast("warning", "Trình duyệt đang chặn toàn màn hình tự động. Bạn có thể nhấn phím F11 để bật toàn màn hình.");
    }
  }, []);

  const handleStartExam = async (event: React.FormEvent) => {
    event.preventDefault();
    setGateError(null);
    setStarting(true);

    if (quizInfo?.strict_mode_enabled) await requestFullscreenSafely();

    try {
      const started = await examinationService.startOrResumeAttempt(quizId, {
        passcode: passcodeInput.trim() || null,
      });

      localStorage.setItem(
        getLastSubmissionStorageKey(started.quiz_id),
        started.submission_id
      );

      const { initialAnswers, initialFlagged, initialSeq, shouldPushLocalToServer } = mergeAttemptWithLocalDraft(started);

      seqRef.current = initialSeq;
      answersRef.current = initialAnswers;
      flaggedRef.current = initialFlagged;

      setAttempt(started);
      setAnswers(initialAnswers);
      setFlagged(initialFlagged);
      setRemainingSeconds(started.remaining_seconds);
      setCurrentIdx(0);
      setSyncStatus("saved");
      autoSubmittedRef.current = false;
      if (actor && started.security_mode !== "PRACTICE") notifyExamState(actor, true);

      if (shouldPushLocalToServer) {
        showToast(
          "info",
          "Đã khôi phục bản nháp mới hơn từ thiết bị và đồng bộ lên máy chủ."
        );
        void flushAutosave(started.submission_id);
      } else if (started.resumed) {
        showToast("info", "Đã khôi phục phiên thi đang làm dở của bạn.");
      }
    } catch (err) {
      setGateError(
        err instanceof ApiError
          ? err.message
          : "Không thể bắt đầu phiên thi. Vui lòng thử lại."
      );
    } finally {
      setStarting(false);
    }
  };

  // Final submit handler
  const handleFinalSubmit = useCallback(
    async (isAutoTimeout = false) => {
      if (!attempt || submitting) return;
      setSubmitting(true);
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      try {
        const res = await examinationService.submitAttempt(attempt.submission_id, {
          answers: answersRef.current,
          flagged_questions: flaggedRef.current,
        });
        localStorage.removeItem(getDraftStorageKey(attempt.submission_id));
        localStorage.setItem(
          getLastSubmissionStorageKey(attempt.quiz_id),
          res.submission_id
        );

        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => undefined);
        }

        showToast(
          "success",
          isAutoTimeout
            ? "Hết thời gian làm bài! Hệ thống đã tự động nộp bài của bạn."
            : "Đã nộp bài thi thành công!"
        );
        if (actor) {
          rememberExamCourse(actor, courseId);
          notifyExamState(actor);
        }
        navigate(
          `/courses/${courseId}/exams/${quizId}/result?submissionId=${res.submission_id}`,
          { replace: true }
        );
      } catch (err) {
        showToast(
          "error",
          err instanceof ApiError
            ? err.message
            : "Không thể nộp bài thi. Dữ liệu vẫn được lưu trên thiết bị."
        );
        setSubmitting(false);
      }
    },
    [actor, attempt, submitting, navigate, courseId, quizId]
  );

  useExamOnlineSync({
    attempt, autoSubmittedRef, debounceTimerRef, setRemainingSeconds,
    setIsOffline, setSyncStatus, handleFinalSubmit, flushAutosave,
  });

  useExamProctoring({
    attempt, setViolationBanner, setIsFullscreen,
    pendingTabBlurDeltaRef, pendingFullscreenDeltaRef, pendingViolationRef, seqRef, flushAutosave,
  });

  const currentQuestion = attempt?.questions[currentIdx] ?? null;

  const answeredCount = useMemo(() => {
    if (!attempt) return 0;
    return attempt.questions.filter((q) => hasAnswerValue(answers[q.id])).length;
  }, [attempt, answers]);

  const handleSelectSingle = (questionId: string, optionKey: string) => {
    const nextAnswers: StudentAnswersMap = { ...answers, [questionId]: optionKey };
    setAnswers(nextAnswers);
    persistAndScheduleSync(nextAnswers, flagged);
  };

  const handleEssayChange = (questionId: string, text: string) => {
    const nextAnswers: StudentAnswersMap = { ...answers, [questionId]: text };
    setAnswers(nextAnswers);
    persistAndScheduleSync(nextAnswers, flagged);
  };

  const handleToggleMulti = (questionId: string, optionKey: string) => {
    const existing = answers[questionId];
    const currentList = Array.isArray(existing)
      ? existing
      : typeof existing === "string" && existing
        ? [existing]
        : [];
    const nextList = currentList.includes(optionKey)
      ? currentList.filter((k) => k !== optionKey)
      : [...currentList, optionKey];
    const nextAnswers: StudentAnswersMap = { ...answers, [questionId]: nextList };
    setAnswers(nextAnswers);
    persistAndScheduleSync(nextAnswers, flagged);
  };

  const handleToggleFlag = (questionId: string) => {
    const nextFlagged = flagged.includes(questionId)
      ? flagged.filter((id) => id !== questionId)
      : [...flagged, questionId];
    setFlagged(nextFlagged);
    persistAndScheduleSync(answers, nextFlagged);
  };
  const isCriticalTime = remainingSeconds < 300;
  const unansweredCount = attempt ? attempt.questions.length - answeredCount : 0;

  return {
    quizInfo, activeSessionInfo: activeSession, loadingGate, gateError,
    passcode: passcodeInput, setPasscode: setPasscodeInput, starting,
    attempt, currentIdx, setCurrentIdx, answers, flaggedIds: flagged, remainingSeconds,
    syncStatus, isOffline, submitting,
    confirmSubmitOpen: submitModalOpen, setConfirmSubmitOpen: setSubmitModalOpen,
    violationBanner, setViolationBanner, tabBlurCount, fullscreenExitCount, isFullscreen,
    currentQuestion, answeredCount, isCriticalTime, unansweredCount,
    handleStartExam, handleFinalSubmit, requestFullscreenSafely,
    handleSelectSingle, handleEssayChange, handleToggleMulti, handleToggleFlag,
  };
}
export type ExamSessionState = ReturnType<typeof useExamSession>;
