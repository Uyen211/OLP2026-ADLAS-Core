// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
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

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  badge?: string | number;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface TabsProps<T extends string = string> {
  items: TabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  className?: string;
}

export function Tabs<T extends string = string>({
  items,
  activeId,
  onChange,
  className = "",
}: TabsProps<T>) {
  return (
    <div
      className={`flex items-center gap-1 border-b border-[rgba(15,23,42,0.08)] overflow-x-auto ${className}`}
      role="tablist"
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            className={`relative inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors duration-150 disabled:opacity-45 disabled:cursor-not-allowed ${
              isActive
                ? "text-[#0284C7]"
                : "text-[#475569] hover:text-[#0F172A] hover:bg-white/70 rounded-t-[10px]"
            }`}
          >
            {item.icon && <span className="shrink-0">{item.icon}</span>}
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span
                className={`px-2 py-0.5 text-[11px] font-bold rounded-full tabular-nums ${
                  isActive
                    ? "bg-[#E0F2FE] text-[#0369A1]"
                    : "bg-[#F1F5F9] text-[#475569]"
                }`}
              >
                {item.badge}
              </span>
            )}
            {isActive && (
              <span
                className="absolute bottom-0 left-2 right-2 h-[2.5px] rounded-t-full bg-[#0284C7]"
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
