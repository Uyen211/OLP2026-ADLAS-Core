// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";

export type CardVariant = "default" | "tint" | "subtle" | "accent";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  interactive?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}

export const Card: React.FC<CardProps> = ({
  variant = "default",
  interactive = false,
  padding = "md",
  className = "",
  children,
  ...rest
}) => {
  const variants: Record<CardVariant, string> = {
    default: "bg-[var(--color-paper-white)] border-[var(--color-border)]",
    tint: "bg-[var(--color-paper)] border-[var(--color-border)]",
    subtle: "bg-[var(--color-warm-sand)] border-[var(--color-border)]",
    accent: "bg-[var(--color-soft-lavender)] border-[var(--color-ai-border)]",
  };

  const paddings: Record<NonNullable<CardProps["padding"]>, string> = {
    none: "",
    sm: "p-4",
    md: "p-5",
    lg: "p-6",
  };

  const interactiveCls = interactive
    ? "transition-colors duration-[var(--duration-hover)] hover:border-[var(--color-border-control)] cursor-pointer"
    : "";

  return (
    <div
      className={`rounded-[var(--radius-md)] border ${variants[variant]} ${paddings[padding]} ${interactiveCls} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};
