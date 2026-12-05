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

export type CardVariant = "default" | "tint" | "subtle" | "accent" | "glass" | "elevated" | "solid";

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
    default: "glass-surface-2",
    glass: "glass-surface-2",
    elevated: "glass-surface-3",
    solid: "glass-solid-data",
    tint: "bg-white/62 backdrop-blur-xl border-white/85 shadow-[var(--shadow-glass)]",
    subtle: "bg-white/52 backdrop-blur-lg border-white/75",
    accent: "bg-white/74 backdrop-blur-xl border-[rgba(217,169,76,0.38)] shadow-[var(--shadow-glass)]",
  };

  const paddings: Record<NonNullable<CardProps["padding"]>, string> = {
    none: "",
    sm: "p-4",
    md: "p-5",
    lg: "p-6",
  };

  const interactiveCls = interactive
    ? "transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[rgba(2,132,199,0.38)] hover:shadow-[var(--shadow-glass-hover)] cursor-pointer"
    : "";

  return (
    <div
      className={`rounded-[20px] border ${variants[variant]} ${paddings[padding]} ${interactiveCls} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};

export const GlassSurfaceCard = Card;
