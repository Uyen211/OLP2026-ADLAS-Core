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

import type { MilestoneResponse, SubmissionReviewSummaryItem } from "../../../../../types/assessment";

export function computeWeightedMilestoneScore(
  items: SubmissionReviewSummaryItem[],
  milestones: MilestoneResponse[],
): number | null {
  if (!milestones.length) return null;
  let sum = 0;
  let count = 0;
  for (const ms of milestones) {
    if (ms.is_graded === false) continue;
    const msSub = items.find((s) => s.milestone_id === ms.id && s.teacher_score != null);
    if (msSub && msSub.teacher_score != null) {
      sum += msSub.teacher_score;
      count += 1;
    }
  }
  return count > 0 ? Math.round((sum / count) * 100) / 100 : null;
}

export function computeAverageScore(items: SubmissionReviewSummaryItem[]): number | null {
  const scores = items.map((s) => s.teacher_score).filter((v): v is number => v != null);
  if (!scores.length) return null;
  return Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100;
}

export function matchesGroupMember(
  subs: SubmissionReviewSummaryItem[],
  queryLower: string,
): boolean {
  if (!queryLower) return true;
  return subs.some((s) =>
    (s.group_beneficiary_snapshot || []).some((m) =>
      String(m.student_name || "").toLocaleLowerCase().includes(queryLower),
    ),
  );
}
