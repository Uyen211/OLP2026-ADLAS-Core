// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useRef } from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant =
  | "primary"
  | "navy"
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
  /** Subtle <= 5px cursor-following magnetic pull on fine pointers (disabled on reduced-motion) */
  magnetic?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  /* DESIGN-CORE.md §7.1: Solar Orange (#F58B05) + Deep Navy (#0F2236) ink (~7.5:1 AA) */
  primary:
    "bg-[var(--color-primary)] text-[var(--color-on-primary)] border-transparent hover:bg-[var(--color-primary-hover)] hover:shadow-[var(--shadow-sm)] active:bg-[var(--color-primary-active)] shadow-[var(--shadow-xs)]",
  /* Authoritative Secondary: Deep Navy (#0F2236) + Pure White (#FFFFFF) ink */
  navy:
    "bg-[var(--color-navy)] text-[var(--ink-on-navy)] border-transparent hover:bg-[var(--navy-hover)] hover:shadow-[var(--shadow-sm)] shadow-[var(--shadow-xs)]",
  /* Secondary: Sky Mist (#EAF6FA) + Deep Navy (#0F2236) + Sky border */
  secondary:
    "bg-[var(--color-sky-mist)] text-[var(--ink-primary)] border-[var(--border-sky)] hover:bg-[var(--color-sky-ice)]",
  /* Ghost / Tertiary: Transparent + Deep Navy ink, Sky Mist hover */
  tertiary:
    "bg-transparent text-[var(--ink-primary)] border-transparent hover:bg-[var(--color-sky-mist)]",
  /* Destructive: Danger Red (#B91C1C) + White ink */
  destructive:
    "bg-[var(--status-danger)] text-[var(--color-on-danger)] border-transparent hover:opacity-90",
  /* Icon-only: requires aria-label on consumer */
  "icon-only":
    "bg-transparent text-[var(--ink-primary)] border-transparent hover:bg-[var(--color-sky-mist)] !px-0",

  /* Backward-compatibility aliases mapped to canonical variants */
  accent:
    "bg-[var(--color-primary)] text-[var(--color-on-primary)] border-transparent hover:bg-[var(--color-primary-hover)] hover:shadow-[var(--shadow-sm)] active:bg-[var(--color-primary-active)] shadow-[var(--shadow-xs)]",
  outline:
    "bg-[var(--color-canvas)] text-[var(--ink-primary)] border-[var(--border-default)] hover:bg-[var(--color-sky-whisper)] hover:border-[var(--border-strong)]",
  ghost:
    "bg-transparent text-[var(--ink-primary)] border-transparent hover:bg-[var(--color-sky-mist)]",
  danger:
    "bg-[var(--status-danger)] text-[var(--color-on-danger)] border-transparent hover:opacity-90",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-[36px] px-3 text-xs",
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
      magnetic = false,
      leftIcon,
      rightIcon,
      disabled,
      className = "",
      children,
      type = "button",
      onMouseMove,
      onMouseLeave,
      ...rest
    },
    ref
  ) => {
    const isIconOnly = variant === "icon-only";
    const sizeCls = isIconOnly ? ICON_ONLY_SIZES[size] : SIZE_CLASSES[size];
    const localRef = useRef<HTMLButtonElement | null>(null);

    const setRefs = useCallback(
      (node: HTMLButtonElement | null) => {
        localRef.current = node;
        if (typeof ref === "function") {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref]
    );

    const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
      onMouseMove?.(e);
      if (!magnetic || disabled || loading || !localRef.current) return;
      if (
        typeof window !== "undefined" &&
        (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
          !window.matchMedia("(pointer: fine)").matches)
      ) {
        return;
      }
      const rect = localRef.current.getBoundingClientRect();
      const dx = ((e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)) * 5;
      const dy = ((e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)) * 4;
      localRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    };

    const handleMouseLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
      onMouseLeave?.(e);
      if (magnetic && localRef.current) {
        localRef.current.style.transform = "";
      }
    };

    return (
      <button
        ref={setRefs}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className={`group btn-tactile relative inline-flex items-center justify-center gap-2 font-semibold rounded-[var(--radius-md)] border select-none whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 disabled:opacity-55 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${sizeCls} ${className}`}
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
            <span
              className="shrink-0 inline-flex items-center transition-transform duration-[var(--duration-hover)] group-hover:scale-105"
              aria-hidden="true"
            >
              {leftIcon}
            </span>
          )}
          {children}
          {rightIcon && (
            <span
              className="shrink-0 inline-flex items-center transition-transform duration-[var(--duration-hover)] group-hover:translate-x-0.5"
              aria-hidden="true"
            >
              {rightIcon}
            </span>
          )}
        </span>
      </button>
    );
  }
);

Button.displayName = "Button";
