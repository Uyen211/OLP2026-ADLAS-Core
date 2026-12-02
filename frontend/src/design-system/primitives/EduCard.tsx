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

export type EduCardVariant =
  | "surface"
  | "tint"
  | "subtle"
  | "interactive"
  | "dot-grid";

export interface EduCardProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  variant?: EduCardVariant;
  padding?: "none" | "sm" | "md" | "lg";
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  headerAction?: React.ReactNode;
}

const variantStyles: Record<EduCardVariant, string> = {
  surface: "bg-white border border-[rgba(15,34,54,0.12)] shadow-sm",
  tint: "bg-[#f5fbfd] border border-[rgba(127,187,221,0.55)]",
  subtle: "bg-[#eaf6fa] border border-[rgba(127,187,221,0.35)]",
  interactive:
    "bg-white border border-[rgba(15,34,54,0.12)] hover:border-[#7fbbdd] hover:shadow-md transition-all duration-150 cursor-pointer",
  "dot-grid": "edu-dot-grid border border-[rgba(127,187,221,0.55)]",
};

const paddingStyles = {
  none: "p-0",
  sm: "p-3 sm:p-4",
  md: "p-4 sm:p-6",
  lg: "p-6 sm:p-8",
};

export const EduCard: React.FC<EduCardProps> = ({
  variant = "surface",
  padding = "md",
  title,
  subtitle,
  headerAction,
  className = "",
  children,
  ...props
}) => {
  const hasHeader = Boolean(title || subtitle || headerAction);

  return (
    <div
      className={`rounded-2xl ${variantStyles[variant]} ${paddingStyles[padding]} ${className}`}
      {...props}
    >
      {hasHeader && (
        <div className="flex items-start justify-between gap-4 mb-4 pb-3 border-b border-[rgba(15,34,54,0.08)]">
          <div>
            {title && (
              <h3 className="text-base sm:text-lg font-bold text-[#0f2236]">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-xs sm:text-sm text-[#4a5f75] mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </div>
      )}
      {children}
    </div>
  );
};
