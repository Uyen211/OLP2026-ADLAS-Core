// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudOff,
  Flag,
  KeyRound,
  Maximize2,
  Send,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { examinationService } from "../../../../services/examinationService";
import { ApiError } from "../../../../services/httpClient";
import type {
  ActiveSessionResponse,
  AttemptStartResponse,
  LocalExamDraft,
  QuizDetailResponse,
  StudentAnswersMap,
  ViolationEventPayload,
} from "../../../../types/examination";
import { FocusSandboxShell } from "../../../../components/layouts";
import { Badge, Button, Card, Input, Modal } from "../../../../components/ui";
import { MathCodeContent } from "../../components/MathCodeContent";
import { showToast } from "../../components/Toast";
import {
  formatCountdown,
  formatDateTime,
  getDraftStorageKey,
  getLastSubmissionStorageKey,
  QUESTION_TYPE_LABELS,
  SECURITY_MODE_LABELS,
  toNumeric,
} from "./examHelpers";

type SyncStatus = "idle" | "saving" | "saved" | "offline" | "error";

function readLocalDraft(submissionId: string): LocalExamDraft | null {
  try {
    const raw = localStorage.getItem(getDraftStorageKey(submissionId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalExamDraft>;
    if (
      parsed &&
      parsed.submission_id === submissionId &&
      typeof parsed.seq_num === "number" &&
      parsed.answers &&
      typeof parsed.answers === "object"
    ) {
      return {
        submission_id: parsed.submission_id,
        quiz_id: String(parsed.quiz_id ?? ""),
        seq_num: parsed.seq_num,
        answers: parsed.answers as StudentAnswersMap,
        flagged_questions: Array.isArray(parsed.flagged_questions)
          ? parsed.flagged_questions.filter((v): v is string => typeof v === "string")
          : [],
        updated_at: String(parsed.updated_at ?? new Date().toISOString()),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeLocalDraft(draft: LocalExamDraft): void {
  try {
    localStorage.setItem(getDraftStorageKey(draft.submission_id), JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function hasAnswerValue(value: string | string[] | undefined): boolean {
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return false;
}

export const ExamTakingPage: React.FC = () => {
  const { courseId = "", quizId = "" } = useParams<{
    courseId: string;
    quizId: string;
  }>();
  const navigate = useNavigate();

  // Pre-exam gate state
  const [quizInfo, setQuizInfo] = useState<QuizDetailResponse | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveSessionResponse | null>(
    null
  );
  const [loadingGate, setLoadingGate] = useState(true);
  const [passcodeInput, setPasscodeInput] = useState("");
  const [starting, setStarting] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);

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

  // Load quiz metadata & active session status for the gate
  useEffect(() => {
    if (!quizId) return;
    let mounted = true;
    setLoadingGate(true);
    Promise.all([
      examinationService.getQuizDetail(quizId),
      examinationService.getActiveSession(quizId).catch(() => null),
    ])
      .then(([detail, session]) => {
        if (!mounted) return;
        setQuizInfo(detail);
        setActiveSession(session);
      })
      .catch((err) => {
        if (!mounted) return;
        setGateError(
          err instanceof ApiError
            ? err.message
            : "Không thể tải thông tin phòng thi."
        );
      })
      .finally(() => {
        if (mounted) setLoadingGate(false);
      });

    return () => {
      mounted = false;
    };
  }, [quizId]);

  // Flush current state to POST /autosave
  const flushAutosave = useCallback(async (submissionId: string) => {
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
      } else {
        setSyncStatus("error");
      }
    }
  }, []);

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
      if (
        !document.fullscreenElement &&
        document.documentElement.requestFullscreen
      ) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Some browsers restrict fullscreen in headless or embedded contexts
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

      // Resume Exam: compare localStorage seq_num vs server seq_num
      const localDraft = readLocalDraft(started.submission_id);
      let initialAnswers: StudentAnswersMap = started.student_answers ?? {};
      let initialFlagged: string[] = started.flagged_questions ?? [];
      let initialSeq = started.seq_num ?? 0;
      let shouldPushLocalToServer = false;

      if (localDraft && localDraft.seq_num > initialSeq) {
        initialAnswers = localDraft.answers;
        initialFlagged = localDraft.flagged_questions;
        initialSeq = localDraft.seq_num;
        shouldPushLocalToServer = true;
      } else {
        writeLocalDraft({
          submission_id: started.submission_id,
          quiz_id: started.quiz_id,
          seq_num: initialSeq,
          answers: initialAnswers,
          flagged_questions: initialFlagged,
          updated_at: new Date().toISOString(),
        });
      }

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
    [attempt, submitting, navigate, courseId, quizId]
  );

  // Server-synced countdown timer
  useEffect(() => {
    if (!attempt) return;
    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          if (!autoSubmittedRef.current) {
            autoSubmittedRef.current = true;
            void handleFinalSubmit(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [attempt, handleFinalSubmit]);

  // Online / Offline listeners for E-10 banner & automatic re-sync
  useEffect(() => {
    if (!attempt) return;
    const handleOffline = () => {
      setIsOffline(true);
      setSyncStatus("offline");
    };
    const handleOnline = () => {
      setIsOffline(false);
      showToast(
        "info",
        "Đã khôi phục kết nối mạng. Đang đồng bộ bản nháp lên máy chủ…"
      );
      void flushAutosave(attempt.submission_id);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [attempt, flushAutosave]);

  // Proctoring listeners: visibilitychange, blur, fullscreenchange, and copy/paste/contextmenu lock
  useEffect(() => {
    if (!attempt) return;
    const submissionId = attempt.submission_id;
    if (!attempt.strict_mode_enabled) return;
    const isControlled = attempt.security_mode === "CONTROLLED";

    const reportViolation = (
      type: ViolationEventPayload["type"],
      message: string,
      opts: { tabBlur?: boolean; fsExit?: boolean }
    ) => {
      setViolationBanner(message);
      if (opts.tabBlur) pendingTabBlurDeltaRef.current += 1;
      if (opts.fsExit) pendingFullscreenDeltaRef.current += 1;
      pendingViolationRef.current = {
        type,
        timestamp: new Date().toISOString(),
        detail: message,
      };
      seqRef.current += 1;
      void flushAutosave(submissionId);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        reportViolation(
          "TAB_BLUR",
          "Cảnh báo chuyển tab / ẩn cửa sổ thi! Hệ thống đã ghi nhận vào nhật ký giám sát.",
          { tabBlur: true }
        );
      }
    };

    const handleWindowBlur = () => {
      if (!document.hidden) {
        reportViolation(
          "TAB_BLUR",
          "Cảnh báo rời tiêu điểm cửa sổ phòng thi! Hành vi này đã được ghi nhận.",
          { tabBlur: true }
        );
      }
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
      showToast(
        "error",
        "Chế độ phòng thi giám sát chặt (CONTROLLED) không cho phép sao chép hoặc dán nội dung."
      );
      reportViolation(
        "COPY_PASTE_ATTEMPT",
        "Hành vi sao chép/dán bị chặn trong chế độ CONTROLLED.",
        {}
      );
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
  }, [attempt, flushAutosave]);

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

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

  // Pre-exam Gate Screen
  if (!attempt) {
    return (
      <FocusSandboxShell
        title={quizInfo?.title ?? "Phòng thi trực tuyến"}
        subtitle="Cổng xác nhận trước khi làm bài"
      >
        <div className="mx-auto max-w-xl space-y-5 py-4">
          <Link
            to={`/courses/${courseId}/exams`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Quay lại danh sách kỳ thi</span>
          </Link>

          <Card
            padding="lg"
            className="rounded-[var(--radius-xl)] border-[var(--border-default)] shadow-xs"
          >
            {loadingGate ? (
              <div className="space-y-3 py-8" role="status" aria-live="polite">
                <div className="h-7 w-2/3 rounded-[var(--radius-md)] bg-sky-mist" />
                <div className="h-24 rounded-[var(--radius-md)] bg-sky-whisper" />
              </div>
            ) : !quizInfo ? (
              <div className="py-8 text-center" role="alert">
                <AlertCircle
                  className="mx-auto mb-3 h-10 w-10 text-semantic-danger"
                  aria-hidden="true"
                />
                <p className="text-sm text-ink-secondary">
                  {gateError || "Không tìm thấy thông tin kỳ thi."}
                </p>
              </div>
            ) : (
              <form onSubmit={handleStartExam} className="space-y-5">
                <div>
                  <div className="mb-2.5 flex flex-wrap items-center gap-2">
                    <Badge
                      variant="info"
                      icon={<ShieldCheck className="h-3.5 w-3.5" />}
                    >
                      {SECURITY_MODE_LABELS[quizInfo.security_mode]}
                    </Badge>
                    <Badge variant="neutral" icon={<Clock className="h-3.5 w-3.5" />}>
                      <span className="font-mono tabular-nums">
                        {quizInfo.time_limit_mins} phút · {quizInfo.question_count} câu
                      </span>
                    </Badge>
                  </div>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
                    {quizInfo.title}
                  </h2>
                  <p className="mt-1.5 text-xs text-ink-secondary font-mono tabular-nums">
                    Thời gian mở đề: {formatDateTime(quizInfo.available_from)} —{" "}
                    {formatDateTime(quizInfo.available_until)}
                  </p>
                </div>

                {activeSession?.has_active_session && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--status-info-border)] bg-semantic-info-bg px-4 py-3 text-ink"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-sky-link"
                      aria-hidden="true"
                    />
                    <div className="text-sm leading-relaxed">
                      Bạn đang có một phiên thi chưa nộp. Bấm tiếp tục để khôi phục bài
                      làm và bản nháp đã lưu.
                    </div>
                  </div>
                )}

                {gateError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-semantic-danger-bg px-4 py-3 text-semantic-danger"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="text-sm">{gateError}</span>
                  </div>
                )}

                <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-sky-whisper p-4 text-xs leading-relaxed text-ink-secondary">
                  <p className="mb-1.5 font-semibold text-ink">
                    Quy chế phòng thi trực tuyến ADLAS:
                  </p>
                  <ul className="list-disc space-y-1 pl-4">
                    <li>
                      Trình duyệt sẽ tự động kích hoạt chế độ toàn màn hình (Fullscreen)
                      khi bắt đầu.
                    </li>
                    <li>
                      Mọi thao tác chuyển tab, rời cửa sổ hoặc thoát Fullscreen đều được
                      ghi nhận về máy chủ.
                    </li>
                    <li>
                      Đáp án được tự động lưu tức thì trên thiết bị và đồng bộ liên tục
                      lên máy chủ (Autosave 2 tầng).
                    </li>
                  </ul>
                </div>

                {quizInfo.has_passcode && !activeSession?.has_active_session && (
                  <div className="relative">
                    <Input
                      id="exam-passcode"
                      label="Mật khẩu phòng thi (Passcode)"
                      hint="Nhập đúng mật khẩu do Giảng viên cung cấp tại phòng thi"
                      required
                      type="text"
                      autoFocus
                      value={passcodeInput}
                      onChange={(e) => setPasscodeInput(e.target.value)}
                      placeholder="Nhập mật khẩu phòng thi…"
                      className="font-mono pl-9"
                      rightElement={
                        <KeyRound
                          className="h-4 w-4 text-ink-muted pointer-events-none"
                          aria-hidden="true"
                        />
                      }
                    />
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={starting}
                  leftIcon={<Maximize2 className="h-4 w-4" />}
                  className="w-full"
                >
                  {activeSession?.has_active_session
                    ? "Tiếp tục bài thi & Bật toàn màn hình"
                    : "Bắt đầu làm bài & Bật toàn màn hình"}
                </Button>
              </form>
            )}
          </Card>
        </div>
      </FocusSandboxShell>
    );
  }

  const isCriticalTime = remainingSeconds < 300;
  const unansweredCount = attempt.questions.length - answeredCount;

  const autosaveBadge =
    syncStatus === "offline" ? (
      <Badge variant="warning" icon={<CloudOff className="h-3.5 w-3.5" />}>
        Lưu cục bộ (Offline)
      </Badge>
    ) : syncStatus === "error" ? (
      <Badge variant="danger">Chờ đồng bộ lại</Badge>
    ) : syncStatus === "saving" ? (
      <Badge variant="info">Đang đồng bộ…</Badge>
    ) : (
      <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
        Đã lưu tự động
      </Badge>
    );

  return (
    <FocusSandboxShell
      title={quizInfo?.title ?? "Phòng thi trực tuyến"}
      subtitle={`Lượt thi #${attempt.attempt_number} · Đã làm ${answeredCount}/${attempt.questions.length} câu`}
      statusNode={autosaveBadge}
      timerNode={
        <div
          className={`inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border px-3.5 py-1.5 font-mono text-base font-bold tabular-nums ${
            isCriticalTime
              ? "border-[var(--status-danger-border)] bg-semantic-danger-bg text-semantic-danger"
              : "border-[var(--border-default)] bg-sky-whisper text-ink"
          }`}
        >
          <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span
            role="timer"
            aria-label={`Thời gian còn lại ${formatCountdown(remainingSeconds)}`}
            aria-live="off"
          >
            {formatCountdown(remainingSeconds)}
          </span>
        </div>
      }
      actions={
        <div className="flex items-center gap-2">
          {!isFullscreen && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Maximize2 className="h-4 w-4" />}
              onClick={() => void requestFullscreenSafely()}
            >
              <span className="hidden sm:inline">Toàn màn hình</span>
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Send className="h-4 w-4" />}
            onClick={() => setSubmitModalOpen(true)}
          >
            Nộp bài
          </Button>
        </div>
      }
      banner={
        isOffline || violationBanner ? (
          <div className="mx-auto max-w-[1440px] space-y-2 px-4 pt-4 sm:px-6">
            {isOffline && (
              <div
                role="alert"
                className="flex items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--status-warning-border)] bg-semantic-warning-bg px-4 py-3 text-semantic-warning"
              >
                <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="text-sm font-medium text-ink">
                  [E-10] Mất kết nối mạng! Đáp án của bạn vẫn đang được lưu an toàn trên
                  thiết bị và sẽ tự động đồng bộ ngay khi có mạng trở lại.
                </span>
              </div>
            )}

            {violationBanner && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-semantic-danger-bg px-4 py-3 text-semantic-danger"
              >
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="text-sm font-medium">
                    {violationBanner} (Chuyển tab:{" "}
                    <span className="font-mono tabular-nums">{tabBlurCount}</span> · Thoát
                    Fullscreen:{" "}
                    <span className="font-mono tabular-nums">{fullscreenExitCount}</span>)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {!isFullscreen && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => void requestFullscreenSafely()}
                    >
                      Bật lại toàn màn hình
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViolationBanner(null)}
                    className="text-xs font-semibold underline underline-offset-2 hover:opacity-80"
                  >
                    Đã hiểu
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : undefined
      }
    >
      {/* Main 2-Column Exam Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Question Area */}
        <section className="space-y-4 lg:col-span-8">
          {currentQuestion && (
            <Card
              padding="lg"
              className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs"
            >
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-pill bg-navy px-3 py-1 font-mono tabular-nums text-xs font-semibold text-navy-on">
                    Câu {currentIdx + 1} / {attempt.questions.length}
                  </span>
                  <Badge variant="neutral">
                    {QUESTION_TYPE_LABELS[currentQuestion.question_type]}
                  </Badge>
                  <span className="font-mono tabular-nums text-xs font-medium text-ink-secondary">
                    {toNumeric(currentQuestion.default_points)} điểm
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleFlag(currentQuestion.id)}
                  className={`inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] ${
                    flagged.includes(currentQuestion.id)
                      ? "border-[var(--status-warning-border)] bg-semantic-warning-bg text-semantic-warning"
                      : "border-[var(--border-default)] bg-canvas text-ink-secondary hover:bg-sky-whisper hover:text-ink"
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {flagged.includes(currentQuestion.id)
                      ? "Đã cắm cờ xem lại"
                      : "Cắm cờ xem lại"}
                  </span>
                </button>
              </div>

              <div className="mb-6 max-w-[68ch]">
                <MathCodeContent
                  content={currentQuestion.question_text}
                  className="text-base leading-relaxed text-ink"
                />
              </div>

              {currentQuestion.question_type === "ESSAY" ? (
                <div className="space-y-2">
                  <label
                    htmlFor={`essay-answer-${currentQuestion.id}`}
                    className="block text-xs font-semibold text-ink-secondary"
                  >
                    Bài làm tự luận (điểm tự luận sẽ được giảng viên chấm thủ công; điểm tự
                    động tạm tính theo phần trắc nghiệm)
                  </label>
                  <textarea
                    id={`essay-answer-${currentQuestion.id}`}
                    rows={7}
                    value={
                      typeof answers[currentQuestion.id] === "string"
                        ? (answers[currentQuestion.id] as string)
                        : Array.isArray(answers[currentQuestion.id])
                          ? String((answers[currentQuestion.id] as string[])[0] ?? "")
                          : ""
                    }
                    onChange={(e) =>
                      handleEssayChange(currentQuestion.id, e.target.value)
                    }
                    placeholder="Nhập câu trả lời tự luận của bạn tại đây…"
                    className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-canvas p-4 text-base sm:text-sm text-ink placeholder:text-ink-muted leading-relaxed transition-colors hover:border-[var(--border-strong)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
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
                        aria-pressed={isSelected}
                        className={`flex w-full items-start gap-3 rounded-[var(--radius-md)] border p-4 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${
                          isSelected
                            ? "border-sky-link bg-sky-mist shadow-xs"
                            : "border-[var(--border-default)] bg-canvas hover:border-sky-cerulean hover:bg-sky-whisper"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
                            isSelected
                              ? "bg-navy text-navy-on"
                              : "bg-sky-mist text-ink"
                          }`}
                        >
                          {key}
                        </span>
                        <MathCodeContent
                          content={opt.text}
                          inline
                          className="pt-0.5 text-sm leading-relaxed text-ink"
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
                <Button
                  variant="secondary"
                  disabled={currentIdx === 0}
                  leftIcon={<ChevronLeft className="h-4 w-4" />}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                >
                  Câu trước
                </Button>

                {currentIdx < attempt.questions.length - 1 ? (
                  <Button
                    variant="primary"
                    rightIcon={<ChevronRight className="h-4 w-4" />}
                    onClick={() =>
                      setCurrentIdx((i) =>
                        Math.min(attempt.questions.length - 1, i + 1)
                      )
                    }
                  >
                    Câu tiếp theo
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    leftIcon={<Send className="h-4 w-4" />}
                    onClick={() => setSubmitModalOpen(true)}
                  >
                    Hoàn thành &amp; Nộp bài
                  </Button>
                )}
              </div>
            </Card>
          )}
        </section>

        {/* Right: Question Palette Grid */}
        <aside className="lg:col-span-4">
          <Card
            padding="md"
            className="sticky top-[76px] rounded-[var(--radius-lg)] border-[var(--border-default)] bg-sky-whisper"
          >
            <h2 className="font-display text-base font-bold text-ink">
              Bảng điều hướng câu hỏi
            </h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Bấm vào số thứ tự để chuyển nhanh tới câu hỏi
            </p>

            <div className="mt-4 grid grid-cols-5 gap-2">
              {attempt.questions.map((q, idx) => {
                const isCurrent = idx === currentIdx;
                const isFlagged = flagged.includes(q.id);
                const isAnswered = hasAnswerValue(answers[q.id]);

                let styleClass =
                  "border-[var(--border-default)] bg-canvas text-ink hover:bg-sky-mist";
                if (isFlagged) {
                  styleClass =
                    "border-[var(--status-warning-border)] bg-semantic-warning-bg text-semantic-warning";
                } else if (isAnswered) {
                  styleClass = "border-navy bg-navy text-navy-on";
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    aria-current={isCurrent ? "step" : undefined}
                    onClick={() => setCurrentIdx(idx)}
                    className={`relative flex h-10 items-center justify-center rounded-[var(--radius-md)] border font-mono tabular-nums text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] ${styleClass} ${
                      isCurrent ? "ring-2 ring-solar ring-offset-1" : ""
                    }`}
                  >
                    {idx + 1}
                    {isFlagged && (
                      <span
                        aria-hidden="true"
                        className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-semantic-warning"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 space-y-2 border-t border-[var(--border-subtle)] pt-4 text-xs text-ink-secondary">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <span className="h-3 w-3 rounded-[var(--radius-sm)] bg-navy" />
                  Đã trả lời
                </span>
                <span className="font-mono tabular-nums font-semibold text-ink">
                  {answeredCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <span className="h-3 w-3 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-canvas" />
                  Chưa trả lời
                </span>
                <span className="font-mono tabular-nums font-semibold text-ink">
                  {unansweredCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <span className="h-3 w-3 rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-semantic-warning-bg" />
                  Đã cắm cờ xem lại
                </span>
                <span className="font-mono tabular-nums font-semibold text-ink">
                  {flagged.length}
                </span>
              </div>
            </div>

            <div className="mt-5">
              <Button
                variant="navy"
                className="w-full"
                leftIcon={<Send className="h-4 w-4" />}
                onClick={() => setSubmitModalOpen(true)}
              >
                Nộp bài thi
              </Button>
            </div>
          </Card>
        </aside>
      </div>

      {/* Confirm Submit Modal */}
      <Modal
        isOpen={submitModalOpen}
        title="Xác nhận nộp bài thi?"
        subtitle="Sau khi nộp bài, hệ thống sẽ khóa bài làm và tiến hành chấm điểm tự động."
        onClose={() => !submitting && setSubmitModalOpen(false)}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={submitting}
              onClick={() => setSubmitModalOpen(false)}
            >
              Tiếp tục làm bài
            </Button>
            <Button
              variant="primary"
              loading={submitting}
              onClick={() => void handleFinalSubmit(false)}
            >
              Xác nhận nộp bài
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-sky-whisper p-3">
              <p className="font-mono tabular-nums text-2xl font-bold text-navy">
                {answeredCount}
              </p>
              <p className="text-xs text-ink-secondary">Đã trả lời</p>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-sky-whisper p-3">
              <p className="font-mono tabular-nums text-2xl font-bold text-semantic-danger">
                {unansweredCount}
              </p>
              <p className="text-xs text-ink-secondary">Chưa làm</p>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-sky-whisper p-3">
              <p className="font-mono tabular-nums text-2xl font-bold text-semantic-warning">
                {flagged.length}
              </p>
              <p className="text-xs text-ink-secondary">Đang cắm cờ</p>
            </div>
          </div>

          {unansweredCount > 0 && (
            <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--status-warning-border)] bg-semantic-warning-bg px-3.5 py-2.5 text-semantic-warning">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="text-sm text-ink">
                Bạn vẫn còn{" "}
                <strong className="font-mono tabular-nums">{unansweredCount}</strong> câu
                chưa chọn đáp án. Bạn có chắc chắn muốn nộp bài ngay không?
              </span>
            </div>
          )}
        </div>
      </Modal>
    </FocusSandboxShell>
  );
};
