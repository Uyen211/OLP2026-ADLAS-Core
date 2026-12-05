// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import { useLayoutEffect, useRef, useState } from "react";
import type { TabItem } from "./Tabs";

export interface GlassSegmentedTabsProps<T extends string = string> {
  items: TabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
  className?: string;
}

export function GlassSegmentedTabs<T extends string = string>({
  items,
  activeId,
  onChange,
  ariaLabel = "Điều hướng phân mục",
  className = "",
}: GlassSegmentedTabsProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number; top: number; height: number } | null>(
    null
  );

  useLayoutEffect(() => {
    const updatePill = () => {
      const container = containerRef.current;
      const activeBtn = btnRefs.current[activeId];
      if (!container || !activeBtn) return;
      setPill({
        left: activeBtn.offsetLeft,
        top: activeBtn.offsetTop,
        width: activeBtn.offsetWidth,
        height: activeBtn.offsetHeight,
      });
    };
    updatePill();
    window.addEventListener("resize", updatePill);
    return () => window.removeEventListener("resize", updatePill);
  }, [activeId, items]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`relative inline-flex flex-wrap items-center gap-1 p-1.5 rounded-[16px] glass-surface-1 ${className}`}
    >
      {pill && (
        <span
          aria-hidden="true"
          style={{
            transform: `translate3d(${pill.left}px, ${pill.top}px, 0)`,
            width: `${pill.width}px`,
            height: `${pill.height}px`,
            transition:
              "transform 380ms var(--ease-spring), width 320ms var(--ease-out-expo)",
          }}
          className="pointer-events-none absolute left-0 top-0 rounded-[12px] bg-white/95 border border-[rgba(2,132,199,0.2)] shadow-[0_6px_18px_-6px_rgba(2,132,199,0.22)]"
        />
      )}

      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={(el) => {
              btnRefs.current[item.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            className={`relative z-10 inline-flex items-center gap-2 min-h-[36px] px-3.5 py-1.5 rounded-[12px] text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-200 disabled:opacity-45 disabled:cursor-not-allowed ${
              active
                ? "text-[#0284C7]"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            {item.icon && <span className="shrink-0">{item.icon}</span>}
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums transition-colors ${
                  active
                    ? "bg-[#E0F2FE] text-[#0369A1]"
                    : "bg-white/75 text-[#64748B]"
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
