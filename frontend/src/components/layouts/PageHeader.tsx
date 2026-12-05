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

export interface PageHeaderProps {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  backgroundLayer?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  badge,
  meta,
  actions,
  backgroundLayer,
  className = "",
}) => {
  return (
    <header
      className={`relative overflow-hidden glass-surface-2 rounded-[22px] px-5 py-4 sm:px-7 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}
    >
      {backgroundLayer && (
        <div className="pointer-events-none absolute inset-0 opacity-85" aria-hidden="true">
          {backgroundLayer}
        </div>
      )}
      <div className="relative z-10 space-y-1.5 min-w-0">
        {meta && <div className="flex flex-wrap items-center gap-2">{meta}</div>}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] truncate">
            {title}
          </h1>
          {badge}
        </div>
        {description && (
          <p className="text-sm text-[#334155] leading-relaxed max-w-3xl">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="relative z-10 flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
      )}
    </header>
  );
};

export const FrostedPageHeader = PageHeader;
