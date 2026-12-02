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

import type { CellDetail, HeatmapCell } from "../../../../../services/heatmapService";
import { QuestionResults, STATUS_LABEL, STATUS_STYLE } from "./HeatmapConstants";

interface CellDetailDrawerProps {
  focusedCell: HeatmapCell | undefined;
  activeDetail: { cell: HeatmapCell; detail: CellDetail | null } | null;
  selectedCell: CellDetail | null;
  onSelectWeekPlan: (week: number) => void;
}

export function CellDetailDrawer({
  focusedCell,
  activeDetail,
  selectedCell,
  onSelectWeekPlan,
}: CellDetailDrawerProps) {
  return (
    <section
      id="heatmap-cell-detail"
      aria-labelledby="heatmap-cell-heading"
      tabIndex={-1}
      className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white shadow-sm lg:sticky lg:top-[76px] lg:flex lg:max-h-[calc(100dvh-96px)] lg:flex-col"
    >
      <div className="space-y-3 p-4">
        <h2 id="heatmap-cell-heading" className="font-mm-display text-base font-bold text-[#0F2236]">
          Chi tiết ô chẩn đoán
        </h2>
        {focusedCell && (
          <div className={`rounded-xl border px-3 py-2 ${STATUS_STYLE[focusedCell.status]}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <h3 className="text-sm font-bold">
                Tuần {focusedCell.week_number} · {focusedCell.lo_code}
              </h3>
              <strong className="text-xl font-bold tabular-nums">{focusedCell.adjusted_rate}%</strong>
            </div>
            <p className="mt-0.5 text-xs">
              {STATUS_LABEL[focusedCell.status]} · Mẫu {focusedCell.sample_size} · Sĩ số{" "}
              {focusedCell.total_students}
              {focusedCell.is_low_coverage && " · Mẫu nhỏ"}
            </p>
          </div>
        )}
        {!activeDetail ? (
          <p role="status" className="text-sm text-slate-600">
            Đang tải chi tiết…
          </p>
        ) : !selectedCell ? (
          <p role="alert" className="text-sm text-slate-600">
            Không tải được chi tiết ô. Hãy chọn một ô khác.
          </p>
        ) : (
          selectedCell.teaching_advice && (
            <div className="border-l-2 border-sky-600 pl-3 text-sm text-slate-700">
              <h3 className="font-bold text-[#0F2236]">Nên làm gì?</h3>
              <p className="mt-1 break-words leading-relaxed">{selectedCell.teaching_advice}</p>
            </div>
          )
        )}
        {focusedCell && (
          <a
            href="#heatmap-week-plan"
            onClick={() => onSelectWeekPlan(focusedCell.week_number)}
            className="inline-block text-sm font-semibold text-sky-800 underline underline-offset-4"
          >
            Xem kế hoạch tuần này
          </a>
        )}
      </div>
      {selectedCell && (
        <div className="space-y-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-700 lg:min-h-0 lg:overflow-y-auto">
          <p className="break-words">{selectedCell.learning_objective}</p>
          {selectedCell.difficult_concepts.length > 0 && (
            <ul aria-label="Khái niệm cần củng cố" className="list-disc break-words pl-5">
              {selectedCell.difficult_concepts.map((concept) => (
                <li key={concept}>{concept}</li>
              ))}
            </ul>
          )}
          {selectedCell.avg_attempts_to_pass !== null && (
            <p className="text-xs text-slate-600">
              Số lần thử trung bình để vượt điểm dừng: {selectedCell.avg_attempts_to_pass}
            </p>
          )}
          <div>
            <h3 className="text-xs font-bold uppercase text-slate-600">Câu hỏi sai nhiều nhất trong ô</h3>
            {selectedCell.top_misconceptions.length > 0 ? (
              <QuestionResults questions={selectedCell.top_misconceptions} />
            ) : (
              <p className="mt-2 text-xs text-slate-600">Chưa ghi nhận câu hỏi sai nổi bật.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
