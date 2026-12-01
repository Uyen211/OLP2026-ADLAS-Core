// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

export interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl";
  strict?: boolean;
}

const MAX_WIDTH_CLASSES: Record<NonNullable<DialogProps["maxWidth"]>, string> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  "2xl": "max-w-2xl",
};

export const Dialog: React.FC<DialogProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = "md",
  strict = false,
}) => {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    panelRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !strict) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, onClose, strict]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[var(--z-dialog)] flex items-center justify-center p-4 bg-[rgba(15,34,54,0.42)] backdrop-blur-[2px] animate-edu-fade-in"
      onMouseDown={(e) => {
        if (!strict && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`w-full ${MAX_WIDTH_CLASSES[maxWidth]} bg-[var(--color-canvas)] text-[var(--ink-primary)] rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] border border-[var(--border-default)] overflow-hidden flex flex-col max-h-[90vh] focus:outline-none animate-edu-scale-in`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--color-sky-whisper)]">
          <div className="space-y-0.5 min-w-0">
            <h3 id={titleId} className="font-display text-base font-bold text-[var(--ink-primary)]">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-[var(--ink-secondary)]">{subtitle}</p>
            )}
          </div>
          {!strict && (
            <button
              type="button"
              onClick={onClose}
              className="btn-tactile p-1.5 rounded-[var(--radius-md)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--color-sky-mist)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 shrink-0"
              aria-label="Đóng hộp thoại"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="p-6 overflow-y-auto scroll-contain flex-1">{children}</div>

        {footer && (
          <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--color-sky-whisper)] flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
