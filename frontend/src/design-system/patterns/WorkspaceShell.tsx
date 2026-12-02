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
import { PageHeader, BreadcrumbItem } from "./PageHeader";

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
        <div className="w-full border-b border-[rgba(15,34,54,0.12)] mb-6 overflow-x-auto scrollbar-none">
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
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={isActive}
                  aria-controls={`tabpanel-${tab.id}`}
                  disabled={tab.disabled}
                  onClick={() => onTabChange?.(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-t-lg transition-colors border-b-2 outline-none touch-manipulation select-none ${
                    isActive
                      ? "border-[#f58b05] text-[#0f2236] bg-[#f5fbfd]"
                      : "border-transparent text-[#4a5f75] hover:text-[#0f2236] hover:bg-[#f5fbfd]/50"
                  } ${
                    tab.disabled
                      ? "opacity-50 cursor-not-allowed pointer-events-none"
                      : ""
                  }`}
                >
                  {tab.icon && <span className="shrink-0">{tab.icon}</span>}
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 text-xs rounded-full font-mono ${
                        isActive
                          ? "bg-[#ffc22f] text-[#1a1400]"
                          : "bg-[rgba(15,34,54,0.08)] text-[#4a5f75]"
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
