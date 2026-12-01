// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";
import { clsx } from "clsx";

export interface PillFilterOption<T extends string = string> {
  value: T;
  label: string;
  count?: number;
}

export interface PillFilterProps<T extends string = string> {
  options: PillFilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function PillFilter<T extends string = string>({
  options,
  value,
  onChange,
  className,
}: PillFilterProps<T>): React.ReactElement {
  return (
    <div className={clsx("flex flex-wrap items-center gap-2", className)}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-pill border px-4 py-1.5 text-sm font-semibold transition-colors duration-[var(--duration-button)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]",
              active
                ? "border-[var(--border-sky)] bg-sky-ice text-ink"
                : "border-transparent bg-transparent text-ink-secondary hover:bg-sky-whisper hover:text-ink"
            )}
          >
            <span>{opt.label}</span>
            {typeof opt.count === "number" && (
              <span className="font-mono tabular-nums text-xs text-ink-secondary">
                ({opt.count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
