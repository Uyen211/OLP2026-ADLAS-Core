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

import React from "react";
import { useParams } from "react-router-dom";
import { AlertTriangle, BarChart3, RefreshCw, ShieldAlert } from "lucide-react";
import { TeacherLayout } from "../../layouts/TeacherLayout";
import { AtRiskStudentsPanel } from "./components/AtRiskStudentsPanel";
import { CellDetailDrawer } from "./components/CellDetailDrawer";
import { SOURCE_OPTIONS } from "./components/HeatmapConstants";
import { HeatmapMatrixGrid } from "./components/HeatmapMatrixGrid";
import { TeachingPlanSummary } from "./components/TeachingPlanSummary";
import { useClassHeatmap } from "./hooks/useClassHeatmap";

export const ClassHeatmapPage: React.FC = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const hm = useClassHeatmap(courseId);

  if (hm.matrix?.course_id !== courseId) {
    return (
      <TeacherLayout>
        <p role={hm.error ? "alert" : "status"} className="p-6 text-sm text-slate-700">
          {hm.error ?? "Đang tải dữ liệu môn học…"}
        </p>
      </TeacherLayout>
    );
  }

  return (
    <TeacherLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 font-mm-display text-2xl font-bold text-[#0F2236]">
              <BarChart3 className="h-6 w-6 text-[#0284C7]" />
              Chẩn Đoán Sư Phạm & Điểm Mù Lớp Học
            </h1>
            {hm.matrix && (
              <p className="mt-1 text-xs text-slate-500">
                Cập nhật lúc: {new Date(hm.matrix.updated_at).toLocaleString("vi-VN")}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => void hm.handleRecompute()}
            disabled={hm.recomputing || hm.loading}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#0369A1] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${hm.recomputing ? "animate-spin" : ""}`} />
            {hm.recomputing ? "Đang tính lại..." : "Làm mới chẩn đoán"}
          </button>
        </div>

        {hm.matrix && hm.matrix.unmapped_lo_count > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Có <strong>{hm.matrix.unmapped_lo_count}</strong> câu hỏi / điểm dừng chưa gắn Chuẩn đầu
              ra (LO) nên chưa được đưa vào ma trận Heatmap.
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => hm.setActiveTab("heatmap")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                hm.activeTab === "heatmap"
                  ? "bg-[#0F2236] text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              Ma trận Điểm mù (Heatmap)
            </button>
            <button
              type="button"
              onClick={() => hm.setActiveTab("at-risk")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold ${
                hm.activeTab === "at-risk"
                  ? "bg-[#0F2236] text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <ShieldAlert className="h-4 w-4" />
              Cảnh báo Học tập (Riêng tư)
              {hm.atRisk ? ` (${hm.atRisk.at_risk_count})` : ""}
            </button>
          </div>

          {hm.activeTab === "heatmap" && (
            <div className="flex gap-1.5">
              {SOURCE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={hm.sourceFilter === opt.value}
                  disabled={hm.recomputing}
                  onClick={() => {
                    hm.setSourceFilter(opt.value);
                    hm.setPreferredWeek(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                    hm.sourceFilter === opt.value
                      ? "border-[#0284C7] bg-[#E0F2FE] text-[#0369A1]"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {hm.error && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800">
            {hm.error}
          </div>
        )}

        {hm.loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Đang tổng hợp dữ liệu chẩn đoán...
          </div>
        ) : hm.activeTab === "heatmap" ? (
          !hm.focusedCell ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
              Dữ liệu học tập đang được thu thập. Bản đồ nhiệt chẩn đoán sẽ tự động hiển thị sau khi
              sinh viên hoàn thành các bài học và bài kiểm tra đầu tiên.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.57fr)]">
                <HeatmapMatrixGrid
                  matrix={hm.matrix}
                  cellLookup={hm.cellLookup}
                  focusedCell={hm.focusedCell}
                  onSelectCell={(key) => {
                    hm.setPreferredCellKey(key);
                    hm.setPreferredWeek(null);
                  }}
                />
                <CellDetailDrawer
                  focusedCell={hm.focusedCell}
                  activeDetail={hm.activeDetail}
                  selectedCell={hm.selectedCell}
                  onSelectWeekPlan={hm.setPreferredWeek}
                />
              </div>

              <TeachingPlanSummary
                weeks={hm.matrix.weeks}
                planWeek={hm.planWeek}
                weekPlan={hm.weekPlan}
                onChangeWeek={hm.setPreferredWeek}
              />
            </div>
          )
        ) : (
          <AtRiskStudentsPanel
            atRisk={hm.atRisk}
            recipient={hm.recipient}
            message={hm.message}
            sending={hm.sending}
            notice={hm.notice}
            onSelectRecipient={hm.setRecipient}
            onMessageChange={hm.setMessage}
            onClearNotice={() => hm.setNotice("")}
            onSendReminder={hm.sendReminder}
          />
        )}
      </div>
    </TeacherLayout>
  );
};
