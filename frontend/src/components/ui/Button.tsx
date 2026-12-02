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
      "btn-tactile inline-flex items-center justify-center gap-2 font-semibold rounded-[10px] border select-none whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed";

    const variants: Record<ButtonVariant, string> = {
      primary:
        "bg-[#0F2236] text-white border-[#0F2236] hover:bg-[#173452] hover:border-[#173452] shadow-sm",
      accent:
        "bg-[#F58B05] text-[#1A1400] border-[#F58B05] hover:bg-[#D97706] hover:border-[#D97706] shadow-sm",
      secondary:
        "bg-[#EAF6FA] text-[#0F2236] border-[#7FBBDD] hover:bg-[#C4E9F2] hover:border-[#2A6E94]",
      outline:
        "bg-white text-[#0F2236] border-[rgba(15,34,54,0.2)] hover:bg-[#F5FBFD] hover:border-[#7FBBDD]",
      ghost:
        "bg-transparent text-[#2B4257] border-transparent hover:bg-[#EAF6FA] hover:text-[#0F2236]",
      danger:
        "bg-[#B91C1C] text-white border-[#B91C1C] hover:bg-[#991B1B] hover:border-[#991B1B] shadow-sm",
    };

    const sizes: Record<ButtonSize, string> = {
      sm: "min-h-[34px] px-3 py-1.5 text-xs",
      md: "min-h-[40px] px-4 py-2 text-sm",
      lg: "min-h-[46px] px-5 py-2.5 text-base",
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
