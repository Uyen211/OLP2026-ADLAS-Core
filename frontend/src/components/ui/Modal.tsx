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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/28 backdrop-blur-[4px]"
      onMouseDown={(e) => {
        if (!strict && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={`w-full ${maxWidthClasses[maxWidth]} bg-white/95 backdrop-blur-xl rounded-[18px] shadow-[var(--shadow-modal)] border border-[rgba(15,23,42,0.08)] overflow-hidden flex flex-col max-h-[90vh]`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="adlas-modal-title"
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[rgba(15,23,42,0.08)] bg-white/80">
          <div className="space-y-0.5 min-w-0">
            <h3 id="adlas-modal-title" className="font-display text-base font-bold text-[#0F172A]">
              {title}
            </h3>
            {subtitle && <p className="text-xs text-[#475569]">{subtitle}</p>}
          </div>
          {!strict && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-[10px] text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors shrink-0"
              aria-label="Đóng hộp thoại"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        <div className="p-6 overflow-y-auto scroll-contain flex-1">{children}</div>
        {footer && (
          <div className="px-6 py-4 border-t border-[rgba(15,23,42,0.08)] bg-[#F8FAFC]/85 flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
