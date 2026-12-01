// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";

export type BadgeVariant =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "citrus-lime"
  | "ai"
  | "neutral"
  /* Legacy aliases */
  | "primary"
  | "amber";

export interface BadgeProps {
  variant?: BadgeVariant;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  success:
    "bg-[var(--color-success-bg)] text-[var(--color-success)] border-[var(--color-success-border)]",
  warning:
    "bg-[var(--color-warning-bg)] text-[var(--color-warning)] border-[var(--color-warning-border)]",
  danger:
    "bg-[var(--color-danger-bg)] text-[var(--color-danger)] border-[var(--color-danger-border)]",
  info:
    "bg-[var(--color-info-bg)] text-[var(--color-info)] border-[var(--color-info-border)]",
  /* DESIGN.md v1.1: On citrus-lime, use ink only */
  "citrus-lime":
    "bg-[var(--color-citrus-lime)] text-[var(--color-ink)] border-[var(--color-border)]",
  ai:
    "bg-[var(--color-soft-lavender)] text-[var(--color-ai)] border-[var(--color-ai-border)]",
  neutral:
    "bg-[var(--color-warm-sand)] text-[var(--color-ink)] border-[var(--color-border)]",

  /* Legacy aliases */
  primary:
    "bg-[var(--color-info-bg)] text-[var(--color-cobalt)] border-[var(--color-info-border)]",
  amber:
    "bg-[var(--color-warning-bg)] text-[var(--color-warning)] border-[var(--color-warning-border)]",
};

export const Badge: React.FC<BadgeProps> = ({
  variant = "neutral",
  icon,
  children,
  className = "",
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[var(--radius-full)] text-xs font-semibold border whitespace-nowrap ${VARIANT_STYLES[variant]} ${className}`}
    >
      {icon && (
        <span className="inline-flex items-center shrink-0" aria-hidden="true">
          {icon}
        </span>
      )}
      <span>{children}</span>
    </span>
  );
};
