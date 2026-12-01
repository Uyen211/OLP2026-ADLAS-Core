// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useEffect, useMemo, useRef, useState } from "react";
import { clsx } from "clsx";
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { AIPolicyBadge, Badge, Button, Dialog } from "../../../../components/ui";
import { assessmentService } from "../../../../services/assessmentService";
import { ApiError } from "../../../../services/httpClient";
import type {
  AIPolicyLevel,
  PledgeSignResponse,
  PledgeStatusResponse,
  PledgeTerm,
} from "../../../../types/assessment";
import { showToast } from "../../components/Toast";
import { resolveErrorMessage } from "../../constants/errorMessages";

export interface SignedPledgeResult {
  pledge: PledgeSignResponse;
  selfContributionPct: number;
  toolsUsed: string[];
  usageDescription: string;
}

export interface AcademicIntegrityModalProps {
  open: boolean;
  assignmentId: string;
  assignmentTitle: string;
  aiPolicyLevel: AIPolicyLevel | string;
  pledgeStatus: PledgeStatusResponse | null;
  initialSelfContributionPct?: number;
  initialToolsUsed?: string[];
  initialUsageDescription?: string;
  onCancel: () => void;
  onSigned: (result: SignedPledgeResult) => void;
}

const DEFAULT_TERMS: PledgeTerm[] = [
  {
    code: "ORIGINAL_WORK",
    text: "Tôi cam đoan bài nộp là sản phẩm do chính tôi thực hiện, không sao chép hay thuê người khác làm.",
  },
  {
    code: "AI_DISCLOSURE",
    text: "Tôi khai báo trung thực mọi công cụ trí tuệ nhân tạo đã sử dụng theo đúng chính sách của bài tập.",
  },
  {
    code: "VIVA_AND_CONSEQUENCES",
    text: "Tôi đồng ý tham gia vấn đáp xác thực và chấp nhận xử lý theo quy chế nếu vi phạm liêm chính học thuật.",
  },
];

const AI_TOOL_OPTIONS = [
  { id: "chatgpt", label: "ChatGPT (OpenAI)" },
  { id: "claude", label: "Claude (Anthropic)" },
  { id: "copilot", label: "GitHub Copilot" },
  { id: "gemini", label: "Google Gemini" },
  { id: "cursor", label: "Cursor AI" },
  { id: "other", label: "Công cụ khác" },
];

export const RED_POLICY_AUTO_DESCRIPTION =
  "Tôi cam đoan 100% bài làm do chính tôi tự thực hiện và không sử dụng bất kỳ công cụ AI nào theo quy định mức Đỏ.";

const MIN_YELLOW_DESCRIPTION_LENGTH = 20;

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

