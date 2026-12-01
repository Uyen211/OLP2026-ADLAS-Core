// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";
import { PageHeader, type BreadcrumbItem } from "../patterns/PageHeader";

export interface WorkspaceTab {
  id: string;
  label: string;
  icon?: React.ReactNode;
  count?: number;
  disabled?: boolean;
}

export interface WorkspaceShellProps {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
  tabs?: WorkspaceTab[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  children: React.ReactNode;
  className?: string;
}

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  title,
  description,
  badge,
  breadcrumbs,
  actions,
  tabs,
  activeTab,
  onTabChange,
  children,
  className = "",
}) => {
  return (
    <div className={`w-full flex flex-col min-h-full ${className}`}>
      <PageHeader
        title={title}
        description={description}
        badge={badge}
        breadcrumbs={breadcrumbs}
        actions={actions}
      />

      {tabs && tabs.length > 0 && (
        <div className="w-full border-b border-[var(--color-border)] mb-6 overflow-x-auto scrollbar-none">
          <nav
            aria-label="Workspace tabs"
            className="flex items-center gap-1 min-w-max pb-px"
            role="tablist"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={isActive}
                  aria-controls={`tabpanel-${tab.id}`}
                  disabled={tab.disabled}
                  onClick={() => onTabChange?.(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-t-[var(--radius-md)] transition-colors duration-[var(--duration-hover)] border-b-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 touch-manipulation select-none ${
                    isActive
                      ? "border-[var(--color-cobalt)] text-[var(--color-cobalt)] bg-[var(--color-info-bg)]/60"
                      : "border-transparent text-[var(--color-muted-ink)] hover:text-[var(--color-ink)] hover:bg-[var(--color-warm-sand)]/50"
                  } ${
                    tab.disabled
                      ? "opacity-50 cursor-not-allowed pointer-events-none"
                      : ""
                  }`}
                >
                  {tab.icon && (
                    <span className="shrink-0" aria-hidden="true">
                      {tab.icon}
                    </span>
                  )}
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 text-xs rounded-[var(--radius-full)] font-mono tabular-nums ${
                        isActive
                          ? "bg-[var(--color-citrus-lime)] text-[var(--color-ink)]"
                          : "bg-[var(--color-warm-sand)] text-[var(--color-muted-ink)]"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      )}

      <main
        role={tabs && tabs.length > 0 ? "tabpanel" : undefined}
        id={tabs && tabs.length > 0 ? `tabpanel-${activeTab}` : undefined}
        aria-labelledby={tabs && tabs.length > 0 ? `tab-${activeTab}` : undefined}
        className="w-full flex-1"
      >
        {children}
      </main>
    </div>
  );
};
