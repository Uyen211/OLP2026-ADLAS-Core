// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";
import { clsx } from "clsx";

export interface PillTabItem<T extends string = string> {
  value: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export interface PillTabsProps<T extends string = string> {
  items: PillTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function PillTabs<T extends string = string>({
  items,
  value,
  onChange,
  className,
}: PillTabsProps<T>): React.ReactElement {
  return (
    <div
      role="tablist"
      className={clsx(
        "inline-flex flex-wrap items-center gap-1 rounded-[var(--radius-md)] border border-[var(--border-sky)] bg-sky-mist p-1",
        className
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={clsx(
              "inline-flex items-center gap-2 rounded-[var(--radius-sm)] px-4 py-2 text-sm font-semibold transition-colors duration-[var(--duration-button)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]",
              active
                ? "bg-canvas text-ink shadow-xs"
                : "text-ink-secondary hover:bg-canvas/60 hover:text-ink"
            )}
          >
            {item.icon}
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span className="rounded-pill bg-sky-whisper border border-[var(--border-subtle)] px-2 py-0.5 font-mono tabular-nums text-xs text-ink-secondary">
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
