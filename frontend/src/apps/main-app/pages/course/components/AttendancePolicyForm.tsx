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

import React, { useEffect, useState } from "react";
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
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSavePolicy({
          count_excused_as_present: countExcused,
          exam_ban_enabled: examBanEnabled,
          absence_threshold_percent: thresholdPct,
        });
      }}
      className="rounded-2xl border border-[#539189]/20 bg-white p-5 shadow-sm space-y-4 text-xs"
    >
      <h3 className="font-bold text-sm text-[#0f2236]">Cấu hình chính sách chuyên cần &amp; cấm thi</h3>
      <label className="flex items-center gap-2 font-medium text-slate-700">
        <input type="checkbox" checked={countExcused} onChange={(e) => setCountExcused(e.target.checked)} />
        <span>Tính buổi vắng có phép (ABSENT_EXCUSED) là có chuyên cần</span>
      </label>
      <label className="flex items-center gap-2 font-medium text-slate-700">
        <input type="checkbox" checked={examBanEnabled} onChange={(e) => setExamBanEnabled(e.target.checked)} />
        <span>Bật quy tắc cảnh báo / cấm thi khi vắng quá ngưỡng</span>
      </label>
      <div>
        <label className="block font-semibold text-slate-600 mb-1">Ngưỡng vắng tối đa (%)</label>
        <input
          type="number"
          min={5}
          max={100}
          value={thresholdPct}
          onChange={(e) => setThresholdPct(Number(e.target.value))}
          className="w-32 rounded-xl border border-slate-300 p-2"
        />
      </div>
      <button
        type="submit"
        disabled={savingPolicy}
        className="px-4 py-2 rounded-xl font-bold bg-[#0f2236] text-white hover:bg-slate-800"
      >
        {savingPolicy ? "Đang lưu..." : "Lưu chính sách"}
      </button>
    </form>
  );
};
