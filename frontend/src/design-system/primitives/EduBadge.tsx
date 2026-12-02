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
import { CheckCircle2, AlertCircle, HelpCircle, Star, Sparkles, Info } from "lucide-react";

export type EduBadgeVariant =
  | "correct"
  | "incorrect"
  | "hint"
  | "amber"
  | "sky"
  | "gold"
  | "neutral";

export interface EduBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: EduBadgeVariant;
  label?: string;
  showIcon?: boolean;
}

const variantStyles: Record<
  EduBadgeVariant,
  { bg: string; text: string; border: string; defaultIcon: React.ReactNode }
> = {
  correct: {
    bg: "bg-[#ecfdf5]",
    text: "text-[#15803d]",
    border: "border-[#15803d]/20",
    defaultIcon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
  },
  incorrect: {
    bg: "bg-[#fef2f2]",
    text: "text-[#b91c1c]",
    border: "border-[#b91c1c]/20",
    defaultIcon: <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
  },
  hint: {
    bg: "bg-[#fffbeb]",
    text: "text-[#7a4100]",
    border: "border-[#f58b05]/30",
    defaultIcon: <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
  },
  amber: {
    bg: "bg-[#fdefb1]/40",
    text: "text-[#a15809]",
    border: "border-[#a15809]/30",
    defaultIcon: <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#a15809]" aria-hidden="true" />,
  },
  sky: {
    bg: "bg-[#72bdc0]/15",
    text: "text-[#539189]",
    border: "border-[#539189]/30",
    defaultIcon: <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#539189]" aria-hidden="true" />,
  },
  gold: {
    bg: "bg-[#dda547]/15",
    text: "text-[#a15809]",
    border: "border-[#dda547]/40",
    defaultIcon: <Star className="w-3.5 h-3.5 shrink-0 fill-current text-[#dda547]" aria-hidden="true" />,
  },
  neutral: {
    bg: "bg-[#f1f5f9]",
    text: "text-[#475569]",
    border: "border-[#cbd5e1]",
    defaultIcon: <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
  },
};

export const EduBadge: React.FC<EduBadgeProps> = ({
  variant = "neutral",
  label,
  showIcon = true,
  children,
  className = "",
  ...props
}) => {
  const current = variantStyles[variant] || variantStyles.neutral;
  const content = label || children;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full border ${current.bg} ${current.text} ${current.border} ${className}`}
      {...props}
    >
      {showIcon && current.defaultIcon}
      <span>{content}</span>
    </span>
  );
};
