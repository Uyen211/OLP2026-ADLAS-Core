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

export interface AdlasLogoProps {
  size?: number;
  darkText?: boolean;
  compact?: boolean;
  className?: string;
}

export const AdlasMarkIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 36,
  className = "",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="40" height="40" rx="10" fill="#EFF6FF" />
    <path d="M20 7L9.5 31H15.2L20 19.6V7Z" fill="#1D4ED8" />
    <path d="M20 7L30.5 31H24.8L20 19.6V7Z" fill="#38BDF8" />
    <path d="M6 24.5H34" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
    <path
      d="M27.5 6.5L28.4 8.8L30.7 9.7L28.4 10.6L27.5 12.9L26.6 10.6L24.3 9.7L26.6 8.8L27.5 6.5Z"
      fill="#0284C7"
    />
  </svg>
);

export const AdlasLogo: React.FC<AdlasLogoProps> = ({
  size = 36,
  darkText = true,
  compact = false,
  className = "",
}) => {
  return (
    <div
      className={`inline-flex select-none ${
        compact ? "flex-col items-center gap-0.5" : "items-center gap-2.5"
      } ${className}`}
    >
      <AdlasMarkIcon size={size} />
      <span
        className={`font-extrabold tracking-tight ${
          compact ? "text-[11px] leading-none" : "text-xl"
        } ${darkText ? "text-slate-900" : "text-white"}`}
      >
        A!HOC
      </span>
    </div>
  );
};
