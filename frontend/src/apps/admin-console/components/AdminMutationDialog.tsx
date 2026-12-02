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

import React, { useState } from "react";
import { EduModal } from "../../../design-system/primitives/EduModal";
import { EduButton } from "../../../design-system/primitives/EduButton";
import { EduInput } from "../../../design-system/primitives/EduInput";
import { AlertTriangle, ShieldCheck } from "lucide-react";

export interface AdminMutationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void> | void;
  title: string;
  targetSummary: string;
  impactDescription: string;
  requireReason?: boolean;
  reasonPlaceholder?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "amber" | "primary";
}

export const AdminMutationDialog: React.FC<AdminMutationDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  targetSummary,
  impactDescription,
  requireReason = true,
  reasonPlaceholder = "Nhập lý do thực hiện thao tác quản trị này…",
  confirmLabel = "Xác nhận thực hiện",
  cancelLabel = "Hủy bỏ",
  variant = "danger",
}) => {
  const [reason, setReason] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    if (requireReason && !reason.trim()) {
      setError("Vui lòng nhập lý do thực hiện thao tác này để lưu vết kiểm toán.");
      return;
    }

    try {
      setIsBusy(true);
      setError(null);
      await onConfirm(reason.trim());
      setReason("");
      onClose();
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Thao tác quản trị thất bại.";
      setError(errMsg);
    } finally {
      setIsBusy(false);
    }
  };

  const handleClose = () => {
    if (isBusy) return;
    setReason("");
    setError(null);
    onClose();
  };

  return (
    <EduModal isOpen={isOpen} onClose={handleClose} maxWidth="md">
      <div className="flex gap-4 items-start">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            variant === "danger"
              ? "bg-[#fef2f2] text-[#b91c1c] border border-[#b91c1c]/20"
              : variant === "amber"
              ? "bg-[#fffbeb] text-[#f58b05] border border-[#f58b05]/30"
              : "bg-[#eaf6fa] text-[#0f2236] border border-[#7fbbdd]/40"
          }`}
        >
          {variant === "danger" ? (
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          )}
        </div>
        <div className="flex-1">
          <h3 className="text-base font-bold text-[#0f2236]">{title}</h3>
          <div className="mt-2 p-2.5 rounded-lg bg-[#f5fbfd] border border-[rgba(15,34,54,0.08)] text-xs font-mono text-[#0f2236]">
            {targetSummary}
          </div>
          <p className="text-sm text-[#4a5f75] mt-2 leading-relaxed">
            {impactDescription}
          </p>

          {requireReason && (
            <div className="mt-4">
              <EduInput
                label="Lý do quản trị (bắt buộc lưu vết kiểm toán):"
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={reasonPlaceholder}
                error={error || undefined}
                disabled={isBusy}
              />
            </div>
          )}

          {!requireReason && error && (
            <p className="text-xs text-[#b91c1c] mt-2 font-medium">{error}</p>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-[rgba(15,34,54,0.08)]">
        <EduButton variant="secondary" onClick={handleClose} disabled={isBusy}>
          {cancelLabel}
        </EduButton>
        <EduButton
          variant={variant}
          onClick={handleConfirm}
          isLoading={isBusy}
          disabled={isBusy || (requireReason && !reason.trim())}
        >
          {confirmLabel}
        </EduButton>
      </div>
    </EduModal>
  );
};
