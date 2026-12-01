// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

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
      className={`flex items-center gap-1 border-b border-[var(--border-subtle)] overflow-x-auto ${className}`}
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
            className={`relative inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors duration-[var(--duration-button)] disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] ${
              isActive
                ? "text-ink"
                : "text-ink-secondary hover:text-ink hover:bg-sky-mist/60 rounded-t-[var(--radius-sm)]"
            }`}
          >
            {item.icon && <span className="shrink-0">{item.icon}</span>}
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span
                className={`px-2 py-0.5 text-xs font-mono font-bold rounded-pill tabular-nums ${
                  isActive
                    ? "bg-solar/20 text-ink-solar"
                    : "bg-sky-mist text-ink-secondary"
                }`}
              >
                {item.badge}
              </span>
            )}
            {isActive && (
              <span
                className="absolute bottom-0 left-2 right-2 h-[3px] rounded-t-full bg-solar"
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
