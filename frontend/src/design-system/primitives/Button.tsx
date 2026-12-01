// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "tertiary"
  | "destructive"
  | "icon-only"
  /* Backward-compatibility aliases */
  | "accent"
  | "outline"
  | "ghost"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  /* DESIGN.md v1.1: Primary (#F16B45 fill + #252821 ink text, never white text) */
  primary:
    "bg-[var(--color-primary)] text-[var(--color-on-primary)] border-transparent hover:bg-[var(--color-primary-hover)]",
  /* DESIGN.md v1.1: Secondary (#FFFEFA fill + 1px solid #7E7A6C border-control) */
  secondary:
    "bg-[var(--color-paper-white)] text-[var(--color-ink)] border-[var(--color-border-control)] hover:bg-[var(--color-warm-sand)]",
  /* DESIGN.md v1.1: Tertiary (#4055C0 text-only) */
  tertiary:
    "bg-transparent text-[var(--color-cobalt)] border-transparent hover:bg-[var(--color-info-bg)]",
  /* DESIGN.md v1.1: Destructive (#A8352D fill + #FFFEFA text) */
  destructive:
    "bg-[var(--color-danger)] text-[var(--color-on-danger)] border-transparent hover:opacity-90",
  /* DESIGN.md v1.1: Icon-only (requires aria-label on consumer) */
  "icon-only":
    "bg-transparent text-[var(--color-ink)] border-transparent hover:bg-[var(--color-warm-sand)] !px-0",

  /* Legacy aliases mapped to canonical variants */
  accent:
    "bg-[var(--color-primary)] text-[var(--color-on-primary)] border-transparent hover:bg-[var(--color-primary-hover)]",
  outline:
    "bg-[var(--color-paper-white)] text-[var(--color-ink)] border-[var(--color-border-control)] hover:bg-[var(--color-warm-sand)]",
  ghost:
    "bg-transparent text-[var(--color-cobalt)] border-transparent hover:bg-[var(--color-info-bg)]",
  danger:
    "bg-[var(--color-danger)] text-[var(--color-on-danger)] border-transparent hover:opacity-90",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-[36px] sm:min-h-[34px] px-3 text-xs",
  md: "min-h-[44px] sm:min-h-[40px] px-4 text-sm",
  lg: "min-h-[44px] px-5 text-base",
};

const ICON_ONLY_SIZES: Record<ButtonSize, string> = {
  sm: "h-9 w-9 min-h-[36px] min-w-[36px]",
  md: "h-11 w-11 sm:h-10 sm:w-10",
  lg: "h-11 w-11",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      loading = false,
      leftIcon,
      rightIcon,
      disabled,
      className = "",
      children,
      type = "button",
      ...rest
    },
    ref
  ) => {
    const isIconOnly = variant === "icon-only";
    const sizeCls = isIconOnly ? ICON_ONLY_SIZES[size] : SIZE_CLASSES[size];

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={`btn-tactile relative inline-flex items-center justify-center gap-2 font-semibold rounded-[var(--radius-md)] border select-none whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${sizeCls} ${className}`}
        {...rest}
      >
        {loading && (
          <span
            className="absolute inset-0 flex items-center justify-center"
            aria-hidden="true"
          >
            <Loader2 className="h-4 w-4 animate-spin" />
          </span>
        )}
        <span
          className={`inline-flex items-center justify-center gap-2 ${
            loading ? "invisible" : ""
          }`}
        >
          {leftIcon && (
            <span className="shrink-0 inline-flex items-center" aria-hidden="true">
              {leftIcon}
            </span>
          )}
          {children}
          {rightIcon && (
            <span className="shrink-0 inline-flex items-center" aria-hidden="true">
              {rightIcon}
            </span>
          )}
        </span>
      </button>
    );
  }
);

Button.displayName = "Button";
