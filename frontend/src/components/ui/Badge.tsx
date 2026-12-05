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

export type BadgeVariant =
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "ai"
  | "amber"
  | "neutral";

export interface BadgeProps {
  variant?: BadgeVariant;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  variant = "neutral",
  icon,
  children,
  className = "",
}) => {
  const variantStyles: Record<BadgeVariant, string> = {
    primary: "bg-[#E0F2FE]/80 text-[#0369A1] border-[#BAE6FD]",
    success: "bg-[#ECFDF5]/90 text-[#2E7D5B] border-[#A7F3D0]",
    warning: "bg-[#FFFBEB]/90 text-[#B47B1E] border-[#FDE68A]",
    danger: "bg-[#FFF1F2]/90 text-[#C83246] border-[#FECDD3]",
    info: "bg-[#F0F9FF]/90 text-[#0284C7] border-[#BAE6FD]",
    ai: "bg-[#EEF2FF]/90 text-[#4F6BD8] border-[#C7D2FE]",
    amber: "bg-[#FFFBEB]/90 text-[#926114] border-[#FDE68A]",
    neutral: "bg-[#F1F5F9]/90 text-[#475569] border-[rgba(15,23,42,0.08)]",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${variantStyles[variant]} ${className}`}
    >
      {icon && <span className="inline-flex items-center shrink-0">{icon}</span>}
      <span>{children}</span>
    </span>
  );
};

export const StatusBadge = Badge;
