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

import type { MasteryLevelCode, MasteryLevelItem } from "../../../../../types/assessment";

export const MASTERY_META: Array<{
  level: MasteryLevelCode;
  label: string;
  ratio: number;
  headerClass: string;
  placeholder: string;
}> = [
  {
    level: "EXCELLENT",
    label: "Xuất sắc",
    ratio: 1,
    headerClass: "bg-mm-success-bg/70 text-mm-success border-mm-success/20",
    placeholder: "Mô tả biểu hiện hoàn hảo, vượt chuẩn mong đợi...",
  },
  {
    level: "GOOD",
    label: "Khá / Giỏi",
    ratio: 0.8,
    headerClass: "bg-mm-blue-light/30 text-mm-blue-deep border-mm-blue-hover/20",
    placeholder: "Mô tả biểu hiện tốt, còn thiếu sót nhỏ không đáng kể...",
  },
  {
    level: "PROFICIENT",
    label: "Đạt chuẩn cơ bản",
    ratio: 0.6,
    headerClass: "bg-mm-warning-bg/70 text-mm-warning border-mm-warning/20",
    placeholder: "Mô tả mức đáp ứng yêu cầu tối thiểu của chuẩn đầu ra...",
  },
  {
    level: "INSUFFICIENT",
    label: "Chưa đạt",
    ratio: 0,
    headerClass: "bg-mm-danger-bg/70 text-mm-danger border-mm-danger/20",
    placeholder: "Mô tả trường hợp thiếu nội dung cốt lõi hoặc sai bản chất...",
  },
];

export const EBAF_COMPETENCY_OPTIONS: Array<{ code: string; label: string }> = [
  { code: "C1", label: "C1 — Kiến thức nền tảng" },
  { code: "C2", label: "C2 — Phân tích & Thiết kế" },
  { code: "C3", label: "C3 — Kỹ năng thực hành & Triển khai" },
  { code: "C4", label: "C4 — Kiểm thử & Đảm bảo chất lượng" },
  { code: "C5", label: "C5 — Tư duy phản biện & Tự chủ" },
  { code: "C6", label: "C6 — Giao tiếp & Hợp tác nhóm" },
  { code: "C7", label: "C7 — Liêm chính học thuật & Đạo đức nghề nghiệp" },
];

export interface EditableCriterion {
  _key: string;
  title: string;
  description: string;
  lo_id: string;
  competency_code: string;
  max_points: number;
  rating_levels: MasteryLevelItem[];
}

export function roundTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

function buildDefaultLevels(maxPoints: number): MasteryLevelItem[] {
  const safeMax = Math.max(0, roundTenth(maxPoints));
  return MASTERY_META.map((meta) => ({
    level: meta.level,
    label: meta.label,
    description: "",
    points: roundTenth(safeMax * meta.ratio),
  }));
}

export function normalizeLevels(
  rawLevels: MasteryLevelItem[] | undefined,
  maxPoints: number
): MasteryLevelItem[] {
  const byCode = new Map<MasteryLevelCode, MasteryLevelItem>();
  for (const item of rawLevels ?? []) {
    byCode.set(item.level, item);
  }
  return MASTERY_META.map((meta) => {
    const existing = byCode.get(meta.level);
    return {
      level: meta.level,
      label: existing?.label || meta.label,
      description: existing?.description ?? "",
      points:
        existing !== undefined
          ? roundTenth(Number(existing.points) || 0)
          : roundTenth(maxPoints * meta.ratio),
    };
  });
}

export function createEmptyCriterion(index: number, suggestedPoints: number): EditableCriterion {
  const pts = suggestedPoints > 0 ? roundTenth(suggestedPoints) : 2.5;
  return {
    _key: `criterion-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    title: "",
    description: "",
    lo_id: "",
    competency_code: "",
    max_points: pts,
    rating_levels: buildDefaultLevels(pts),
  };
}
