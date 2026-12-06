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
import { useParams } from "react-router-dom";
import { AlertTriangle, BarChart3, RefreshCw, ShieldAlert } from "lucide-react";
import { FrostedPageHeader } from "../../../../components/layouts";
import { Button, GlassSegmentedTabs, LoadingState } from "../../../../components/ui";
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
        <LoadingState label={hm.error ?? "Đang tải dữ liệu mức độ nắm bài…"} rows={4} />
      </TeacherLayout>
    );
  }

  return (
    <TeacherLayout>
      <div className="space-y-6">
        <FrostedPageHeader
          title="Phân tích mức độ nắm bài & Hỗ trợ sinh viên"
          description="Theo dõi tỷ lệ đạt chuẩn đầu ra theo từng tuần học để phát hiện sớm phần kiến thức sinh viên còn yếu và gửi nhắc nhở hỗ trợ kịp thời."
          badge={
            hm.matrix ? (
              <span className="inline-flex items-center rounded-full border border-[rgba(2,132,199,0.2)] bg-white/80 px-3 py-1 text-xs font-medium text-[#475569]">
                Cập nhật lúc: {new Date(hm.matrix.updated_at).toLocaleString("vi-VN")}
              </span>
            ) : undefined
          }
          actions={
            <Button
              variant="primary"
              onClick={() => void hm.handleRecompute()}
              loading={hm.recomputing || hm.loading}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              {hm.recomputing ? "Đang tính lại…" : "Làm mới phân tích"}
            </Button>
          }
        />

        {hm.matrix && hm.matrix.unmapped_lo_count > 0 && (
          <div className="flex items-center gap-2.5 rounded-[14px] border border-[#FDE68A] bg-[#FFFBEB]/92 px-4 py-3 text-sm text-[#78500F]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#B47B1E]" />
            <span>
              Có <strong>{hm.matrix.unmapped_lo_count}</strong> câu hỏi / điểm dừng chưa gắn chuẩn đầu
              ra nên chưa được đưa vào bản đồ mức độ nắm bài.
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <GlassSegmentedTabs
            activeId={hm.activeTab}
            onChange={hm.setActiveTab}
            ariaLabel="Phân mục Heatmap"
            items={[
              {
                id: "heatmap",
                label: "Bản đồ mức độ nắm bài theo tuần",
                icon: <BarChart3 className="w-4 h-4" />,
              },
              {
                id: "at-risk",
                label: "Cảnh báo Học tập (Riêng tư)",
                badge: hm.atRisk ? hm.atRisk.at_risk_count : undefined,
                icon: <ShieldAlert className="w-4 h-4" />,
              },
            ]}
          />

          {hm.activeTab === "heatmap" && (
            <div className="flex flex-col items-end gap-1">
              <div className="flex flex-wrap gap-1.5">
                {SOURCE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    title={opt.hint}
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
              <p className="text-[11px] text-slate-500">
                {SOURCE_OPTIONS.find((opt) => opt.value === hm.sourceFilter)?.hint}
              </p>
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
