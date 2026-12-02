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

import React, { useEffect } from "react";
import { X } from "lucide-react";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl";
  strict?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = "md",
  strict = false,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !strict) {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose, strict]);

  if (!isOpen) return null;

  const maxWidthClasses: Record<NonNullable<ModalProps["maxWidth"]>, string> = {
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
    xl: "max-w-xl",
    "2xl": "max-w-2xl",
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2236]/45 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (!strict && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={`w-full ${maxWidthClasses[maxWidth]} bg-white rounded-[16px] shadow-[var(--shadow-modal)] border border-[rgba(15,34,54,0.12)] overflow-hidden flex flex-col max-h-[90vh]`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="adlas-modal-title"
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[rgba(15,34,54,0.1)] bg-[#F5FBFD]">
          <div className="space-y-0.5">
            <h3 id="adlas-modal-title" className="text-base font-bold text-[#0F2236]">
              {title}
            </h3>
            {subtitle && <p className="text-xs text-[#4A5F75]">{subtitle}</p>}
          </div>
          {!strict && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-[8px] text-[#4A5F75] hover:text-[#0F2236] hover:bg-[#EAF6FA] transition-colors shrink-0"
              aria-label="Đóng hộp thoại"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        <div className="p-6 overflow-y-auto scroll-contain flex-1">{children}</div>
        {footer && (
          <div className="px-6 py-4 border-t border-[rgba(15,34,54,0.1)] bg-[#F5FBFD] flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
