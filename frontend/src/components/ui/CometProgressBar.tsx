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

export interface CometProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  showPercent?: boolean;
  tone?: "primary" | "success" | "warning" | "danger";
  size?: "sm" | "md";
  className?: string;
}

export const CometProgressBar: React.FC<CometProgressBarProps> = ({
  value,
  max = 100,
  label,
  showPercent = false,
  tone = "primary",
  size = "sm",
  className = "",
}) => {
  const safeMax = max <= 0 ? 100 : max;
  const pct = Math.max(0, Math.min(100, Math.round((value / safeMax) * 100)));

  const fillStyles: Record<NonNullable<CometProgressBarProps["tone"]>, string> = {
    primary:
      pct >= 100
        ? "bg-gradient-to-r from-[#2E7D5B] to-[#34D399]"
        : "bg-gradient-to-r from-[#0284C7] via-[#38BDF8] to-[#7DD3FC]",
    success: "bg-gradient-to-r from-[#2E7D5B] to-[#34D399]",
    warning: "bg-gradient-to-r from-[#C98A2C] to-[#F59E0B]",
    danger: "bg-gradient-to-r from-[#C83246] to-[#FB7185]",
  };

  const trackHeight = size === "md" ? "h-2" : "h-1.5";

  return (
    <div className={`space-y-1.5 ${className}`}>
      {(label || showPercent) && (
        <div className="flex items-center justify-between gap-2 text-xs">
          {label ? <span className="font-medium text-[#475569] truncate">{label}</span> : <span />}
          {showPercent && (
            <span className="font-numeric font-semibold text-[#0F172A] tabular-nums">{pct}%</span>
          )}
        </div>
      )}
      <div
        className={`w-full ${trackHeight} rounded-full bg-[#E2E8F0]/75 overflow-visible`}
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || "Tiến độ"}
      >
        <div
          className={`h-full ${pct > 4 ? "comet-progress-fill" : "rounded-full"} ${fillStyles[tone]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};
