// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  Lock,
  MessageSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { clsx } from "clsx";

import { assessmentService } from "../../../../services/assessmentService";
import type {
  VivaQuestion,
  VivaStartResponse,
  VivaViolationLog,
} from "../../../../types/assessment";
import { useAuthStore } from "../../../../stores/authStore";
import { FocusSandboxShell } from "../../../../components/layouts";
import { Badge, Button, Modal } from "../../../../components/ui";
import { toast } from "../../components/Toast";
import { resolveErrorMessage } from "../../constants/errorMessages";

export const VivaSandboxPage: React.FC = () => {
  const { submissionId } = useParams<{ submissionId: string }>();
  const navigate = useNavigate();
  const me = useAuthStore((s) => s.me);

  // Session State
  const [sessionData, setSessionData] = useState<VivaStartResponse | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<VivaQuestion | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Candidate Answer State
  const [answerText, setAnswerText] = useState<string>("");
  const [questionStartTime, setQuestionStartTime] = useState<number>(Date.now());

  // Security Monitoring State
  const [showBriefingModal, setShowBriefingModal] = useState<boolean>(true);
  const [briefingAccepted, setBriefingAccepted] = useState<boolean>(false);
  const [pasteBlockedNotice, setPasteBlockedNotice] = useState<boolean>(false);
  const [windowBlurWarning, setWindowBlurWarning] = useState<boolean>(false);
  const [lastBlurTimestamp, setLastBlurTimestamp] = useState<string>("");
  const [preparingSession, setPreparingSession] = useState<boolean>(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const preparingStartedAt = useRef<number | null>(null);
  const [showViolationsModal, setShowViolationsModal] = useState<boolean>(false);
  const [violationLogs, setViolationLogs] = useState<VivaViolationLog[]>([]);

  // Timer State
  const [remainingSeconds, setRemainingSeconds] = useState<number>(900);
  const timerRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const handleTimeExpireRef = useRef<() => void>(() => {});

  // Word count calculation
  const wordCount = useMemo(() => {
    const trimmed = answerText.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [answerText]);

  // Start or resume Viva session
  const initSession = useCallback(async () => {
    if (!submissionId) return;
    try {
      setLoading(true);
      setPreparingSession(false);
      setSessionError(null);
      const data = await assessmentService.startVivaSession(submissionId);
      preparingStartedAt.current = null;
      setSessionData(data);
      setCurrentQuestion(data.question);
      setRemainingSeconds(
        typeof data.remaining_seconds === "number"
          ? data.remaining_seconds
          : data.total_duration_seconds || 900
      );
      setQuestionStartTime(Date.now());
      if (data.violation_logs) {
        setViolationLogs(data.violation_logs);
      }
      if (data.status === "COMPLETED" || data.status === "TIMEOUT") {
        setIsCompleted(true);
        setShowBriefingModal(false);
      }
    } catch (err: any) {
      if (err?.code === "E-VIVA-03" || err?.code === "E-VIVA-04") {
        setIsCompleted(true);
        setShowBriefingModal(false);
        return;
      }
      if (err?.code === "E-VIVA-PREPARING") {
        preparingStartedAt.current ??= Date.now();
        if (Date.now() - preparingStartedAt.current >= 120_000) {
          setSessionError(
            "Hệ thống chưa chuẩn bị xong bộ câu hỏi sau 2 phút. Bạn có thể thử tải lại hoặc quay về bài nộp."
          );
          setPreparingSession(false);
          return;
        }
        setPreparingSession(true);
        return;
      }
      setPreparingSession(false);
      setSessionError(
        resolveErrorMessage(err?.code, "Không thể khởi tạo phiên vấn đáp Viva.")
      );
    } finally {
      setLoading(false);
    }
  }, [submissionId]);

  useEffect(() => {
    void initSession();
  }, [initSession]);

  useEffect(() => {
    if (!preparingSession) return;
    const retryTimer = window.setTimeout(() => {
      void initSession();
    }, 2500);
    return () => window.clearTimeout(retryTimer);
  }, [preparingSession, initSession]);

  // Handle Timeout
  const handleTimeExpire = useCallback(async () => {
    if (!submissionId) return;
    toast.error(
      "Hết giờ làm bài vấn đáp! Hệ thống đang tự động niêm phong phiên thi…"
    );
    try {
      const timeSpent = Math.max(
        0,
        Math.floor((Date.now() - questionStartTime) / 1000)
      );
      const result = await assessmentService.timeoutVivaSession(submissionId, {
        question_id: currentQuestion?.id,
        answer_text: answerText.trim() || undefined,
        time_spent_seconds: timeSpent,
      });
      if (result.is_completed) {
        setIsCompleted(true);
      } else {
        await initSession();
      }
    } catch {
      toast.error(
        "Chưa nhận được xác nhận kết thúc từ máy chủ. Hãy kết nối lại hoặc tải lại phòng thi để đồng bộ trạng thái."
      );
      await initSession();
    }
  }, [submissionId, currentQuestion, answerText, questionStartTime, initSession]);

  useEffect(() => {
    handleTimeExpireRef.current = () => {
      void handleTimeExpire();
    };
  }, [handleTimeExpire]);

  // Overall Countdown Timer (created once when briefing is accepted)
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

  // Window Blur Violation Trap (E-VIVA-01)
  useEffect(() => {
    if (!briefingAccepted || isCompleted) return;

    const handleBlur = () => {
      const nowIso = new Date().toISOString();
      const newLog: VivaViolationLog = {
        type: "WINDOW_BLUR",
        timestamp: nowIso,
        details: { reason: "Mất tiêu điểm cửa sổ / Chuyển tab hoặc ứng dụng" },
      };
      setViolationLogs((prev) => [newLog, ...prev]);
      setLastBlurTimestamp(new Date().toLocaleTimeString("vi-VN"));
      setWindowBlurWarning(true);

      if (submissionId) {
        assessmentService
          .recordSecurityViolation(submissionId, {
            violation_type: "WINDOW_BLUR",
            details: { timestamp: nowIso },
          })
          .catch(() => {});
      }
    };

    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("blur", handleBlur);
    };
  }, [briefingAccepted, isCompleted, submissionId]);

  // EBAF Clipboard Paste-Lock Invariant (BR-VIVA-01 / E-9)
  const triggerPasteBlock = useCallback(
    (e: React.SyntheticEvent) => {
      e.preventDefault();
      setPasteBlockedNotice(true);

      const nowIso = new Date().toISOString();
      const newLog: VivaViolationLog = {
        type: "PASTE_ATTEMPT",
        timestamp: nowIso,
        details: { reason: "Cố gắng dán nội dung từ Clipboard (Ctrl+V / Paste)" },
      };
      setViolationLogs((prev) => [newLog, ...prev]);
      toast.error(resolveErrorMessage("E-9"));

      if (submissionId) {
        assessmentService
          .recordSecurityViolation(submissionId, {
            violation_type: "PASTE_ATTEMPT",
            details: { timestamp: nowIso },
          })
          .catch(() => {});
      }
    },
    [submissionId]
  );

  // Handle Keydown for Paste shortcuts (Ctrl+V, Cmd+V, Shift+Insert)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
      triggerPasteBlock(e);
    } else if (e.shiftKey && e.key === "Insert") {
      triggerPasteBlock(e);
    }
  };

  // Submit Answer
  const handleSubmitAnswer = async () => {
    if (!currentQuestion || !submissionId) return;

    if (wordCount < 50) {
      toast.error(resolveErrorMessage("E-VIVA-WORD-COUNT"));
      textareaRef.current?.focus();
      return;
    }

    try {
      setSubmitting(true);
      const timeSpent = Math.max(
        0,
        Math.floor((Date.now() - questionStartTime) / 1000)
      );

      const res = await assessmentService.submitVivaAnswer(submissionId, {
        question_id: currentQuestion.id,
        answer_text: answerText.trim(),
        time_spent_seconds: timeSpent,
      });

      toast.success("Đã ghi nhận câu trả lời!");
      setPasteBlockedNotice(false);

      if (res.is_completed || !res.next_question) {
        setIsCompleted(true);
      } else {
        setCurrentQuestion(res.next_question);
        setAnswerText("");
        setQuestionStartTime(Date.now());
        textareaRef.current?.focus();
      }
    } catch (err: any) {
      toast.error(
        resolveErrorMessage(err?.code, err?.message || "Lỗi khi gửi câu trả lời.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const formattedTime = useMemo(() => {
    const mins = Math.floor(remainingSeconds / 60);
    const secs = remainingSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }, [remainingSeconds]);

  const studentLabel = `Thí sinh: ${me?.full_name || "Học viên"} • MSSV: ${me?.user_code || "SV2026"}`;

  if (loading || preparingSession) {
    return (
      <FocusSandboxShell
        title="Phòng Vấn Đáp Viva Sandbox"
        subtitle="Đang chuẩn bị phiên vấn đáp"
        studentLabel={studentLabel}
      >
        <div
          className="flex min-h-[65vh] items-center justify-center px-4 py-12"
          role="status"
          aria-live="polite"
        >
          <section className="w-full max-w-xl rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-canvas p-7 text-center shadow-xs sm:p-10">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[var(--radius-lg)] bg-sky-mist border border-[var(--border-sky)] text-ink">
              <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
            </div>
            <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Phòng vấn đáp Viva
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold text-ink">
              Chuẩn bị cho phần thể hiện của bạn
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-secondary">
              {preparingSession
                ? "Đang phân tích bản tóm tắt đã lưu và chuẩn bị câu hỏi theo đề tài của bạn. Câu hỏi sẽ xuất hiện ngay khi sẵn sàng."
                : "Đang mở biên bản đã lưu và kiểm tra trạng thái phiên trước khi bắt đầu."}
            </p>
            <p className="mt-4 text-xs text-ink-muted">
              Vui lòng giữ trang này mở. Nếu chuẩn bị quá lâu, hệ thống sẽ cho phép bạn thử lại.
            </p>
          </section>
        </div>
      </FocusSandboxShell>
    );
  }

  if (sessionError && !currentQuestion) {
    return (
      <FocusSandboxShell
        title="Phòng Vấn Đáp Viva Sandbox"
        subtitle="Không thể mở phiên"
        studentLabel={studentLabel}
      >
        <div className="grid min-h-[65vh] place-items-center px-4 py-12">
          <section
            role="alert"
            className="w-full max-w-lg rounded-[var(--radius-xl)] border border-[var(--status-warning-border)] bg-canvas p-7 text-center shadow-xs"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-semantic-warning-bg text-semantic-warning">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-ink">
              Chưa thể mở phiên Viva
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              {sessionError}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Button variant="secondary" onClick={() => navigate(-1)}>
                Quay về bài nộp
              </Button>
              <Button variant="primary" onClick={() => void initSession()}>
                Thử lại
              </Button>
            </div>
          </section>
        </div>
      </FocusSandboxShell>
    );
  }

  // Pre-exam Security Briefing Modal
  if (showBriefingModal && !isCompleted) {
    return (
      <FocusSandboxShell
        title="Phòng Vấn Đáp Viva Sandbox"
        subtitle="Quy chế phòng thi"
        studentLabel={studentLabel}
      >
        <Modal
          isOpen={showBriefingModal}
          onClose={() => navigate(-1)}
          title="Quy chế phòng thi Vấn đáp Viva Sandbox"
          subtitle="Đọc kỹ các nguyên tắc giám sát trước khi bắt đầu tính giờ"
          maxWidth="2xl"
          footer={
            <>
              <Button variant="secondary" onClick={() => navigate(-1)}>
                Quay lại
              </Button>
              <Button
                variant="primary"
                leftIcon={<ShieldCheck className="h-4 w-4" />}
                onClick={() => {
                  setShowBriefingModal(false);
                  setBriefingAccepted(true);
                  setQuestionStartTime(Date.now());
                }}
              >
                Tôi đã hiểu &amp; Bắt đầu làm bài
              </Button>
            </>
          }
        >
          <div className="space-y-4 text-sm text-ink">
            <div className="rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-sky-whisper p-4 flex items-start gap-3">
              <ShieldCheck
                className="h-5 w-5 text-sky-link shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="font-display font-semibold text-sm text-ink">
                  Khảo thí Độc bản &amp; Giám sát Tự động (OLP 2026)
                </p>
                <p className="mt-1 leading-relaxed text-xs text-ink-secondary">
                  Hệ thống AI đóng vai trò Hội đồng phản biện, đặt câu hỏi trực tiếp dựa
                  trên chính đề tài, mã nguồn và tài liệu bài làm cụ thể mà bạn đã nộp.
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-semibold text-ink uppercase tracking-wider text-xs">
                Quy tắc bắt buộc trong phòng thi:
              </h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] p-3.5 bg-canvas">
                  <div className="flex items-center gap-2 font-semibold text-xs text-ink">
                    <Lock className="h-4 w-4 text-sky-link shrink-0" aria-hidden="true" />
                    <span>Khóa Clipboard (BR-VIVA-01)</span>
                  </div>
                  <p className="mt-1.5 text-ink-secondary text-xs leading-relaxed">
                    Mọi thao tác dán nội dung (Ctrl+V) bị vô hiệu hóa. Câu trả lời phải do
                    thí sinh tự gõ trực tiếp.
                  </p>
                </div>

                <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] p-3.5 bg-canvas">
                  <div className="flex items-center gap-2 font-semibold text-xs text-ink">
                    <Eye className="h-4 w-4 text-sky-link shrink-0" aria-hidden="true" />
                    <span>Giám sát chuyển cửa sổ</span>
                  </div>
                  <p className="mt-1.5 text-ink-secondary text-xs leading-relaxed">
                    Mọi hành vi chuyển tab hoặc rời phòng thi đều được ghi nhận chi tiết
                    thời điểm vào nhật ký giám sát.
                  </p>
                </div>

                <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] p-3.5 bg-canvas">
                  <div className="flex items-center gap-2 font-semibold text-xs text-ink">
                    <MessageSquare
                      className="h-4 w-4 text-sky-link shrink-0"
                      aria-hidden="true"
                    />
                    <span>Độ dài tối thiểu (&ge; 50 từ)</span>
                  </div>
                  <p className="mt-1.5 text-ink-secondary text-xs leading-relaxed">
                    Mỗi câu trả lời cần đạt tối thiểu 50 từ để chứng minh chiều sâu tư duy
                    và năng lực thực chất.
                  </p>
                </div>

                <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] p-3.5 bg-canvas">
                  <div className="flex items-center gap-2 font-semibold text-xs text-ink">
                    <Clock className="h-4 w-4 text-sky-link shrink-0" aria-hidden="true" />
                    <span>Quy trình 1 chiều cố định</span>
                  </div>
                  <p className="mt-1.5 text-ink-secondary text-xs leading-relaxed">
                    Sau khi nộp câu trả lời, hệ thống chuyển sang câu tiếp theo và không thể
                    quay lại sửa câu trước.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Modal>
      </FocusSandboxShell>
    );
  }

  // Completion Screen (Niêm phong biên bản E-5)
  if (isCompleted) {
    return (
      <FocusSandboxShell
        title="Phòng Vấn Đáp Viva Sandbox"
        subtitle="Biên bản đã niêm phong"
        studentLabel={studentLabel}
        statusNode={
          <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
            Đã niêm phong
          </Badge>
        }
      >
        <div className="mx-auto max-w-2xl px-4 py-12 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-semantic-success-bg text-semantic-success border border-[var(--status-success-border)]">
            <Award className="h-8 w-8" aria-hidden="true" />
          </div>
          <h2 className="mt-5 font-display text-2xl font-bold text-ink">
            Hoàn Thành Phiên Vấn Đáp Viva!
          </h2>
          <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
            Biên bản câu trả lời của bạn đã được niêm phong kỹ thuật số và chuyển tới hội
            đồng chấm điểm.
          </p>

          <div className="mt-8 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-canvas p-6 text-left shadow-xs">
            <h3 className="font-display font-semibold text-xs text-ink border-b border-[var(--border-subtle)] pb-3 uppercase tracking-wider">
              Biên bản kết thúc phiên Viva Sandbox
            </h3>
            <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-ink-secondary">Thí sinh thực hiện:</dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {me?.full_name || "Thí sinh"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-secondary">Số câu hỏi đã hoàn tất:</dt>
                <dd className="mt-0.5 font-mono tabular-nums font-semibold text-semantic-success">
                  {sessionData?.total_questions || 3} / {sessionData?.total_questions || 3}{" "}
                  câu
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-secondary">Tổng số sự kiện giám sát:</dt>
                <dd
                  className={clsx(
                    "mt-0.5 font-mono tabular-nums font-semibold",
                    violationLogs.length > 0
                      ? "text-semantic-warning"
                      : "text-semantic-success"
                  )}
                >
                  {violationLogs.length} lần ghi nhận
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-secondary">Trạng thái phiên:</dt>
                <dd
                  className="mt-0.5 font-mono font-semibold text-sky-link"
                  translate="no"
                >
                  SEALED (Đã niêm phong)
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-8 flex justify-center">
            <Button variant="primary" size="lg" onClick={() => navigate(-1)}>
              Quay lại trang chi tiết bài nộp
            </Button>
          </div>
        </div>
      </FocusSandboxShell>
    );
  }

  const currentIdx = currentQuestion?.question_index || 1;
  const totalQuestions = sessionData?.total_questions || 3;
  const totalDurationMinutes = Math.round(
    (sessionData?.total_duration_seconds || totalQuestions * 300) / 60
  );
  const progressPercent = Math.round((currentIdx / totalQuestions) * 100);

  return (
    <FocusSandboxShell
      title="Phòng Vấn Đáp Viva Sandbox"
      subtitle={`Câu ${currentIdx} / ${totalQuestions}`}
      studentLabel={studentLabel}
      statusNode={
        <div className="flex items-center gap-2">
          <Badge variant="success" icon={<ShieldCheck className="h-3.5 w-3.5" />}>
            Đang giám sát
          </Badge>
          {violationLogs.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowViolationsModal(true)}
              className="inline-flex items-center gap-1.5 rounded-pill border border-[var(--status-danger-border)] bg-semantic-danger-bg px-3 py-1 text-xs font-semibold text-semantic-danger hover:opacity-90 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
              title="Bấm để xem chi tiết các lần ghi nhận vi phạm"
            >
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                Vi phạm: {violationLogs.length} (Chi tiết)
              </span>
            </button>
          ) : (
            <span className="text-xs text-semantic-success font-semibold hidden md:inline">
              Chưa có vi phạm
            </span>
          )}
        </div>
      }
      timerNode={
        <div
          className={clsx(
            "inline-flex items-center gap-1.5 rounded-[var(--radius-md)] px-3.5 py-1.5 font-mono text-sm font-bold tabular-nums border",
            remainingSeconds < 120
              ? "bg-semantic-danger-bg text-semantic-danger border-[var(--status-danger-border)]"
              : remainingSeconds < 300
              ? "bg-semantic-warning-bg text-semantic-warning border-[var(--status-warning-border)]"
              : "bg-sky-whisper text-ink border-[var(--border-default)]"
          )}
        >
          <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span
            role="timer"
            aria-label={`Thời gian còn lại ${formattedTime}`}
            aria-live="off"
          >
            {formattedTime}
          </span>
        </div>
      }
      actions={
        <span className="font-mono tabular-nums text-xs font-semibold text-ink-secondary px-2.5 py-1 rounded-[var(--radius-sm)] bg-sky-whisper border border-[var(--border-subtle)]">
          Câu {currentIdx} / {totalQuestions}
        </span>
      }
      banner={
        <div>
          {/* Progress Bar */}
          <div
            className="h-1 w-full bg-sky-mist"
            role="progressbar"
            aria-label="Tiến độ câu hỏi vấn đáp"
            aria-valuemin={0}
            aria-valuemax={totalQuestions}
            aria-valuenow={currentIdx}
            aria-valuetext={`Câu ${currentIdx} trên ${totalQuestions}`}
          >
            <div
              className="h-1 bg-solar transition-[width] duration-[var(--duration-progress)]"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Window Blur Alert Banner */}
          {windowBlurWarning && (
            <div className="mx-auto max-w-4xl px-4 pt-4 sm:px-6">
              <div
                role="alert"
                aria-live="assertive"
                className="flex items-start justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--status-warning-border)] bg-semantic-warning-bg p-4 text-semantic-warning"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    className="h-5 w-5 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold text-sm text-ink">
                      Ghi nhận rời cửa sổ làm bài
                    </p>
                    <p className="mt-0.5 text-xs text-ink-secondary leading-relaxed">
                      Hệ thống vừa ghi nhận sự kiện chuyển tab/ứng dụng
                      {lastBlurTimestamp ? ` lúc ${lastBlurTimestamp}` : ""}. Bạn có thể
                      bấm nút &ldquo;Vi phạm (Chi tiết)&rdquo; ở thanh trên để xem toàn bộ
                      lịch sử.
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setWindowBlurWarning(false)}
                >
                  Đã hiểu
                </Button>
              </div>
            </div>
          )}
        </div>
      }
    >
      {/* Main Centered Focus Column (60-75ch reading ergonomics) */}
      <div className="mx-auto max-w-3xl space-y-6 py-2">
        {/* Question Card */}
        {currentQuestion && (
          <section className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-sky-whisper p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3 mb-4">
              <Badge variant="info">Câu hỏi phản biện #{currentIdx}</Badge>
              <span className="text-xs text-ink-secondary font-mono tabular-nums">
                Tổng thời lượng: {totalDurationMinutes} phút
              </span>
            </div>

            <h2 className="font-display text-lg sm:text-xl font-semibold leading-relaxed text-ink max-w-[68ch]">
              {currentQuestion.question_text}
            </h2>
          </section>
        )}

        {/* Answer Typing Workspace */}
        <section className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-canvas p-6 sm:p-7 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="viva-answer-textarea"
              className="block font-display text-sm font-bold text-ink"
            >
              Câu trả lời của bạn
            </label>

            {/* Word Count Indicator */}
            <span
              className={clsx(
                "rounded-pill px-3 py-1 font-mono tabular-nums text-xs font-semibold border",
                wordCount >= 50
                  ? "bg-semantic-success-bg text-semantic-success border-[var(--status-success-border)]"
                  : "bg-sky-whisper text-ink-secondary border-[var(--border-subtle)]"
              )}
            >
              {wordCount} / 50 từ tối thiểu
            </span>
          </div>

          {/* Inline non-blaming paste-lock notice (EDUCATIONAL-UX.md §4) */}
          {pasteBlockedNotice && (
            <div
              role="alert"
              aria-live="polite"
              className="mb-4 flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--status-warning-border)] bg-semantic-warning-bg px-3.5 py-2.5 text-xs text-ink"
            >
              <Lock
                className="h-4 w-4 text-semantic-warning shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p className="leading-relaxed">
                Phòng vấn đáp áp dụng quy chế khóa dán (BR-VIVA-01) để xác thực năng lực
                thực chất. Bạn hãy tự gõ trực tiếp câu trả lời của mình vào khung bên dưới.
              </p>
            </div>
          )}

          {/* Paste-Locked Textarea */}
          <textarea
            id="viva-answer-textarea"
            ref={textareaRef}
            rows={8}
            value={answerText}
            onChange={(e) => {
              setAnswerText(e.target.value);
              if (pasteBlockedNotice) setPasteBlockedNotice(false);
            }}
            onPaste={triggerPasteBlock}
            onKeyDown={handleKeyDown}
            onContextMenu={(e) => e.preventDefault()}
            placeholder="Nhập câu trả lời trực tiếp của bạn tại đây… (Thao tác dán bị khóa; cần tối thiểu 50 từ trước khi nộp)"
            className={clsx(
              "w-full rounded-[var(--radius-md)] border p-4 text-base sm:text-sm text-ink placeholder:text-ink-muted leading-relaxed transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2",
              pasteBlockedNotice
                ? "border-[var(--status-danger)] bg-semantic-danger-bg/30"
                : "border-[var(--border-default)] bg-canvas hover:border-[var(--border-strong)]"
            )}
          />

          {/* Footer Validation & Submission */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
            <div className="text-xs">
              {wordCount < 50 ? (
                <span className="text-ink-secondary">
                  Cần thêm ít nhất{" "}
                  <strong className="font-mono tabular-nums text-ink">
                    {50 - wordCount}
                  </strong>{" "}
                  từ nữa để gửi câu trả lời.
                </span>
              ) : (
                <span className="text-semantic-success font-semibold inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Đã đạt độ dài quy định (&ge; 50 từ).
                </span>
              )}
            </div>

            <Button
              variant="primary"
              size="md"
              disabled={wordCount < 50 || submitting}
              loading={submitting}
              rightIcon={<Send className="h-4 w-4" />}
              onClick={handleSubmitAnswer}
            >
              {currentIdx < totalQuestions
                ? "Gửi câu trả lời & Tiếp tục"
                : "Hoàn tất buổi vấn đáp"}
            </Button>
          </div>
        </section>
      </div>

      {/* Violation Details Modal */}
      <Modal
        isOpen={showViolationsModal}
        onClose={() => setShowViolationsModal(false)}
        title="Nhật ký giám sát an ninh phòng thi"
        maxWidth="lg"
        footer={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowViolationsModal(false)}
          >
            Đóng
          </Button>
        }
      >
        <div className="space-y-4 text-sm text-ink">
          <p className="text-xs text-ink-secondary leading-relaxed">
            Hệ thống tự động lưu vết toàn bộ các sự kiện giám sát trong phòng thi. Danh
            sách này được gửi kèm biên bản nộp bài để hội đồng khảo thí đối soát.
          </p>

          <div className="max-h-72 overflow-y-auto space-y-2 border border-[var(--border-subtle)] rounded-[var(--radius-md)] p-3 bg-sky-whisper">
            {violationLogs.length > 0 ? (
              violationLogs.map((log, index) => (
                <div
                  key={index}
                  className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-canvas p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-semantic-danger">
                      {log.type === "PASTE_ATTEMPT"
                        ? "Thao tác dán nội dung (Paste Lock)"
                        : log.type === "WINDOW_BLUR"
                        ? "Rời cửa sổ làm bài (Window Blur)"
                        : log.type}
                    </span>
                    <span className="font-mono tabular-nums text-xs text-ink-muted">
                      {new Date(log.timestamp).toLocaleTimeString("vi-VN")}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {log.type === "PASTE_ATTEMPT"
                      ? "Cố gắng dán dữ liệu từ Clipboard vào khung trả lời."
                      : "Trình duyệt bị mất tiêu điểm (chuyển sang tab hoặc phần mềm khác)."}
                  </p>
                </div>
              ))
            ) : (
              <p className="py-4 text-center text-xs text-ink-muted">
                Chưa có sự kiện giám sát nào được ghi nhận.
              </p>
            )}
          </div>
        </div>
      </Modal>
    </FocusSandboxShell>
  );
};
