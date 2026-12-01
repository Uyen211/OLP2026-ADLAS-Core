// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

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

/**
 * Assessment Workspace Sandbox Shell (VISUAL-COMPOSITION.md §2.5):
 * Pure white L0 canvas, zero decorative distraction, high-contrast sticky header.
 */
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
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--ink-primary)] flex flex-col">
      {/* Sticky Security Top Bar */}
      <header className="sticky top-0 z-[var(--z-sticky)] min-h-[var(--topbar-height)] bg-[rgba(255,255,255,0.96)] backdrop-blur-[8px] text-[var(--ink-primary)] border-b border-[var(--border-subtle)] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-[var(--radius-md)] bg-[var(--color-solar)] text-[var(--ink-on-solar)] flex items-center justify-center shrink-0 shadow-[var(--shadow-xs)]">
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-bold text-[var(--ink-primary)] truncate">
              {title}
            </h1>
            {(subtitle || studentLabel) && (
              <p className="text-xs text-[var(--ink-secondary)] truncate">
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
      <main className="flex-1 w-full max-w-[1440px] mx-auto p-4 sm:p-6">
        {children}
      </main>
    </div>
  );
};
