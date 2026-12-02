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

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import type { HeatmapCell, HeatmapMatrixResponse } from "../../../../../services/heatmapService";
import { cellKey } from "../hooks/useClassHeatmap";
import { STATUS_LABEL, STATUS_STYLE } from "./HeatmapConstants";

interface HeatmapMatrixGridProps {
  matrix: HeatmapMatrixResponse;
  cellLookup: Map<string, HeatmapCell>;
  focusedCell: HeatmapCell | undefined;
  onSelectCell: (key: string) => void;
}

export function HeatmapMatrixGrid({
  matrix,
  cellLookup,
  focusedCell,
  onSelectCell,
}: HeatmapMatrixGridProps) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
              <th className="p-2">Tuần</th>
              {matrix.los.map((lo) => (
                <th key={lo.id} className="p-2 text-center" title={lo.description}>
                  {lo.code}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.weeks.map((week) => (
              <tr key={week} className="border-b border-slate-100">
                <td className="p-2 font-semibold text-slate-700">Tuần {week}</td>
                {matrix.los.map((lo) => {
                  const cell = cellLookup.get(`${week}:${lo.id}`);
                  if (!cell) {
                    return (
                      <td key={lo.id} className="p-1.5 text-center text-xs text-slate-400">
                        -
                      </td>
                    );
                  }
                  const style = STATUS_STYLE[cell.status];
                  const borderStyle = cell.is_low_coverage ? "border-dashed opacity-80" : "";
                  const isSelected = cell === focusedCell;
                  return (
                    <td key={lo.id} className="p-1.5">
                      <button
                        type="button"
                        disabled={cell.status === "NO_DATA"}
                        aria-pressed={isSelected}
                        aria-label={`Tuần ${week}, ${lo.code}, ${STATUS_LABEL[cell.status]}${
                          cell.adjusted_rate === null ? "" : `, ${cell.adjusted_rate}%`
                        }`}
                        onClick={() => onSelectCell(cellKey(cell))}
                        className={`min-w-[4rem] w-full rounded-xl border-2 px-2 py-2 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:cursor-default ${style} ${borderStyle} ${
                          isSelected ? "ring-2 ring-inset ring-sky-700 opacity-100" : "enabled:hover:border-sky-600"
                        }`}
                      >
                        <div className="font-bold">
                          {cell.adjusted_rate !== null ? `${cell.adjusted_rate}%` : "N/A"}
                        </div>
                        <div className="mt-0.5 text-[10px]">Mẫu {cell.sample_size}</div>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-emerald-200 border border-emerald-400" />
          Nắm vững (&lt; 20%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-amber-200 border border-amber-400" />
          Cần lưu ý (20% – 40%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-rose-200 border border-rose-400" />
          Điểm mù (&gt; 40%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border-2 border-dashed border-slate-400" />
          Mẫu nhỏ (&lt; 20% sĩ số)
        </span>
      </div>
      {focusedCell && (
        <a
          href="#heatmap-cell-detail"
          className="mt-4 inline-block text-sm font-semibold text-sky-800 underline underline-offset-4 lg:hidden"
        >
          Xem chi tiết ô đã chọn
        </a>
      )}
    </div>
  );
}
