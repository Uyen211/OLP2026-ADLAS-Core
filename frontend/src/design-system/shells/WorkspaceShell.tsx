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
        <div className="w-full border-b border-[var(--border-subtle)] mb-6 overflow-x-auto scrollbar-none">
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
                  className={`btn-tactile inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-t-[var(--radius-md)] border-b-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 touch-manipulation select-none ${
                    isActive
                      ? "border-[var(--color-solar)] text-[var(--ink-primary)] bg-[var(--color-sky-mist)]/70"
                      : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--color-sky-whisper)]"
                  } ${
                    tab.disabled
                      ? "opacity-50 cursor-not-allowed pointer-events-none"
                      : ""
                  }`}
                >
                  {tab.icon && (
                    <span
                      className={`shrink-0 ${
                        isActive ? "text-[var(--ink-solar-text)]" : "text-[var(--ink-secondary)]"
                      }`}
                      aria-hidden="true"
                    >
                      {tab.icon}
                    </span>
                  )}
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 text-xs rounded-[var(--radius-pill)] font-mono tabular-nums ${
                        isActive
                          ? "bg-[var(--color-sunshine)] text-[var(--ink-primary)]"
                          : "bg-[var(--color-sky-mist)] text-[var(--ink-secondary)]"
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