export const AcademicIntegrityModal: React.FC<AcademicIntegrityModalProps> = ({
  open,
  assignmentId,
  assignmentTitle,
  aiPolicyLevel,
  pledgeStatus,
  initialSelfContributionPct = 80,
  initialToolsUsed = [],
  initialUsageDescription = "",
  onCancel,
  onSigned,
}) => {
  const normalizedPolicy: AIPolicyLevel = useMemo(() => {
    const raw = (pledgeStatus?.ai_policy_level || aiPolicyLevel || "YELLOW").toUpperCase();
    if (raw === "GREEN" || raw === "RED") return raw;
    return "YELLOW";
  }, [pledgeStatus?.ai_policy_level, aiPolicyLevel]);

  const terms = useMemo(() => {
    if (pledgeStatus?.terms && pledgeStatus.terms.length > 0) {
      return pledgeStatus.terms;
    }
    return DEFAULT_TERMS;
  }, [pledgeStatus?.terms]);

  const [accepted, setAccepted] = useState(false);
  const [selfContributionPct, setSelfContributionPct] = useState(80);
  const [toolsUsed, setToolsUsed] = useState<string[]>([]);
  const [usageDescription, setUsageDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const trapContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setAccepted(false);
    setErrorMessage(null);
    setSubmitting(false);

    if (normalizedPolicy === "RED") {
      setSelfContributionPct(100);
      setToolsUsed([]);
      setUsageDescription(RED_POLICY_AUTO_DESCRIPTION);
    } else {
      setSelfContributionPct(initialSelfContributionPct);
      setToolsUsed(initialToolsUsed);
      setUsageDescription(initialUsageDescription);
    }
  }, [
    open,
    normalizedPolicy,
    initialSelfContributionPct,
    initialToolsUsed,
    initialUsageDescription,
  ]);

  // Khóa tiêu điểm bàn phím (Focus-Trap) trong phạm vi hộp thoại cam kết
  useEffect(() => {
    if (!open) return;
    const container = trapContainerRef.current;
    if (!container) return;

    const focusables = container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
    if (focusables.length > 0) {
      focusables[0].focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const items = container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first || !container.contains(document.activeElement)) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !container.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  const toggleTool = (toolId: string) => {
    if (normalizedPolicy === "RED") return;
    setToolsUsed((prev) =>
      prev.includes(toolId) ? prev.filter((id) => id !== toolId) : [...prev, toolId]
    );
  };

  const yellowDescriptionTooShort =
    normalizedPolicy === "YELLOW" &&
    selfContributionPct < 100 && toolsUsed.length > 0 &&
    usageDescription.trim().length < MIN_YELLOW_DESCRIPTION_LENGTH;

  const canConfirm = accepted && !yellowDescriptionTooShort && !submitting;

  const policyMeta = useMemo(() => {
    if (normalizedPolicy === "GREEN") {
      return {
        description:
          "Bạn được phép sử dụng các công cụ AI để tra cứu, gợi ý và cải thiện bài làm. Vui lòng khai báo minh bạch bên dưới.",
      };
    }
    if (normalizedPolicy === "RED") {
      return {
        description:
          "Bài tập này yêu cầu 100% sinh viên tự thực hiện, không sử dụng AI hỗ trợ sinh mã nguồn hoặc văn bản.",
      };
    }
    return {
      description:
        "Chỉ sử dụng AI ở phạm vi cho phép. Nếu có dùng công cụ AI, bạn bắt buộc mô tả phương thức sử dụng tối thiểu 20 ký tự.",
    };
  }, [normalizedPolicy]);

  const handleConfirm = async () => {
    if (!accepted) {
      setErrorMessage(
        resolveErrorMessage(
          "E-PLG-01",
          "E-PLG-01: Bạn phải tích xác nhận cam kết liêm chính học thuật trước khi tiếp tục."
        )
      );
      return;
    }

    if (yellowDescriptionTooShort) {
      setErrorMessage(
        "Mức Vàng yêu cầu mô tả giải trình cách sử dụng công cụ AI tối thiểu 20 ký tự."
      );
      return;
    }

    const effectiveSelfPct = normalizedPolicy === "RED" ? 100 : selfContributionPct;
    const effectiveTools = normalizedPolicy === "RED" ? [] : toolsUsed;
    const effectiveDesc =
      normalizedPolicy === "RED"
        ? RED_POLICY_AUTO_DESCRIPTION
        : usageDescription.trim();

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const signed = await assessmentService.signIntegrityPledge(assignmentId, {
        accepted: true,
        self_contribution_pct: effectiveSelfPct,
        tools_used: effectiveTools,
        usage_description: effectiveDesc || null,
      });
      showToast(
        "success",
        "Đã ký xác nhận cam kết liêm chính học thuật. Vùng nộp bài đã được mở khóa."
      );
      onSigned({
        pledge: signed,
        selfContributionPct: effectiveSelfPct,
        toolsUsed: effectiveTools,
        usageDescription: effectiveDesc,
      });
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? resolveErrorMessage(err.code, err.message)
          : "Không thể lưu biên bản cam kết liêm chính học thuật. Vui lòng thử lại.";
      setErrorMessage(msg);
      showToast("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      isOpen={open}
      title="Cam kết Liêm chính Học thuật & Khai báo AI"
      subtitle={`Bắt buộc hoàn tất trước khi mở khóa khu vực tải tệp bài làm: ${assignmentTitle}`}
      maxWidth="2xl"
      strict
      onClose={onCancel}
      footer={
        <div className="flex w-full flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          <span className="font-mono text-xs text-[var(--ink-secondary)] tabular-nums">
            Phiên bản biên bản: {pledgeStatus?.pledge_version || "v1.0"} · Lưu vết bất biến
          </span>
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <Button variant="secondary" onClick={onCancel} disabled={submitting}>
              Hủy bỏ
            </Button>
            <div
              title={
                !accepted
                  ? "E-PLG-01: Bạn phải tích chọn ô xác nhận 3 điều khoản cam kết liêm chính học thuật để tiếp tục."
                  : yellowDescriptionTooShort
                    ? "Vui lòng nhập mô tả giải trình sử dụng AI tối thiểu 20 ký tự."
                    : undefined
              }
            >
              <Button
                variant="primary"
                loading={submitting}
                disabled={!canConfirm}
                leftIcon={<ShieldCheck className="h-4 w-4" />}
                onClick={() => void handleConfirm()}
              >
                Tôi cam đoan &amp; Tiếp tục nộp bài
              </Button>
            </div>
          </div>
        </div>
      }
    >
      <div ref={trapContainerRef} className="space-y-5">
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-[var(--status-danger)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="text-sm">{errorMessage}</span>
          </div>
        )}

        {/* Khối chính sách AI của bài tập */}
        <div className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-[var(--color-sky-whisper)] p-4">
          <AIPolicyBadge level={normalizedPolicy} />
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            {policyMeta.description}
          </p>
        </div>

        {/* 3 Điều khoản liêm chính học thuật */}
        <section className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-5">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2.5">
            <Lock className="h-4 w-4 text-[var(--color-sky-link)]" />
            <h3 className="font-display text-sm font-semibold text-[var(--ink-primary)]">
              Nội dung 3 điều khoản cam kết liêm chính học thuật
            </h3>
          </div>
          <ol className="space-y-2.5">
            {terms.map((term, index) => (
              <li
                key={term.code}
                className="flex items-start gap-3 rounded-[var(--radius-md)] bg-[var(--color-sky-whisper)] px-3.5 py-2.5"
              >
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-sky-ice)] font-mono text-xs font-semibold text-[var(--ink-primary)] tabular-nums">
                  {index + 1}
                </span>
                <p className="text-xs leading-relaxed text-[var(--ink-primary)]">
                  {term.text}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Bảng khai báo AI thích ứng theo mức GREEN / YELLOW / RED */}
        <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-5">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2.5">
            <Bot className="h-4 w-4 text-[var(--color-ai)]" />
            <h3 className="font-display text-sm font-semibold text-[var(--ink-primary)]">
              Khai báo mức độ sử dụng Trí tuệ nhân tạo (AI Disclosure)
            </h3>
          </div>

          {/* Thanh tỷ lệ tự thực hiện */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[var(--ink-primary)]">
                Tỷ lệ tự thực hiện của bạn:
              </span>
              <Badge variant="info">
                <span className="font-mono tabular-nums">
                  {selfContributionPct}% Tự làm ({100 - selfContributionPct}% AI hỗ trợ)
                </span>
              </Badge>
            </div>
            <input
              type="range"
              aria-label="Tỷ lệ tự thực hiện"
              min={0}
              max={100}
              step={5}
              value={selfContributionPct}
              disabled={normalizedPolicy === "RED"}
              onChange={(e) => setSelfContributionPct(Number(e.target.value))}
              className={clsx(
                "h-2 w-full appearance-none rounded-lg bg-[var(--color-sky-mist)] accent-[var(--color-solar)]",
                normalizedPolicy === "RED"
                  ? "cursor-not-allowed opacity-60"
                  : "cursor-pointer"
              )}
            />
            {normalizedPolicy === "RED" ? (
              <p className="text-xs text-[var(--status-danger)]">
                Chính sách mức Đỏ khóa cố định tỷ lệ tự thực hiện ở 100% và không cho phép khai báo công cụ AI.
              </p>
            ) : (
              <div className="flex justify-between font-mono text-xs text-[var(--ink-muted)] tabular-nums">
                <span>0%</span>
                <span>50%</span>
                <span>100% Tự làm</span>
              </div>
            )}
          </div>

          {normalizedPolicy === "RED" ? (
            <div className="space-y-1.5">
              <label
                htmlFor="pledge-red-statement"
                className="block text-xs font-medium text-[var(--ink-primary)]"
              >
                Xác nhận không sử dụng AI (tự động điền hợp lệ):
              </label>
              <textarea
                id="pledge-red-statement"
                rows={2}
                readOnly
                value={usageDescription}
                className="w-full cursor-not-allowed rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-sky-whisper)] p-3 text-xs text-[var(--ink-secondary)]"
              />
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[var(--ink-primary)]">
                  Các công cụ AI đã sử dụng (để trống nếu không dùng):
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {AI_TOOL_OPTIONS.map((tool) => {
                    const checked = toolsUsed.includes(tool.id);
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => toggleTool(tool.id)}
                        className={clsx(
                          "btn-tactile flex items-center gap-2 rounded-[var(--radius-md)] border px-3 py-2 text-left text-xs transition-colors",
                          checked
                            ? "border-[var(--color-cerulean)] bg-[var(--color-sky-mist)] font-semibold text-[var(--ink-primary)]"
                            : "border-[var(--border-default)] bg-[var(--color-canvas)] text-[var(--ink-secondary)] hover:bg-[var(--color-sky-whisper)]"
                        )}
                      >
                        <span
                          className={clsx(
                            "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                            checked
                              ? "border-[var(--color-navy)] bg-[var(--color-navy)] text-[var(--ink-on-navy)]"
                              : "border-[var(--border-default)] bg-[var(--color-canvas)]"
                          )}
                        >
                          {checked && <CheckCircle2 className="h-3 w-3" />}
                        </span>
                        <span>{tool.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor="pledge-ai-description"
                    className="font-medium text-[var(--ink-primary)]"
                  >
                    Mô tả phương thức sử dụng AI
                    {normalizedPolicy === "YELLOW" && toolsUsed.length > 0
                      ? " (Bắt buộc tối thiểu 20 ký tự)"
                      : " (Khuyến nghị tối thiểu 20 ký tự)"}
                  </label>
                  <span
                    className={clsx(
                      "font-mono text-xs tabular-nums",
                      yellowDescriptionTooShort
                        ? "text-[var(--status-danger)] font-semibold"
                        : "text-[var(--ink-muted)]"
                    )}
                  >
                    {usageDescription.trim().length} ký tự
                  </span>
                </div>
                <textarea
                  id="pledge-ai-description"
                  rows={3}
                  value={usageDescription}
                  onChange={(e) => {
                    setUsageDescription(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Nêu rõ công đoạn bạn sử dụng AI hỗ trợ, cách kiểm chứng và phần nội dung do bạn tự triển khai..."
                  className={clsx(
                    "w-full rounded-[var(--radius-md)] border bg-[var(--color-canvas)] p-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/25",
                    yellowDescriptionTooShort
                      ? "border-[var(--status-danger)]"
                      : "border-[var(--border-default)]"
                  )}
                />
                {yellowDescriptionTooShort && (
                  <p className="text-xs text-[var(--status-danger)]">
                    Khi có sử dụng công cụ AI ở mức Vàng, vui lòng mô tả ngắn gọn cách sử dụng (tối thiểu 20 ký tự).
                  </p>
                )}
              </div>
            </>
          )}
        </section>

        {/* Checkbox xác nhận cam kết bắt buộc kèm gợi ý E-PLG-01 */}
        <div className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-[var(--color-sky-whisper)] p-4">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => {
                setAccepted(e.target.checked);
                if (e.target.checked && errorMessage) setErrorMessage(null);
              }}
              className="mt-0.5 h-4 w-4 rounded border-[var(--border-default)] accent-[var(--color-solar)] focus:ring-[var(--color-focus)]"
            />
            <span className="text-xs leading-relaxed text-[var(--ink-primary)]">
              Tôi đã đọc kỹ 3 điều khoản nêu trên, xác nhận khai báo sử dụng AI là hoàn toàn trung thực và đồng ý lưu vết biên bản cam kết điện tử này (BR-11 / BR-PLG-02).
            </span>
          </label>
          {!accepted && (
            <p className="pl-7 text-xs font-medium text-[var(--status-warning)]">
              E-PLG-01: Vui lòng tích chọn xác nhận cam kết để kích hoạt nút tiếp tục nộp bài.
            </p>
          )}
        </div>
      </div>
    </Dialog>
  );
};
