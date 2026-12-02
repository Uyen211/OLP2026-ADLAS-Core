// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    ADLAS Team (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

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
    default: "bg-white border-[rgba(15,34,54,0.12)]",
    tint: "bg-[#F5FBFD] border-[rgba(127,187,221,0.55)]",
    subtle: "bg-[#EAF6FA] border-[rgba(127,187,221,0.55)]",
    accent: "bg-[#FFFBEB] border-[rgba(245,139,5,0.45)]",
  };

  const paddings: Record<NonNullable<CardProps["padding"]>, string> = {
    none: "",
    sm: "p-4",
    md: "p-5",
    lg: "p-6",
  };

  const interactiveCls = interactive
    ? "transition-[transform,border-color,box-shadow] duration-150 hover:border-[#7FBBDD] hover:shadow-md cursor-pointer"
    : "";

  return (
    <div
      className={`rounded-[14px] border shadow-[0_1px_3px_rgba(15,34,54,0.05)] ${variants[variant]} ${paddings[padding]} ${interactiveCls} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};
