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
 * Canonical AI Surface per DESIGN.md v1.1 & EXPERIENCE.md §2/§8:
 * - Uses --color-soft-lavender (#E7E2F6 light / #34304A dark)
 * - Displays a visible "AI" text label + consistent marker icon
 * - Provides an optional supporting-evidence slot so AI suggestions stay traceable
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
      className={`rounded-[var(--radius-md)] bg-[var(--color-soft-lavender)] text-[var(--color-ink)] border border-[var(--color-ai-border)] p-4 space-y-3 ${className}`}
      {...rest}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--radius-full)] bg-[var(--color-paper-white)] text-[var(--color-ai)] border border-[var(--color-ai-border)] text-[11px] font-semibold tracking-wide uppercase shrink-0">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            <span>{label}</span>
          </span>
          {title && (
            <h3 className="text-sm font-semibold text-[var(--color-ink)] truncate">
              {title}
            </h3>
          )}
        </div>
        {subtitle && (
          <span className="text-xs text-[var(--color-muted-ink)]">{subtitle}</span>
        )}
      </div>

      <div className="text-sm text-[var(--color-ink)] leading-relaxed">
        {children}
      </div>

      {evidence && (
        <div className="pt-3 border-t border-[var(--color-ai-border)] text-xs text-[var(--color-muted-ink)]">
          {evidence}
        </div>
      )}
    </section>
  );
};
