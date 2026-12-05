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

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  width?: "sm" | "md" | "lg" | "xl";
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Drawer: React.FC<DrawerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  width = "md",
  children,
  footer,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const widths: Record<NonNullable<DrawerProps["width"]>, string> = {
    sm: "max-w-[440px]",
    md: "max-w-[520px]",
    lg: "max-w-[640px]",
    xl: "max-w-[800px]",
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/24 backdrop-blur-[4px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className={`w-full ${widths[width]} h-full bg-white/95 backdrop-blur-xl rounded-l-[18px] border-l border-[rgba(15,23,42,0.08)] shadow-[var(--shadow-modal)] flex flex-col`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[rgba(15,23,42,0.08)] bg-white/80">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-[#0F172A] truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[#475569] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-[10px] text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors shrink-0"
            aria-label="Đóng ngăn kéo"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto scroll-contain flex-1">{children}</div>
        {footer && (
          <div className="px-6 py-4 border-t border-[rgba(15,23,42,0.08)] bg-[#F8FAFC]/85 flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </aside>
    </div>
  );
};

export const SlideOverDrawer = Drawer;
