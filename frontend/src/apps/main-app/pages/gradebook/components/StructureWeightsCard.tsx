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
import type { GradeCategory, GradeCategoryKey, GradebookPageData } from "../../../../../types/gradebook";
import { MmButton } from "../../../components/MmButton";
import { MmCard } from "../../../components/MmCard";
import { CATEGORY_LABELS } from "../hooks/useGradebook";

interface StructureWeightsCardProps {
  data: GradebookPageData | null;
  orderedCategories: GradeCategory[];
  categoryWeights: Record<GradeCategoryKey, string>;
  onChangeWeight: (key: GradeCategoryKey, value: string) => void;
  onSaveWeights: () => void;
  isLocked: boolean;
  busy: boolean;
}

export const StructureWeightsCard: React.FC<StructureWeightsCardProps> = ({
  data,
  orderedCategories,
  categoryWeights,
  onChangeWeight,
  onSaveWeights,
  isLocked,
  busy,
}) => {
  const totalAllocatedWeight = orderedCategories.reduce(
    (sum, category) => sum + Number(categoryWeights[category.category_key] ?? 0),
    0
  );

  return (
    <MmCard padding="md" className="!rounded-xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-mm-display text-lg font-semibold text-[#0F2236]">
            Cấu hình trọng số 4 nhóm điểm
          </h2>
          <p className="mt-1 text-sm text-[#4A5F75]">
            Tổng trọng số của 4 nhóm điểm (Chuyên cần, Bài tập, Giữa kỳ, Cuối kỳ) phải bằng 100%.
          </p>
        </div>
        {!isLocked && (
          <MmButton variant="brand" size="sm" onClick={onSaveWeights} disabled={busy || !data}>
            Lưu trọng số
          </MmButton>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {orderedCategories.map((category) => (
          <label
            key={category.category_key}
            className="rounded-xl border border-[rgba(15,34,54,0.12)] bg-[#F5FBFD] p-4 text-sm font-semibold text-[#0F2236]"
          >
            {CATEGORY_LABELS[category.category_key]}
            <span className="mt-2 flex items-center gap-2">
              <input
                aria-label={`Trọng số ${CATEGORY_LABELS[category.category_key]}`}
                type="number"
                min="0"
                max="100"
                step="0.1"
                disabled={isLocked}
                value={categoryWeights[category.category_key] ?? "0"}
                onChange={(event) => onChangeWeight(category.category_key, event.target.value)}
                className="min-h-11 w-full rounded-[10px] border border-[rgba(15,34,54,0.2)] bg-white px-3 text-base font-mono tabular-nums disabled:bg-slate-100"
              />
              <span>%</span>
            </span>
          </label>
        ))}
      </div>

      <p className="text-xs font-medium text-[#4A5F75]">
        Tổng trọng số đã phân bổ:{" "}
        <strong className={`font-mono ${Math.abs(totalAllocatedWeight - 100) < 0.01 ? "text-emerald-700" : "text-amber-700"}`}>
          {totalAllocatedWeight.toFixed(2)}%
        </strong>{" "}
        / 100%
      </p>

      <div className="border-t border-[rgba(15,34,54,0.08)] pt-4">
        <h3 className="mb-3 text-sm font-bold text-[#0F2236]">Thống kê các đầu điểm đang tính cho từng nhóm</h3>
        <div className="overflow-x-auto rounded-xl border border-[rgba(15,34,54,0.12)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[rgba(15,34,54,0.12)] bg-[#F8FAFC] font-semibold text-[#0F2236]">
                <th className="w-[18%] px-4 py-3">Nhóm điểm</th>
                <th className="w-[12%] px-4 py-3">Trọng số tổng</th>
                <th className="w-[48%] px-4 py-3">Các đầu điểm thành phần &amp; Tỷ lệ trong nhóm</th>
                <th className="w-[22%] px-4 py-3">Trạng thái đủ 100% nhóm</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(15,34,54,0.08)]">
              {orderedCategories.map((cat) => {
                const catGroups = (data?.groups ?? []).filter((g) => g.category_scope === cat.category_key && g.is_active);
                const catCols = catGroups.flatMap((g) => g.columns ?? []);
                const hasCustom = catGroups.some((g) => g.distribution_mode === "CUSTOM");
                const customSum = catCols.reduce((acc, col) => acc + Number(col.weight_within_group ?? 0), 0);
                const isGroupComplete = catCols.length === 0 ? false : hasCustom ? Math.abs(customSum - 100) < 0.01 : true;

                return (
                  <tr key={cat.category_key} className="hover:bg-[#F5FBFD]">
                    <td className="px-4 py-3 font-semibold text-[#0F2236]">{CATEGORY_LABELS[cat.category_key]}</td>
                    <td className="px-4 py-3 font-mono font-bold text-[#0F2236]">
                      {categoryWeights[cat.category_key] ?? cat.weight_percent}%
                    </td>
                    <td className="px-4 py-3">
                      {catCols.length === 0 ? (
                        <span className="italic text-[#4A5F75]">
                          {cat.category_key === "attendance"
                            ? "Tính tự động từ dữ liệu Điểm danh QR/PIN"
                            : "Chưa có đầu điểm nào được gán vào nhóm này"}
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {catGroups.flatMap((grp) => {
                            const activeCols = (grp.columns ?? []).filter((c) => c.weight_within_group != null || grp.distribution_mode !== "CUSTOM");
                            const equalPct = activeCols.length > 0 ? Math.round((100 / activeCols.length) * 10) / 10 : 0;
                            return (grp.columns ?? []).map((col) => (
                              <span
                                key={col.id}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#7FBBDD] bg-[#EAF6FA] px-3 py-1 text-xs font-medium text-[#0F2236]"
                              >
                                <span>{col.title}</span>
                                <strong className="font-mono text-[#0284C7]">
                                  {col.weight_within_group != null
                                    ? `${col.weight_within_group}%`
                                    : grp.distribution_mode === "MULTIPLIER"
                                      ? `${col.multiplier ?? 1}x`
                                      : `${equalPct}%`}
                                </strong>
                              </span>
                            ));
                          })}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {catCols.length === 0 ? (
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">
                          Chưa có đầu điểm
                        </span>
                      ) : isGroupComplete ? (
                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                          Đã đủ 100%
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                          Chưa đủ ({customSum.toFixed(1)}% / 100%)
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </MmCard>
  );
};
