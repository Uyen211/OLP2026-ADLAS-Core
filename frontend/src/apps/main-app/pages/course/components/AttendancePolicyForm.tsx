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

import React, { useEffect, useState } from "react";
import { Save, ShieldCheck } from "lucide-react";
import { Button, GlassSurfaceCard } from "../../../../../components/ui";
import type { AttendancePolicy } from "../../../../../services/attendanceService";

interface AttendancePolicyFormProps {
  policy: AttendancePolicy | null;
  savingPolicy: boolean;
  onSavePolicy: (next: Omit<AttendancePolicy, "version">) => void;
}

export const AttendancePolicyForm: React.FC<AttendancePolicyFormProps> = ({
  policy,
  savingPolicy,
  onSavePolicy,
}) => {
  const [countExcused, setCountExcused] = useState(policy?.count_excused_as_present ?? true);
  const [examBanEnabled, setExamBanEnabled] = useState(policy?.exam_ban_enabled ?? true);
  const [thresholdPct, setThresholdPct] = useState(policy?.absence_threshold_percent ?? 20);

  useEffect(() => {
    if (policy) {
      setCountExcused(policy.count_excused_as_present);
      setExamBanEnabled(policy.exam_ban_enabled);
      setThresholdPct(policy.absence_threshold_percent);
    }
  }, [policy]);

  return (
    <GlassSurfaceCard variant="glass" padding="lg">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSavePolicy({
            count_excused_as_present: countExcused,
            exam_ban_enabled: examBanEnabled,
            absence_threshold_percent: thresholdPct,
          });
        }}
        className="space-y-5 text-sm"
      >
        <div className="flex items-center gap-2.5 border-b border-[rgba(15,23,42,0.08)] pb-3">
          <ShieldCheck className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
          <h3 className="font-display font-bold text-base text-[#0F172A]">
            Cấu hình chính sách chuyên cần &amp; cấm thi
          </h3>
        </div>

        <div className="space-y-3">
          <label className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={countExcused}
              onChange={(e) => setCountExcused(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
            />
            <span>Tính buổi vắng có phép (ABSENT_EXCUSED) là đạt chuyên cần</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={examBanEnabled}
              onChange={(e) => setExamBanEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
            />
            <span>Bật quy tắc cảnh báo / cấm thi khi sinh viên vắng vượt ngưỡng</span>
          </label>
        </div>

        <div className="max-w-xs">
          <label htmlFor="absence-threshold-input" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
            Ngưỡng vắng tối đa (%)
          </label>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setThresholdPct((v) => Math.max(5, v - 5))}
              className="w-9 h-9 rounded-[10px] border border-[rgba(15,23,42,0.14)] bg-white text-sm font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
              aria-label="Giảm ngưỡng 5%"
            >
              −
            </button>
            <input
              id="absence-threshold-input"
              type="number"
              min={5}
              max={100}
              value={thresholdPct}
              onChange={(e) => setThresholdPct(Number(e.target.value))}
              className="w-20 h-9 text-center rounded-[10px] border border-[rgba(15,23,42,0.14)] bg-white font-numeric font-bold text-sm text-[#0F172A] tabular-nums"
            />
            <button
              type="button"
              onClick={() => setThresholdPct((v) => Math.min(100, v + 5))}
              className="w-9 h-9 rounded-[10px] border border-[rgba(15,23,42,0.14)] bg-white text-sm font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
              aria-label="Tăng ngưỡng 5%"
            >
              +
            </button>
          </div>
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            variant="primary"
            loading={savingPolicy}
            leftIcon={<Save className="w-4 h-4" />}
          >
            Lưu chính sách
          </Button>
        </div>
      </form>
    </GlassSurfaceCard>
  );
};
