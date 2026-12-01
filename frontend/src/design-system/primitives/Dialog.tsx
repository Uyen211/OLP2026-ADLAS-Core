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

    // Move focus into the dialog container on open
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
      className="fixed inset-0 z-[var(--z-dialog)] flex items-center justify-center p-4 bg-[var(--color-ink)]/45 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (!strict && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`w-full ${MAX_WIDTH_CLASSES[maxWidth]} bg-[var(--color-paper-white)] text-[var(--color-ink)] rounded-[var(--radius-lg)] shadow-[var(--elevation-2)] border border-[var(--color-border)] overflow-hidden flex flex-col max-h-[90vh] focus:outline-none`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[var(--color-border)] bg-[var(--color-paper)]">
          <div className="space-y-0.5 min-w-0">
            <h3 id={titleId} className="text-base font-semibold text-[var(--color-ink)]">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-[var(--color-muted-ink)]">{subtitle}</p>
            )}
          </div>
          {!strict && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-[var(--radius-md)] text-[var(--color-muted-ink)] hover:text-[var(--color-ink)] hover:bg-[var(--color-warm-sand)] transition-colors duration-[var(--duration-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 shrink-0"
              aria-label="Đóng hộp thoại"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="p-6 overflow-y-auto scroll-contain flex-1">{children}</div>

        {footer && (
          <div className="px-6 py-4 border-t border-[var(--color-border)] bg-[var(--color-paper)] flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
