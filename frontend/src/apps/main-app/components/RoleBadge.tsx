// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";
import { clsx } from "clsx";
import type { ContextualRole } from "../../../types/course";

export interface RoleBadgeProps {
  role?: ContextualRole | string | null;
  className?: string;
}

export const RoleBadge: React.FC<RoleBadgeProps> = ({ role, className }) => {
  if (!role) return null;

  const upper = role.toUpperCase();
  let label = "SINH VIÊN";
  let styleClass = "bg-sky-mist text-ink-secondary border border-[var(--border-subtle)]";

  if (upper === "INSTRUCTOR") {
    label = "GIẢNG VIÊN";
    styleClass = "bg-sky-ice text-ink border border-[var(--border-sky)]";
  } else if (upper === "TA") {
    label = "TRỢ GIẢNG";
    styleClass = "bg-sky-mist text-ink border border-[var(--border-sky)]";
  } else if (upper === "ADMIN") {
    label = "QUẢN TRỊ";
    styleClass = "bg-navy text-navy-on";
  }

  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-pill px-3 py-0.5 text-xs font-semibold tracking-wide",
        styleClass,
        className
      )}
    >
      {label}
    </span>
  );
};
