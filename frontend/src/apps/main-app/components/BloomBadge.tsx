// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";
import { clsx } from "clsx";
import type { BloomLevel } from "../../../types/course";

export const BLOOM_META: Record<
  BloomLevel,
  { label: string; groupLabel: string; badgeClass: string }
> = {
  REMEMBER: {
    label: "Nhận biết",
    groupLabel: "Nhận biết",
    badgeClass: "bg-sky-mist text-ink-secondary border border-[var(--border-subtle)]",
  },
  UNDERSTAND: {
    label: "Thông hiểu",
    groupLabel: "Thông hiểu",
    badgeClass: "bg-sky-ice text-ink border border-[var(--border-sky)]",
  },
  APPLY: {
    label: "Vận dụng",
    groupLabel: "Vận dụng",
    badgeClass: "bg-sky-link text-canvas",
  },
  ANALYZE: {
    label: "Phân tích",
    groupLabel: "Phân tích - Đánh giá",
    badgeClass: "bg-navy text-navy-on",
  },
  EVALUATE: {
    label: "Đánh giá",
    groupLabel: "Phân tích - Đánh giá",
    badgeClass: "bg-navy text-navy-on",
  },
  CREATE: {
    label: "Sáng tạo",
    groupLabel: "Sáng tạo",
    badgeClass: "bg-solar text-solar-on",
  },
};

export interface BloomBadgeProps {
  level: BloomLevel;
  className?: string;
}

export const BloomBadge: React.FC<BloomBadgeProps> = ({ level, className }) => {
  const meta = BLOOM_META[level] ?? BLOOM_META.UNDERSTAND;
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-pill px-3 py-0.5 text-xs font-semibold",
        meta.badgeClass,
        className
      )}
    >
      {meta.label}
    </span>
  );
};
