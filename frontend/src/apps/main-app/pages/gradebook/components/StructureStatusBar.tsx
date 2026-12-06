// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core
//
// SPDX-License-Identifier: MIT
// @version   1.0.1
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/TLU_TNU
// This software is open-source under the MIT License for unrestricted educational reuse.

import React from "react";
import { CheckCircle2, Settings2, TriangleAlert } from "lucide-react";
import type { GradeCategory, GradeCategoryKey } from "../../../../../types/gradebook";
import { CATEGORY_LABELS } from "../hooks/useGradebook";

const SEGMENT_COLORS: Record<GradeCategoryKey, string> = {
  attendance: "bg-emerald-500",
  assignments: "bg-sky-500",
  midterm: "bg-violet-500",
  final: "bg-amber-500",
};

interface StructureStatusBarProps {
  orderedCategories: GradeCategory[];
  categoryWeights: Record<GradeCategoryKey, string>;
  hurdleMinScore: number;
  isLocked: boolean;
  onOpenConfig: () => void;
}

export const StructureStatusBar: React.FC<StructureStatusBarProps> = ({
  orderedCategories,
  categoryWeights,
  hurdleMinScore,
  isLocked,
  onOpenConfig,
}) => {
  const total = orderedCategories.reduce(
    (sum, cat) => sum + Number(categoryWeights[cat.category_key] ?? 0),
    0
  );
  const isValid = Math.abs(total - 100) < 0.01;

  return (
    <div data-tour="gradebook-weights" className="rounded-[16px] border border-white/85 bg-white/80 px-4 py-2.5 shadow-sm backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-semibold text-[#475569]">Cơ cấu:</span>
          {orderedCategories.map((cat) => (
            <span key={cat.category_key} className="inline-flex items-center gap-1.5 font-medium text-[#0F172A] tabular-nums">
              <span className={`h-2.5 w-2.5 rounded-full ${SEGMENT_COLORS[cat.category_key]}`} />
              {CATEGORY_LABELS[cat.category_key]}: <strong>{Number(categoryWeights[cat.category_key] ?? 0)}%</strong>
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span
            className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
              isValid ? "text-emerald-700" : "text-amber-700"
            }`}
          >
            {isValid ? <CheckCircle2 className="h-3.5 w-3.5" /> : <TriangleAlert className="h-3.5 w-3.5" />}
            {isValid ? "Cơ cấu hợp lệ (100%)" : `Tổng: ${total.toFixed(1)}% / 100% — Cần đủ 100%`}
          </span>

          <span className="h-3.5 w-px bg-slate-300" aria-hidden="true" />

          <span className="font-medium text-[#0F172A] tabular-nums">
            Điểm liệt cuối kỳ: <strong className="text-rose-700">{hurdleMinScore.toFixed(1)}/10</strong>
          </span>

          {!isLocked && (
            <button
              type="button"
              onClick={onOpenConfig}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 font-semibold text-[#0284C7] hover:bg-sky-100"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>Chỉnh cơ cấu</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-color allocation bar */}
      <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        {orderedCategories.map((cat) => {
          const pct = Math.max(0, Math.min(100, Number(categoryWeights[cat.category_key] ?? 0)));
          return (
            <div
              key={cat.category_key}
              style={{ width: `${pct}%` }}
              className={`${SEGMENT_COLORS[cat.category_key]} transition-all duration-300`}
              title={`${CATEGORY_LABELS[cat.category_key]}: ${pct}%`}
            />
          );
        })}
      </div>
    </div>
  );
};
