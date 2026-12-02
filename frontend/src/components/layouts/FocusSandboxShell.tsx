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
import { ShieldAlert } from "lucide-react";

export interface FocusSandboxShellProps {
  title: string;
  subtitle?: string;
  studentLabel?: string;
  timerNode?: React.ReactNode;
  statusNode?: React.ReactNode;
  actions?: React.ReactNode;
  banner?: React.ReactNode;
  children: React.ReactNode;
}

export const FocusSandboxShell: React.FC<FocusSandboxShellProps> = ({
  title,
  subtitle,
  studentLabel,
  timerNode,
  statusNode,
  actions,
  banner,
  children,
}) => {
  return (
    <div className="min-h-screen bg-[#F5FBFD] text-[#0F2236] flex flex-col">
      {/* Security Top Bar */}
      <header className="sticky top-0 z-40 min-h-[60px] bg-[#0F2236] text-white px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-[8px] bg-[#F58B05] text-[#1A1400] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-bold text-white truncate">
              {title}
            </h1>
            {(subtitle || studentLabel) && (
              <p className="text-xs text-[#C4E9F2] truncate">
                {[subtitle, studentLabel].filter(Boolean).join(" • ")}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {statusNode}
          {timerNode}
          {actions}
        </div>
      </header>

      {/* Optional Warning / Offline Banner */}
      {banner && <div className="w-full">{banner}</div>}

      {/* Focused Workspace */}
      <main className="flex-1 w-full max-w-[1400px] mx-auto p-4 sm:p-6">
        {children}
      </main>
    </div>
  );
};
