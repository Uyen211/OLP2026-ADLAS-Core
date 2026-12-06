// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React from "react";
import { EduModal } from "./EduModal";
import { EduButton } from "./EduButton";
import { AlertTriangle, HelpCircle, XCircle } from "lucide-react";

export interface EduConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "amber" | "primary";
  isLoading?: boolean;
}

export const EduConfirmDialog: React.FC<EduConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Xác nhận",
  cancelLabel = "Hủy bỏ",
  variant = "danger",
  isLoading = false,
}) => {
  return (
    <EduModal isOpen={isOpen} onClose={onClose} maxWidth="md">
      <div className="flex gap-4 items-start">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            variant === "danger"
              ? "bg-[#fef2f2] text-[#b91c1c] border border-[#b91c1c]/20"
              : variant === "amber"
              ? "bg-[#fffbeb] text-[#b47b1e] border border-[#b47b1e]/30"
              : "bg-[#f0f9ff] text-[#0284c7] border border-[#0284c7]/25"
          }`}
        >
          {variant === "danger" ? (
            <XCircle className="w-5 h-5" aria-hidden="true" />
          ) : variant === "amber" ? (
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          ) : (
            <HelpCircle className="w-5 h-5" aria-hidden="true" />
          )}
        </div>
        <div>
          <h3 className="text-base font-bold text-[#0f2236]">{title}</h3>
          <p className="text-sm text-[#4a5f75] mt-1.5 leading-relaxed">
            {message}
          </p>
        </div>
      </div>

      <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-[rgba(15,34,54,0.08)]">
        <EduButton variant="secondary" onClick={onClose} disabled={isLoading} autoFocus={variant === "danger"}>
          {cancelLabel}
        </EduButton>
        <EduButton
          variant={variant}
          onClick={onConfirm}
          isLoading={isLoading}
        >
          {confirmLabel}
        </EduButton>
      </div>
    </EduModal>
  );
};
