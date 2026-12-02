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

import React, { useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";

export type PaneCollapseState = "none" | "left" | "right";

export interface SplitPaneWorkspaceProps {
  leftPane: React.ReactNode;
  rightPane: React.ReactNode;
  leftTitle?: string;
  rightTitle?: string;
  leftActions?: React.ReactNode;
  rightActions?: React.ReactNode;
  defaultCollapse?: PaneCollapseState;
  className?: string;
}

export const SplitPaneWorkspace: React.FC<SplitPaneWorkspaceProps> = ({
  leftPane,
  rightPane,
  leftTitle,
  rightTitle,
  leftActions,
  rightActions,
  defaultCollapse = "none",
  className = "",
}) => {
  const [collapsed, setCollapsed] = useState<PaneCollapseState>(defaultCollapse);

  const toggleLeft = () => {
    setCollapsed((prev) => (prev === "left" ? "none" : "left"));
  };

  const toggleRight = () => {
    setCollapsed((prev) => (prev === "right" ? "none" : "right"));
  };

  const resetPanes = () => {
    setCollapsed("none");
  };

  return (
    <div className={`w-full flex flex-col gap-4 ${className}`}>
      {/* Floating restore bar if any pane is collapsed */}
      {collapsed !== "none" && (
        <div className="flex items-center justify-between px-4 py-2 bg-[#f5fbfd] border border-[rgba(127,187,221,0.55)] rounded-lg text-xs font-medium text-[#0f2236]">
          <span>
            {collapsed === "left"
              ? "Cột bên trái đang được thu gọn."
              : "Cột bên phải đang được thu gọn."}
          </span>
          <button
            type="button"
            onClick={resetPanes}
            className="inline-flex items-center gap-1 text-[#f58b05] hover:text-[#d97706] font-semibold underline underline-offset-2 outline-none"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            Khôi phục bố cục 2 cột
          </button>
        </div>
      )}

      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Pane */}
        {collapsed !== "left" && (
          <div
            className={`flex flex-col gap-3 transition-all duration-150 ${
              collapsed === "right" ? "lg:col-span-12" : "lg:col-span-6 xl:col-span-7"
            }`}
          >
            <div className="flex items-center justify-between px-1">
              {leftTitle ? (
                <h2 className="text-sm font-bold text-[#4a5f75] uppercase tracking-wider">
                  {leftTitle}
                </h2>
              ) : (
                <div />
              )}
              <div className="flex items-center gap-2">
                {leftActions}
                <button
                  type="button"
                  onClick={toggleLeft}
                  title="Thu gọn cột trái"
                  aria-label="Thu gọn cột trái"
                  className="hidden lg:inline-flex p-1 rounded hover:bg-[#eaf6fa] text-[#4a5f75] transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="w-full">{leftPane}</div>
          </div>
        )}

        {/* Right Pane */}
        {collapsed !== "right" && (
          <div
            className={`flex flex-col gap-3 transition-all duration-150 ${
              collapsed === "left" ? "lg:col-span-12" : "lg:col-span-6 xl:col-span-5"
            }`}
          >
            <div className="flex items-center justify-between px-1">
              {rightTitle ? (
                <h2 className="text-sm font-bold text-[#4a5f75] uppercase tracking-wider">
                  {rightTitle}
                </h2>
              ) : (
                <div />
              )}
              <div className="flex items-center gap-2">
                {rightActions}
                <button
                  type="button"
                  onClick={toggleRight}
                  title="Thu gọn cột phải"
                  aria-label="Thu gọn cột phải"
                  className="hidden lg:inline-flex p-1 rounded hover:bg-[#eaf6fa] text-[#4a5f75] transition-colors"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="w-full">{rightPane}</div>
          </div>
        )}
      </div>
    </div>
  );
};
