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

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { clsx } from "clsx";
import {
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import { assessmentService } from "../../../../services/assessmentService";
import { ApiError } from "../../../../services/httpClient";
import type {
  AIPolicyLevel,
  PledgeSignResponse,
  PledgeStatusResponse,
} from "../../../../types/assessment";
import { MmButton } from "../../components/MmButton";
import { MmModal } from "../../components/MmModal";
import { showToast } from "../../components/Toast";
import { resolveErrorMessage } from "../../constants/errorMessages";
import { AiDisclosureSection } from "./components/AiDisclosureSection";
import { DEFAULT_PLEDGE_TERMS, PledgeTermsBox } from "./components/PledgeTermsBox";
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
const DEFAULT_TERMS = DEFAULT_PLEDGE_TERMS;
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
    selfContributionPct < 100 &&
    usageDescription.trim().length < MIN_YELLOW_DESCRIPTION_LENGTH;
  const canConfirm = accepted && !yellowDescriptionTooShort && !submitting;
  const policyMeta = useMemo(() => ({
    label: "Cam kết liêm chính & Khai báo minh bạch",
    badgeClass: "bg-mm-blue-light/25 text-mm-blue-deep border-mm-blue-hover/30",
    description:
      "Vui lòng xác nhận bài làm do bạn tự thực hiện và khai báo trung thực tỷ lệ sử dụng AI (nếu có dùng AI > 0%, cần mô tả ngắn gọn tối thiểu 20 ký tự).",
    Icon: ShieldCheck,
  }), []);
  const PolicyIcon = policyMeta.Icon;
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
        "Khi khai báo có sử dụng AI (> 0%), vui lòng mô tả giải trình cách sử dụng tối thiểu 20 ký tự."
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
    <MmModal
      open={open}
      title="Cam kết Liêm chính Học thuật & Khai báo AI"
      subtitle={`Bắt buộc hoàn tất trước khi mở khóa khu vực tải tệp bài làm: ${assignmentTitle}`}
      maxWidthClass="max-w-2xl"
      closeOnBackdrop={false}
      closeOnEscape={false}
      showCloseButton={false}
      onClose={onCancel}
      footer={
        <div className="flex w-full flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          <span className="font-mm-ui text-xs text-mm-text-muted">
            Phiên bản biên bản: {pledgeStatus?.pledge_version || "v1.0"} · Lưu vết bất biến
          </span>
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <MmButton variant="secondary" onClick={onCancel} disabled={submitting}>
              Hủy bỏ
            </MmButton>
            <div
              title={
                !accepted
                  ? "E-PLG-01: Bạn phải tích chọn ô xác nhận 3 điều khoản cam kết liêm chính học thuật để tiếp tục."
                  : yellowDescriptionTooShort
                    ? "Vui lòng nhập mô tả giải trình sử dụng AI tối thiểu 20 ký tự."
                    : undefined
              }
            >
              <MmButton
                variant="brand"
                loading={submitting}
                disabled={!canConfirm}
                onClick={() => void handleConfirm()}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Tôi cam đoan &amp; Tiếp tục nộp bài</span>
              </MmButton>
            </div>
          </div>
        </div>
      }
    >
      <div ref={trapContainerRef} className="space-y-5">
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-mm-panel border border-mm-danger/30 bg-mm-danger-bg px-4 py-3 text-mm-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="font-mm-ui text-sm">{errorMessage}</span>
          </div>
        )}
        {/* Khối chính sách AI của bài tập */}
        <div
          className={clsx(
            "flex items-start gap-3 rounded-mm-card border p-4",
            policyMeta.badgeClass
          )}
        >
          <PolicyIcon className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="space-y-1">
            <h3 className="font-mm-mid text-sm font-semibold">{policyMeta.label}</h3>
            <p className="font-mm-ui text-xs leading-relaxed opacity-90">
              {policyMeta.description}
            </p>
          </div>
        </div>
        <PledgeTermsBox terms={terms} />
        <AiDisclosureSection
          normalizedPolicy={normalizedPolicy}
          selfContributionPct={selfContributionPct}
          toolsUsed={toolsUsed}
          usageDescription={usageDescription}
          yellowDescriptionTooShort={yellowDescriptionTooShort}
          onChangeSelfPct={setSelfContributionPct}
          onToggleTool={toggleTool}
          onChangeDescription={(v) => { setUsageDescription(v); if (errorMessage) setErrorMessage(null); }}
        />
        {/* Checkbox xác nhận cam kết bắt buộc kèm gợi ý E-PLG-01 */}
        <div className="space-y-2 rounded-mm-card border border-mm-border bg-mm-divider/30 p-4">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => {
                setAccepted(e.target.checked);
                if (e.target.checked && errorMessage) setErrorMessage(null);
              }}
              className="mt-0.5 h-4 w-4 rounded border-mm-border text-mm-blue-hover focus:ring-mm-blue-hover/30"
            />
            <span className="font-mm-ui text-xs leading-relaxed text-mm-heading">
              Tôi đã đọc kỹ 3 điều khoản nêu trên, xác nhận khai báo sử dụng AI là hoàn toàn trung thực và đồng ý lưu vết biên bản cam kết điện tử này (BR-11 / BR-PLG-02).
            </span>
          </label>
          {!accepted && (
            <p className="pl-7 font-mm-ui text-xs text-mm-warning">
              E-PLG-01: Vui lòng tích chọn xác nhận cam kết để kích hoạt nút tiếp tục nộp bài.
            </p>
          )}
        </div>
      </div>
    </MmModal>
  );
};
