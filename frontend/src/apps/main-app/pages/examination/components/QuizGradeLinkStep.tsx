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
import { FormField, mmInputClass } from "../../../components/FormField";

export interface QuizGradeLinkStepProps {
  gradeCategory: "assignments" | "midterm" | "final" | "NONE";
  setGradeCategory: (v: "assignments" | "midterm" | "final" | "NONE") => void;
  weightPercent: number;
  setWeightPercent: (v: number) => void;
  remainingPercent?: number | null;
  usedPercent?: number | null;
}

export const QuizGradeLinkStep: React.FC<QuizGradeLinkStepProps> = ({
  gradeCategory,
  setGradeCategory,
  weightPercent,
  setWeightPercent,
  remainingPercent = null,
  usedPercent = null,
}) => {
  const categoryLabels: Record<string, string> = {
    assignments: "Điểm bài tập",
    midterm: "Điểm giữa kỳ",
    final: "Điểm cuối kỳ",
  };
  const helperText =
    gradeCategory !== "NONE" && remainingPercent !== null
      ? `Nhóm ${categoryLabels[gradeCategory] ?? gradeCategory} đã dùng ${usedPercent ?? 0}% · Còn trống ${remainingPercent}% (tổng 100%).`
      : undefined;

  return (
    <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#7FBBDD]/60 bg-[#F5FBFD] p-3.5 sm:grid-cols-2">
      <FormField label="Tính vào loại điểm" htmlFor="quiz-grade-category">
        <select
          id="quiz-grade-category"
          value={gradeCategory}
          onChange={(e) =>
            setGradeCategory(
              e.target.value as "assignments" | "midterm" | "final" | "NONE"
            )
          }
          className={mmInputClass(false)}
        >
          <option value="assignments">Điểm bài tập</option>
          <option value="midterm">Điểm giữa kỳ</option>
          <option value="final">Điểm cuối kỳ</option>
          <option value="NONE">Không tính điểm (Luyện tập)</option>
        </select>
      </FormField>

      <FormField
        label="Trọng số (%) trong nhóm điểm"
        htmlFor="quiz-weight-percent"
        helper={helperText}
      >
        <input
          id="quiz-weight-percent"
          type="number"
          min={0}
          max={100}
          step={1}
          disabled={gradeCategory === "NONE"}
          value={gradeCategory === "NONE" ? 0 : weightPercent}
          onChange={(e) => setWeightPercent(Number(e.target.value))}
          className={mmInputClass(false)}
        />
      </FormField>
    </div>
  );
};
