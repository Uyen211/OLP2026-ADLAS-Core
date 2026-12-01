// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  breadcrumbs?: BreadcrumbItem[];
  title: string;
  description?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  breadcrumbs,
  title,
  description,
  actions,
  badge,
}) => {
  return (
    <div className="w-full mb-6 pb-5 border-b border-[var(--border-subtle)]">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-[13px] text-[var(--ink-secondary)] mb-2.5"
        >
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && (
                <ChevronRight
                  className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0"
                  aria-hidden="true"
                />
              )}
              {crumb.href ? (
                <Link
                  to={crumb.href}
                  className="hover:text-[var(--ink-primary)] transition-colors font-medium truncate max-w-[200px]"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span
                  className="font-semibold text-[var(--ink-primary)] truncate max-w-[200px]"
                  aria-current="page"
                >
                  {crumb.label}
                </span>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-[-0.02em] leading-[1.2] text-[var(--ink-primary)]">
              {title}
            </h1>
            {badge}
          </div>
          {description && (
            <p className="text-sm sm:text-[15px] text-[var(--ink-secondary)] mt-1.5 max-w-[68ch] leading-relaxed">
              {description}
            </p>
          )}
        </div>

        {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
      </div>
    </div>
  );
};
