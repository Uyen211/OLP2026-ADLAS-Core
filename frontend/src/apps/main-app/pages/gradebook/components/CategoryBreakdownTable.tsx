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

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Layers } from "lucide-react";
import type { GradeCategory, GradeCategoryKey, GradeGroup } from "../../../../../types/gradebook";
import { CATEGORY_LABELS } from "../hooks/useGradebook";

const BADGE_COLORS: Record<GradeCategoryKey, string> = {
  attendance: "bg-emerald-50 text-emerald-700 border-emerald-200",
  assignments: "bg-sky-50 text-sky-700 border-sky-200",
  midterm: "bg-violet-50 text-violet-700 border-violet-200",
  final: "bg-amber-50 text-amber-700 border-amber-200",
};

const ITEM_TYPE_LABELS: Record<string, string> = {
  ATTENDANCE: "Chuyên cần",
  ASSIGNMENT: "Bài tập",
  QUIZ: "Kiểm tra",
  MANUAL: "Cột chấm tay",
};

const MODE_LABELS: Record<GradeGroup["distribution_mode"], string> = {
  EQUAL: "Chia đều",
  CUSTOM: "Tùy chỉnh %",
  MULTIPLIER: "Hệ số nhân",
};

interface CategoryBreakdownTableProps {
  orderedCategories: GradeCategory[];
  groups: GradeGroup[];
}

export const CategoryBreakdownTable: React.FC<CategoryBreakdownTableProps> = ({
  orderedCategories,
  groups,
}) => {
  const [expanded, setExpanded] = useState(true);

  if (orderedCategories.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Chi tiết thành phần trong từng nhóm điểm"
      className="rounded-[16px] border border-white/85 bg-white/80 shadow-sm backdrop-blur-md"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50/70 rounded-[16px]"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
          <Layers className="h-4 w-4 text-[#0284C7]" aria-hidden="true" />
          <span>Chi tiết thành phần theo từng nhóm điểm</span>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B]">
          {expanded ? "Thu gọn" : "Mở rộng"}
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {expanded && (
        <div className="grid grid-cols-1 gap-3 border-t border-slate-200/80 p-4 md:grid-cols-2">
          {orderedCategories.map((cat) => {
            const catGroups = groups.filter((g) => g.category_scope === cat.category_key && g.is_active);
            const activeCols = catGroups.flatMap((g) =>
              g.columns.filter((c) => c.is_active).map((c) => ({ col: c, group: g }))
            );

            return (
              <div
                key={cat.category_key}
                className="rounded-[12px] border border-slate-200/90 bg-white/90 p-3.5"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${BADGE_COLORS[cat.category_key]}`}>
                    {CATEGORY_LABELS[cat.category_key]}
                  </span>
                  <span className="text-xs font-bold text-[#0F172A] tabular-nums">
                    Trọng số nhóm: {cat.weight_percent}%
                  </span>
                </div>

                {activeCols.length === 0 ? (
                  <p className="mt-2.5 text-xs text-[#64748B]">
                    Chưa có cột điểm thành phần nào trong nhóm này.
                  </p>
                ) : (
                  <div className="mt-2.5 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                          <th className="pb-1.5 pr-2">Thành phần</th>
                          <th className="pb-1.5 px-2">Loại</th>
                          <th className="pb-1.5 pl-2 text-right">Tỷ trọng</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeCols.map(({ col, group }) => {
                          let weightText = `${(100 / Math.max(1, group.columns.filter((c) => c.is_active).length)).toFixed(1)}%`;
                          if (group.distribution_mode === "CUSTOM" && col.weight_within_group !== null) {
                            weightText = `${col.weight_within_group}%`;
                          } else if (group.distribution_mode === "MULTIPLIER" && col.multiplier !== null) {
                            weightText = `x${col.multiplier}`;
                          }
                          return (
                            <tr key={col.id} className="text-[#0F172A]">
                              <td className="py-1.5 pr-2 font-medium">{col.title}</td>
                              <td className="py-1.5 px-2 text-[#64748B]">
                                {ITEM_TYPE_LABELS[col.item_type] ?? col.item_type}
                              </td>
                              <td className="py-1.5 pl-2 text-right font-mono font-semibold tabular-nums text-[#0284C7]">
                                {weightText}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {catGroups[0] && (
                      <div className="mt-2 flex items-center justify-between text-[11px] text-[#64748B]">
                        <span>Chế độ: {MODE_LABELS[catGroups[0].distribution_mode]}</span>
                        {catGroups[0].distribution_mode === "CUSTOM" && catGroups[0].remaining_percent > 0 && (
                          <span className="font-medium text-amber-700">
                            Còn lại: {catGroups[0].remaining_percent}%
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
