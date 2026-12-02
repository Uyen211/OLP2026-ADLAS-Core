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

export type BadgeVariant =
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "info"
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
    primary: "bg-[#EAF6FA] text-[#0F2236] border-[#7FBBDD]",
    success: "bg-[#ECFDF5] text-[#15803D] border-[rgba(21,128,61,0.28)]",
    warning: "bg-[#FFFBEB] text-[#B45309] border-[rgba(245,139,5,0.45)]",
    danger: "bg-[#FEF2F2] text-[#B91C1C] border-[rgba(185,28,28,0.28)]",
    info: "bg-[#F0F9FF] text-[#0369A1] border-[rgba(3,105,161,0.28)]",
    amber: "bg-[#FFC22F]/25 text-[#7A4100] border-[#F58B05]/50",
    neutral: "bg-[#F1F5F9] text-[#4A5F75] border-[rgba(15,34,54,0.12)]",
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
