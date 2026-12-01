// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";

export type BadgeVariant =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "sunshine"
  | "sky"
  | "ai"
  | "neutral"
  /* Backward-compatibility aliases */
  | "citrus-lime"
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
    "bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]",
  warning:
    "bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]",
  danger:
    "bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]",
  info:
    "bg-[var(--status-info-bg)] text-[var(--status-info)] border-[var(--status-info-border)]",
  /* DESIGN-CORE.md §7.3: Sunshine Yellow (#FFC22F) + Deep Navy (#0F2236) ink */
  sunshine:
    "bg-[var(--color-sunshine)] text-[var(--ink-primary)] border-transparent",
  sky:
    "bg-[var(--color-sky-ice)] text-[var(--ink-primary)] border-[var(--border-sky)]",
  ai:
    "bg-[var(--color-ai-surface)] text-[var(--color-ai)] border-[var(--color-ai-border)]",
  neutral:
    "bg-[var(--color-sky-mist)] text-[var(--ink-primary)] border-[var(--border-sky)]",

  /* Legacy aliases */
  "citrus-lime":
    "bg-[var(--color-sunshine)] text-[var(--ink-primary)] border-transparent",
  primary:
    "bg-[var(--status-info-bg)] text-[var(--status-info)] border-[var(--status-info-border)]",
  amber:
    "bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]",
};

export const Badge: React.FC<BadgeProps> = ({
  variant = "neutral",
  icon,
  children,
  className = "",
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[var(--radius-pill)] text-xs font-semibold border whitespace-nowrap ${VARIANT_STYLES[variant]} ${className}`}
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
