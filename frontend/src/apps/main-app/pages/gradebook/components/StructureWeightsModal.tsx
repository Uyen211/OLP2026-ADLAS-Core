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

import React from "react";
import { CheckCircle2, Save, TriangleAlert } from "lucide-react";
import type { GradeCategory, GradeCategoryKey } from "../../../../../types/gradebook";
import { MmButton } from "../../../components/MmButton";
import { MmModal } from "../../../components/MmModal";
import { CATEGORY_LABELS } from "../hooks/useGradebook";

const SEGMENT_COLORS: Record<GradeCategoryKey, string> = {
  attendance: "bg-emerald-500",
  assignments: "bg-sky-500",
  midterm: "bg-violet-500",
  final: "bg-amber-500",
};

interface StructureWeightsModalProps {
  open: boolean;
  onClose: () => void;
  orderedCategories: GradeCategory[];
  categoryWeights: Record<GradeCategoryKey, string>;
  hurdleMinScore: string;
  onChangeWeight: (key: GradeCategoryKey, value: string) => void;
  onChangeHurdle: (value: string) => void;
  onSave: () => void;
  isLocked: boolean;
  busy: boolean;
}

export const StructureWeightsModal: React.FC<StructureWeightsModalProps> = ({
  open,
  onClose,
  orderedCategories,
  categoryWeights,
  hurdleMinScore,
  onChangeWeight,
  onChangeHurdle,
  onSave,
  isLocked,
  busy,
}) => {
  const total = orderedCategories.reduce(
    (sum, cat) => sum + Number(categoryWeights[cat.category_key] ?? 0),
    0
  );
  const isValid = Math.abs(total - 100) < 0.01;

  return (
    <MmModal
      open={open}
      onClose={onClose}
      title="Cấu hình trọng số & Ngưỡng điểm liệt"
      maxWidthClass="max-w-xl"
      footer={
        <>
          <MmButton type="button" variant="secondary" onClick={onClose} disabled={busy}>
            Đóng
          </MmButton>
          {!isLocked && (
            <MmButton type="button" variant="brand" loading={busy} onClick={onSave}>
              <Save className="h-4 w-4" />
              <span>Lưu cấu hình</span>
            </MmButton>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {orderedCategories.map((cat) => (
            <label
              key={cat.category_key}
              className="rounded-[12px] border border-slate-200 bg-slate-50/70 p-3 text-xs font-semibold text-[#0F172A]"
            >
              <span className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${SEGMENT_COLORS[cat.category_key]}`} />
                {CATEGORY_LABELS[cat.category_key]}
              </span>
              <div className="relative mt-2 flex items-center">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  disabled={isLocked}
                  value={categoryWeights[cat.category_key] ?? "0"}
                  onChange={(e) => onChangeWeight(cat.category_key, e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-slate-300 bg-white pl-3 pr-8 text-right font-mono text-sm tabular-nums focus:border-[#0284C7] focus:outline-none"
                />
                <span className="pointer-events-none absolute right-3 text-xs text-slate-500">%</span>
              </div>
            </label>
          ))}
        </div>

        <label className="block rounded-[12px] border border-rose-200 bg-rose-50/60 p-3 text-xs font-semibold text-[#0F172A]">
          <span>Ngưỡng điểm liệt cuối kỳ (1.0 – 5.0 / thang 10)</span>
          <p className="mt-0.5 font-normal text-[#64748B]">
            Nếu sinh viên có điểm cuối kỳ thấp hơn ngưỡng này, điểm tổng kết tự động xét trượt (F).
          </p>
          <div className="relative mt-2 flex items-center max-w-[180px]">
            <input
              type="number"
              min={1}
              max={5}
              step={0.5}
              disabled={isLocked}
              value={hurdleMinScore}
              onChange={(e) => onChangeHurdle(e.target.value)}
              className="h-10 w-full rounded-[10px] border border-rose-300 bg-white pl-3 pr-10 text-right font-mono text-sm tabular-nums focus:border-rose-500 focus:outline-none"
            />
            <span className="pointer-events-none absolute right-3 text-xs text-slate-500">/10</span>
          </div>
        </label>

        <div className="space-y-2 rounded-[12px] border border-slate-200 bg-white p-3">
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
            {orderedCategories.map((cat) => {
              const pct = Math.max(0, Math.min(100, Number(categoryWeights[cat.category_key] ?? 0)));
              return <div key={cat.category_key} style={{ width: `${pct}%` }} className={SEGMENT_COLORS[cat.category_key]} />;
            })}
          </div>
          <p className={`flex items-center gap-1.5 text-xs font-semibold ${isValid ? "text-emerald-700" : "text-amber-700"}`}>
            {isValid ? <CheckCircle2 className="h-4 w-4" /> : <TriangleAlert className="h-4 w-4" />}
            {isValid ? "Đã đạt 100% hợp lệ" : `Tổng hiện tại: ${total.toFixed(1)}% / 100%`}
          </p>
        </div>
      </div>
    </MmModal>
  );
};
