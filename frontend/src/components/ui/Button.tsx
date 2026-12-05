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

import React from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant = "primary" | "accent" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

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
    const base =
      "btn-tactile inline-flex items-center justify-center gap-2 font-semibold rounded-[10px] border select-none whitespace-nowrap disabled:opacity-48 disabled:cursor-not-allowed";

    const variants: Record<ButtonVariant, string> = {
      primary:
        "bg-[#0284C7] text-white border-[#0284C7] hover:bg-[#0369A1] hover:border-[#0369A1] shadow-[0_2px_10px_-2px_rgba(2,132,199,0.38)]",
      accent:
        "bg-[#0284C7] text-white border-[#0284C7] hover:bg-[#0369A1] hover:border-[#0369A1] shadow-[0_2px_10px_-2px_rgba(2,132,199,0.38)]",
      secondary:
        "bg-white/88 backdrop-blur-md text-[#0F172A] border-[rgba(15,23,42,0.12)] hover:bg-[#F0F9FF] hover:border-[#BAE6FD] hover:text-[#0369A1] shadow-[0_1px_3px_rgba(15,23,42,0.04)]",
      outline:
        "bg-white/75 backdrop-blur-sm text-[#0F172A] border-[rgba(15,23,42,0.16)] hover:bg-white hover:border-[#0284C7]/40 hover:text-[#0369A1]",
      ghost:
        "bg-transparent text-[#475569] border-transparent hover:bg-[#F1F5F9]/85 hover:text-[#0F172A]",
      danger:
        "bg-[#C83246] text-white border-[#C83246] hover:bg-[#A62537] hover:border-[#A62537] shadow-[0_2px_10px_-2px_rgba(200,50,70,0.32)]",
    };

    const sizes: Record<ButtonSize, string> = {
      sm: "min-h-[34px] px-3 py-1.5 text-xs",
      md: "min-h-[40px] px-4 py-2 text-sm",
      lg: "min-h-[44px] px-5 py-2.5 text-sm",
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
        {...rest}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          leftIcon && <span className="shrink-0 inline-flex items-center">{leftIcon}</span>
        )}
        <span>{children}</span>
        {!loading && rightIcon && (
          <span className="shrink-0 inline-flex items-center">{rightIcon}</span>
        )}
      </button>
    );
  }
);

Button.displayName = "Button";
