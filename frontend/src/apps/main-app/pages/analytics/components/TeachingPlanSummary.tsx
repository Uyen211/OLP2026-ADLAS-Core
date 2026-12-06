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

import type { TeachingPlan } from "../../../../../services/heatmapService";
import { QuestionResults } from "./HeatmapConstants";

interface TeachingPlanSummaryProps {
  weeks: number[];
  planWeek: number | undefined;
  weekPlan: TeachingPlan | undefined;
  onChangeWeek: (week: number) => void;
}

export function TeachingPlanSummary({
  weeks,
  planWeek,
  weekPlan,
  onChangeWeek,
}: TeachingPlanSummaryProps) {
  return (
    <section
      id="heatmap-week-plan"
      aria-labelledby="heatmap-plan-heading"
      tabIndex={-1}
      className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="heatmap-plan-heading" className="font-mm-display text-base font-bold text-[#0F2236]">
            Kế hoạch ôn tập &amp; củng cố kiến thức
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Tổng hợp nội dung trọng tâm và câu hỏi sinh viên hay sai nhất trong tuần để giảng lại trên lớp.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          Tuần xem kế hoạch
          <select
            value={planWeek ?? ""}
            onChange={(event) => onChangeWeek(Number(event.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900"
          >
            {weeks.map((week) => (
              <option key={week} value={week}>
                Tuần {week}
              </option>
            ))}
          </select>
        </label>
      </div>
      {weekPlan ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-xl bg-sky-50 px-4 py-3 text-sm text-slate-800">
            <h3 className="font-bold text-[#0F2236]">Việc nên làm trong tuần {weekPlan.week_number}</h3>
            <p className="mt-1 break-words leading-relaxed">{weekPlan.teaching_advice}</p>
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#0F2236]">Câu hỏi sai nhiều nhất trong tuần</h3>
            <QuestionResults questions={weekPlan.top_questions} />
          </div>
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-600">
          Chưa có câu hỏi sai nổi bật trong tuần này với nguồn đang chọn.
        </p>
      )}
    </section>
  );
}
