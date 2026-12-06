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
import { clsx } from "clsx";

export interface MmCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "standard" | "featured" | "ambient";
  radius?: "card" | "card-lg";
  interactive?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}

const SURFACE_CLASSES = {
  standard: "glass-surface-2",
  featured: "glass-surface-3 border-[#BAE6FD]",
  ambient: "glass-surface-1",
};

const PADDING_CLASSES = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
};

export const MmCard: React.FC<MmCardProps> = ({
  variant = "standard",
  radius = "card",
  interactive = false,
  padding = "lg",
  className,
  children,
  ...rest
}) => {
  return (
    <div
      className={clsx(
        "transition-[transform,border-color,box-shadow] duration-200",
        SURFACE_CLASSES[variant],
        radius === "card-lg" ? "rounded-[24px]" : "rounded-[20px]",
        PADDING_CLASSES[padding],
        interactive &&
          "hover:-translate-y-0.5 hover:border-[#7DD3FC] hover:shadow-[var(--shadow-glass-hover)] cursor-pointer",
        className
      )}
      {...rest}
    >
      {children}
    </div>
  );
};
