// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  FileCheck2,
  Lock,
  MessageSquareWarning,
  XCircle,
} from "lucide-react";
import { examinationService } from "../../../../services/examinationService";
import { ApiError } from "../../../../services/httpClient";
import type {
  AttemptResultResponse,
  RegradeStatus,
  RegradeSummaryResponse,
  ResultQuestionAnalysis,
} from "../../../../types/examination";
import { Badge, Button, Card } from "../../../../components/ui";
import type { BadgeVariant } from "../../../../components/ui";
import { MathCodeContent } from "../../components/MathCodeContent";
import { showToast } from "../../components/Toast";
import { CourseWorkspaceLayout } from "../../layouts/CourseWorkspaceLayout";
import {
  formatCountdown,
  formatDateTime,
  formatScore,
  getLastSubmissionStorageKey,
  GRADE_RELEASE_LABELS,
  QUESTION_TYPE_LABELS,
  REGRADE_STATUS_META,
  toNumeric,
} from "./examHelpers";
import { RegradeSubmitModal } from "./RegradeSubmitModal";

const REGRADE_BADGE_VARIANT: Record<RegradeStatus, BadgeVariant> = {
  PENDING: "warning",
  APPROVED: "ai",
  REJECTED: "danger",
};

export const ExamResultPage: React.FC = () => {
  const { courseId = "", quizId = "" } = useParams<{
    courseId: string;
    quizId: string;
  }>();
  const [searchParams] = useSearchParams();

  const submissionId =
    searchParams.get("submissionId") ||
    (quizId ? localStorage.getItem(getLastSubmissionStorageKey(quizId)) : null) ||
    "";

  const [result, setResult] = useState<AttemptResultResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [regradeRemainingSec, setRegradeRemainingSec] = useState<number>(0);
  const [regradeTarget, setRegradeTarget] =
    useState<ResultQuestionAnalysis | null>(null);

  const loadResult = useCallback(async () => {
    if (!submissionId) {
      setLoading(false);
      setErrorMsg("Không tìm thấy mã bài nộp để tra cứu kết quả.");
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await examinationService.getAttemptResult(submissionId);
      setResult(data);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Không thể tải kết quả bài thi.";
      setErrorMsg(message);
      showToast("error", message);
    } finally {
      setLoading(false);
    }
  }, [submissionId]);

  useEffect(() => {
    void loadResult();
  }, [loadResult]);

  // 48-hour regrade countdown timer
  useEffect(() => {
    if (!result?.regrade_deadline) {
      setRegradeRemainingSec(0);
      return;
    }
    const deadlineMs = new Date(result.regrade_deadline).getTime();
    const updateRemaining = () => {
      const diff = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
      setRegradeRemainingSec(diff);
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [result?.regrade_deadline]);

  const regradeByQuestionId = useMemo(() => {
    const map = new Map<string, RegradeSummaryResponse>();
    result?.regrades.forEach((rg) => {
      if (rg.attempt_question_id) {
        map.set(rg.attempt_question_id, rg);
      }
    });
    return map;
  }, [result?.regrades]);

  const isRegradeOpen = Boolean(
    result?.can_request_regrade && regradeRemainingSec > 0
  );

  const correctCount = useMemo(
    () => result?.questions.filter((q) => q.is_correct).length ?? 0,
    [result?.questions]
  );

  return (
    <CourseWorkspaceLayout>
      <div className="space-y-6">
        <Link
          to={`/courses/${courseId}/exams`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Quay lại danh sách kỳ thi</span>
        </Link>

        {loading ? (
          <div className="space-y-4" role="status" aria-live="polite">
            <div className="h-32 rounded-[var(--radius-lg)] bg-sky-mist" />
            <div className="h-64 rounded-[var(--radius-lg)] bg-sky-whisper" />
          </div>
        ) : errorMsg || !result ? (
          <Card
            padding="lg"
            className="rounded-[var(--radius-lg)] border-[var(--border-default)] py-12 text-center"
          >
            <AlertCircle
              className="mx-auto mb-3 h-10 w-10 text-semantic-danger"
              aria-hidden="true"
            />
            <p className="text-base font-medium text-ink">
              {errorMsg || "Không tìm thấy kết quả bài thi."}
            </p>
          </Card>
        ) : !result.grades_visible ? (
          <Card
            padding="lg"
            className="rounded-[var(--radius-xl)] border-[var(--border-default)] shadow-xs"
          >
            <div className="mx-auto max-w-lg py-6 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-semantic-info-bg border border-[var(--status-info-border)] text-sky-link">
                <Lock className="h-7 w-7" aria-hidden="true" />
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
                Đã ghi nhận bài làm của bạn
              </h1>
              <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
                Kỳ thi <span className="font-semibold text-ink">{result.quiz_title}</span>{" "}
                đã được nộp thành công lúc{" "}
                <span className="font-mono tabular-nums">
                  {formatDateTime(result.submitted_at)}
                </span>
                .
              </p>

              <div className="mt-5 rounded-[var(--radius-md)] border border-[var(--border-sky)] bg-sky-whisper p-4 text-sm text-ink-secondary">
                <p className="font-semibold text-ink">
                  Điểm số và lời giải hiện đang chờ công bố
                </p>
                <p className="mt-1 text-xs leading-relaxed">
                  Chính sách kỳ thi: {GRADE_RELEASE_LABELS[result.grade_release_policy]}.
                  {result.release_timestamp &&
                    ` Thời điểm dự kiến mở điểm: ${formatDateTime(result.release_timestamp)}.`}
                </p>
              </div>
            </div>
          </Card>
        ) : (
          <>
            {/* Score Summary Card */}
            <Card
              padding="lg"
              className="rounded-[var(--radius-xl)] border-[var(--border-default)] shadow-xs"
            >
              <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                <div className="space-y-2">
                  <Badge variant="ai" icon={<Award className="h-3.5 w-3.5" />}>
                    Kết quả đã công bố
                  </Badge>
                  <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-ink">
                    {result.quiz_title}
                  </h1>
                  <p className="text-xs text-ink-secondary">
                    Nộp bài lúc:{" "}
                    <span className="font-mono tabular-nums">
                      {formatDateTime(result.submitted_at)}
                    </span>{" "}
                    · Trả lời đúng hoàn toàn:{" "}
                    <span className="font-mono tabular-nums font-semibold text-ink">
                      {correctCount}/{result.questions.length}
                    </span>{" "}
                    câu
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="rounded-[var(--radius-lg)] border border-[var(--status-info-border)] bg-sky-whisper px-6 py-4 text-center">
                    <p className="text-xs font-medium text-ink-secondary">
                      Tổng điểm (thang 10.0)
                    </p>
                    <p className="mt-1 font-mono tabular-nums text-4xl font-bold text-sky-link">
                      {formatScore(result.final_score ?? result.auto_score)}
                      <span className="text-lg font-medium text-ink-muted"> / 10.0</span>
                    </p>
                  </div>

                  {/* 48h Regrade Window Box */}
                  <div
                    className={`rounded-[var(--radius-lg)] border px-5 py-4 ${
                      isRegradeOpen
                        ? "border-solar-gold bg-semantic-warning-bg text-semantic-warning"
                        : "border-[var(--border-subtle)] bg-sky-whisper text-ink-secondary"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Cửa sổ phúc khảo 48 giờ</span>
                    </div>
                    {isRegradeOpen ? (
                      <>
                        <p className="mt-1 font-mono tabular-nums text-xl font-bold text-ink">
                          {formatCountdown(regradeRemainingSec)}
                        </p>
                        <p className="mt-0.5 font-mono tabular-nums text-xs text-ink-secondary">
                          Hạn chót: {formatDateTime(result.regrade_deadline)}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1 text-xs">
                        [E-REG-01] Đã hết thời hạn 48 giờ gửi đơn phúc khảo.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </Card>

            {/* Per-Question Breakdown */}
            <div className="space-y-4">
              <h2 className="font-display text-xl font-semibold text-ink">
                Phân tích chi tiết từng câu hỏi
              </h2>

              {result.questions.map((q) => {
                const existingRegrade = regradeByQuestionId.get(q.attempt_question_id);
                return (
                  <Card
                    key={q.attempt_question_id}
                    padding="lg"
                    className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs"
                  >
                    <div className="flex flex-col justify-between gap-3 border-b border-[var(--border-subtle)] pb-3.5 sm:flex-row sm:items-center">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-pill bg-navy px-3 py-0.5 font-mono tabular-nums text-xs font-semibold text-navy-on">
                          Câu {q.question_order}
                        </span>
                        {q.question_type === "ESSAY" ? (
                          <Badge variant="info">Chờ giảng viên chấm</Badge>
                        ) : q.is_correct ? (
                          <Badge
                            variant="ai"
                            icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                          >
                            Chính xác
                          </Badge>
                        ) : (
                          <Badge
                            variant="danger"
                            icon={<XCircle className="h-3.5 w-3.5" />}
                          >
                            Chưa chính xác
                          </Badge>
                        )}
                        <Badge variant="neutral">
                          {QUESTION_TYPE_LABELS[q.question_type]}
                        </Badge>
                        <span className="font-mono tabular-nums text-xs font-semibold text-ink-secondary">
                          Điểm đạt: {toNumeric(q.earned_points).toFixed(2)} /{" "}
                          {toNumeric(q.default_points).toFixed(2)}
                        </span>
                      </div>

                      {existingRegrade ? (
                        <Badge
                          variant={REGRADE_BADGE_VARIANT[existingRegrade.status]}
                          icon={<FileCheck2 className="h-3.5 w-3.5" />}
                        >
                          Phúc khảo: {REGRADE_STATUS_META[existingRegrade.status].label}
                        </Badge>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={!isRegradeOpen}
                          leftIcon={<MessageSquareWarning className="h-3.5 w-3.5" />}
                          title={
                            isRegradeOpen
                              ? "Gửi đơn phúc khảo câu hỏi này"
                              : "Đã quá thời hạn 48 giờ phúc khảo (E-REG-01)"
                          }
                          onClick={() => setRegradeTarget(q)}
                        >
                          {isRegradeOpen
                            ? "Gửi đơn phúc khảo"
                            : "Quá hạn phúc khảo (E-REG-01)"}
                        </Button>
                      )}
                    </div>

                    <div className="mt-4 max-w-[68ch]">
                      <MathCodeContent
                        content={q.question_text}
                        className="text-sm sm:text-base leading-relaxed text-ink"
                      />
                    </div>

                    {q.question_type === "ESSAY" ? (
                      <div className="mt-4 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-sky-whisper p-4 text-sm text-ink">
                        <div className="mb-1.5 text-xs font-semibold text-ink-secondary">
                          Bài làm tự luận của bạn:
                        </div>
                        <div className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
                          {q.essay_answer || "Bạn chưa nhập câu trả lời."}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 space-y-2">
                        {q.options_snapshot.map((opt) => {
                          const isSelected = q.selected_keys.includes(opt.key);
                          const isCorrectOpt = q.correct_keys.includes(opt.key);

                          let rowClass =
                            "border-[var(--border-subtle)] bg-canvas text-ink-secondary";
                          let textExtraClass = "";

                          if (isCorrectOpt) {
                            rowClass =
                              "border-[var(--color-ai-border)] bg-semantic-ai-surface text-teal-accent";
                          } else if (isSelected && !isCorrectOpt) {
                            rowClass =
                              "border-[var(--status-danger-border)] bg-semantic-danger-bg text-semantic-danger";
                            textExtraClass = "line-through";
                          }

                          return (
                            <div
                              key={opt.key}
                              className={`flex items-start justify-between gap-3 rounded-[var(--radius-md)] border px-3.5 py-2.5 text-sm ${rowClass}`}
                            >
                              <div className="flex items-start gap-2.5">
                                <span className="font-mono text-xs font-bold">
                                  {opt.key}.
                                </span>
                                <MathCodeContent
                                  content={opt.text}
                                  inline
                                  className={`text-sm text-inherit ${textExtraClass}`}
                                />
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5 text-xs">
                                {isSelected && (
                                  <span className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-canvas px-2 py-0.5 font-semibold text-ink">
                                    Bạn chọn
                                  </span>
                                )}
                                {isCorrectOpt && (
                                  <span className="rounded-[var(--radius-sm)] bg-teal-accent px-2 py-0.5 font-semibold text-canvas">
                                    Đáp án đúng
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {q.explanation_snapshot && (
                      <div className="mt-4 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-sky-whisper p-3.5">
                        <p className="mb-1 text-xs font-semibold text-ink-secondary">
                          Lời giải thích
                        </p>
                        <MathCodeContent
                          content={q.explanation_snapshot}
                          className="text-sm leading-relaxed text-ink"
                        />
                      </div>
                    )}

                    {existingRegrade?.reviewer_feedback && (
                      <div className="mt-3 rounded-[var(--radius-md)] border border-[var(--status-info-border)] bg-semantic-info-bg p-3.5">
                        <p className="text-xs font-semibold text-sky-link">
                          Phản hồi phúc khảo từ Giảng viên
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-ink">
                          {existingRegrade.reviewer_feedback}
                        </p>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </>
        )}
      </div>

      {result && (
        <RegradeSubmitModal
          open={Boolean(regradeTarget)}
          submissionId={result.submission_id}
          question={regradeTarget}
          onClose={() => setRegradeTarget(null)}
          onSubmitted={() => void loadResult()}
        />
      )}
    </CourseWorkspaceLayout>
  );
};
