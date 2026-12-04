// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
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
import { Award } from "lucide-react";
import type { MilestoneResponse, Submission } from "../../../../../types/assessment";

interface Props {
  milestones: MilestoneResponse[];
  submissions: Submission[];
  maxPoints?: number;
}

export const StudentMilestoneGradeSummary: React.FC<Props> = ({
  milestones,
  submissions,
  maxPoints = 10,
}) => {
  if (!milestones.length) return null;

  let weightedSum = 0;
  let gradedWeight = 0;

  const rows = milestones.map((m) => {
    const mSubs = submissions.filter((s) => s.milestone_id === m.id);
    const latest = mSubs[0];
    const graded = mSubs.find((s) => s.teacher_score != null) ?? latest;
    const score = graded?.teacher_score ?? null;
    const w = Number(m.weight_percent ?? 0);
    if (m.is_graded !== false && score != null && w > 0) {
      weightedSum += score * (w / 100);
      gradedWeight += w;
    }
    return { milestone: m, latest, score, feedback: graded?.teacher_feedback ?? null };
  });

  const projectedScore = gradedWeight > 0 ? Math.round(weightedSum * 100) / 100 : null;

  return (
    <section className="rounded-2xl border border-[#cfe4ee] bg-white p-5 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-[#0284C7]" />
          <h3 className="font-mm-display text-sm font-bold text-[#0F2236]">
            Tổng hợp điểm cá nhân theo từng giai đoạn
          </h3>
        </div>
        <span className="rounded-full bg-[#EAF6FA] px-3 py-1 font-mm-mono text-xs font-bold text-[#0F2236] border border-[#7FBBDD]">
          {projectedScore != null
            ? `Tạm tính: ${projectedScore} / ${maxPoints} (${gradedWeight}% trọng số đã chấm)`
            : "Chưa có điểm mốc nào"}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[#4A5F75]">
            <tr>
              <th className="px-3 py-2 font-semibold">Giai đoạn</th>
              <th className="px-3 py-2 font-semibold">Trọng số</th>
              <th className="px-3 py-2 font-semibold">Nộp bài</th>
              <th className="px-3 py-2 font-semibold">Viva</th>
              <th className="px-3 py-2 text-right font-semibold">Điểm cá nhân</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(({ milestone, latest, score, feedback }) => (
              <tr key={milestone.id}>
                <td className="px-3 py-2.5">
                  <div className="font-semibold text-[#0F2236]">{milestone.title}</div>
                  {feedback && <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">Nhận xét: {feedback}</p>}
                </td>
                <td className="px-3 py-2.5 font-mm-mono text-slate-600">
                  {milestone.is_graded === false ? "Không tính" : `${milestone.weight_percent}%`}
                </td>
                <td className="px-3 py-2.5">
                  {latest ? (
                    <span className={latest.is_late ? "font-medium text-amber-700" : "font-medium text-emerald-700"}>
                      v{latest.version}{latest.is_late ? ` · Trễ${latest.late_duration_text ? ` (${latest.late_duration_text})` : ""}` : " · Đúng hạn"}
                    </span>
                  ) : (
                    <span className="text-slate-400">Chưa nộp</span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-slate-600">
                  {latest?.my_viva_status || (milestone.is_viva_required ? "Chưa làm" : "Không yêu cầu")}
                </td>
                <td className="px-3 py-2.5 text-right font-mm-mono font-bold text-[#0F2236]">
                  {score != null ? `${score} / ${maxPoints}` : "Chưa chấm"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
