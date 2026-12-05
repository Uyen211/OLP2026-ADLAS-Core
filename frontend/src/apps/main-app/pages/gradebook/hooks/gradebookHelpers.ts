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

import { formatFixedScore } from "../../../../../core/utils/numberFormat";
import { createSwrCache } from "../../../../../core/utils/swrCache";
import type { gradebookService } from "../../../../../services/gradebookService";
import type {
  GradeCategoryKey,
  GradebookPageData,
  StudentGrade,
} from "../../../../../types/gradebook";

export const CATEGORY_LABELS: Record<GradeCategoryKey, string> = {
  attendance: "Chuyên cần",
  assignments: "Bài tập",
  midterm: "Giữa kỳ",
  final: "Cuối kỳ",
};

export const CATEGORY_ORDER: GradeCategoryKey[] = ["attendance", "assignments", "midterm", "final"];

export const CATEGORY_ORDER_INDEX: Record<GradeCategoryKey, number> = {
  attendance: 0,
  assignments: 1,
  midterm: 2,
  final: 3,
};

export type PublicationStatus = Awaited<ReturnType<typeof gradebookService.getPublicationStatus>>;
export type UpdateScoreResult = Awaited<ReturnType<typeof gradebookService.updateScore>>;

export const gradebookCache = createSwrCache<GradebookPageData>();
export const publicationCache = createSwrCache<PublicationStatus>();

export const scoreText = (value: number | string | null | undefined) => formatFixedScore(value, 1);

export function applyScoreUpdateToStudent(
  row: StudentGrade,
  columnId: string,
  value: number | null,
  saved: UpdateScoreResult
): StudentGrade {
  const prevCell = row.cells[columnId];
  return {
    ...row,
    cells: {
      ...row.cells,
      [columnId]: {
        grade_id: saved.grade_id,
        official_score: value,
        proposed_ai_score: prevCell?.proposed_ai_score ?? null,
        is_overridden: true,
        version: saved.version,
      },
    },
    category_scores: saved.category_scores ?? row.category_scores,
    total_score_10: saved.total_score_10 ?? row.total_score_10,
    letter_grade: saved.letter_grade !== undefined ? saved.letter_grade : row.letter_grade,
    gpa_4: saved.gpa_4 !== undefined ? saved.gpa_4 : row.gpa_4,
  };
}
