// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";
import { Sparkles } from "lucide-react";

export interface AISurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  subtitle?: string;
  label?: string;
  evidence?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Canonical AI Surface for Crisp Sky & Solar Academy:
 * - Uses Sky Mist (--color-sky-mist) with Sky border (--border-sky) and Teal AI accent
 * - Displays an explicit "AI" text label + Sparkles icon
 * - Provides an optional supporting-evidence slot so AI proposals stay traceable
 */
export const AISurface: React.FC<AISurfaceProps> = ({
  title,
  subtitle,
  label = "AI",
  evidence,
  children,
  className = "",
  ...rest
}) => {
  return (
    <section
      data-testid="ai-surface"
      className={`rounded-[var(--radius-lg)] bg-[var(--color-soft-lavender)] text-[var(--ink-primary)] border border-[var(--border-sky)] p-4 space-y-3 ${className}`}
      {...rest}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--color-canvas)] text-[var(--color-ai)] border border-[var(--color-ai-border)] text-xs font-semibold tracking-wide uppercase shrink-0">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            <span>{label}</span>
          </span>
          {title && (
            <h3 className="font-display text-sm font-semibold text-[var(--ink-primary)] truncate">
              {title}
            </h3>
          )}
        </div>
        {subtitle && (
          <span className="text-xs text-[var(--ink-secondary)]">{subtitle}</span>
        )}
      </div>

      <div className="text-sm text-[var(--ink-primary)] leading-relaxed">
        {children}
      </div>

      {evidence && (
        <div className="pt-3 border-t border-[var(--border-sky)] text-xs text-[var(--ink-secondary)]">
          {evidence}
        </div>
      )}
    </section>
  );
};
