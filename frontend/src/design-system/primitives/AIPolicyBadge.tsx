// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";
import { ShieldAlert, ShieldCheck, ShieldOff } from "lucide-react";
import { Badge, type BadgeVariant } from "./Badge";

export type AIPolicyLevel = "GREEN" | "YELLOW" | "RED";

export interface AIPolicyBadgeProps {
  level: AIPolicyLevel | string;
  locale?: "vi" | "en";
  compact?: boolean;
  className?: string;
}

interface PolicyMeta {
  variant: BadgeVariant;
  icon: React.ReactNode;
  vi: { label: string; short: string };
  en: { label: string; short: string };
}

const POLICY_META: Record<AIPolicyLevel, PolicyMeta> = {
  GREEN: {
    variant: "success",
    icon: <ShieldCheck className="w-3.5 h-3.5" />,
    vi: { label: "AI Xanh — Cho phép có trích dẫn", short: "AI Xanh" },
    en: { label: "AI Green — Permitted with attribution", short: "AI Green" },
  },
  YELLOW: {
    variant: "warning",
    icon: <ShieldAlert className="w-3.5 h-3.5" />,
    vi: { label: "AI Vàng — Giới hạn có kiểm soát", short: "AI Vàng" },
    en: { label: "AI Yellow — Controlled assistance", short: "AI Yellow" },
  },
  RED: {
    variant: "danger",
    icon: <ShieldOff className="w-3.5 h-3.5" />,
    vi: { label: "AI Đỏ — Cấm sử dụng AI", short: "AI Đỏ" },
    en: { label: "AI Red — No AI permitted", short: "AI Red" },
  },
};

export const AIPolicyBadge: React.FC<AIPolicyBadgeProps> = ({
  level,
  locale = "vi",
  compact = false,
  className = "",
}) => {
  const raw = String(level || "YELLOW").toUpperCase();
  const normalized: AIPolicyLevel =
    raw === "GREEN" || raw === "RED" ? raw : "YELLOW";
  const meta = POLICY_META[normalized];
  const text = compact ? meta[locale].short : meta[locale].label;

  return (
    <span data-testid={`ai-policy-badge-${normalized.toLowerCase()}`}>
      <Badge variant={meta.variant} icon={meta.icon} className={className}>
        {text}
      </Badge>
    </span>
  );
};
