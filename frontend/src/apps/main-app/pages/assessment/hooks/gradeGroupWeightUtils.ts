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

import type { MilestoneCreateRequest } from "../../../../../types/assessment";
import type { GradebookPageData } from "../../../../../types/gradebook";

export type GradedCategory = "ASSIGNMENT" | "MIDTERM" | "FINAL";

export function categoryToScope(category?: string | null): "assignments" | "midterm" | "final" | null {
  const upper = (category || "").toUpperCase();
  if (upper === "PRACTICE" || upper === "") return null;
  if (upper === "MIDTERM") return "midterm";
  if (upper === "FINAL") return "final";
  return "assignments";
}

export function getGroupRemainingInfo(
  gradebookGroups: GradebookPageData["groups"],
  category: string | null | undefined,
  excludeItemIds: Set<string> = new Set()
): { groupName: string; usedByOthers: number; remaining: number } | null {
  const scope = categoryToScope(category);
  if (!scope) return null;
  const group = gradebookGroups.find((g) => g.category_scope === scope && g.is_active);
  if (!group) return null;

  const usedByOthers = (group.columns || [])
    .filter((col) => col.is_active && col.weight_within_group != null && !excludeItemIds.has(String(col.item_id)))
    .reduce((sum, col) => sum + Number(col.weight_within_group || 0), 0);

  const remaining = Math.max(0, Math.round((100 - usedByOthers) * 100) / 100);
  return { groupName: group.group_name, usedByOthers: Math.round(usedByOthers * 100) / 100, remaining };
}

export function validateMilestonesGroupWeights(
  milestones: MilestoneCreateRequest[],
  gradebookGroups: GradebookPageData["groups"],
  editingAssignmentId?: string | null
): string | null {
  const excludeIds = new Set<string>();
  if (editingAssignmentId) excludeIds.add(editingAssignmentId);
  for (const m of milestones) {
    if (m.id) excludeIds.add(m.id);
  }

  const byScope = new Map<string, { label: string; requested: number }>();
  for (const m of milestones) {
    if (m.is_graded === false) continue;
    const w = Number(m.weight_percent) || 0;
    if (w <= 0) continue;
    const cat = m.grade_category || "ASSIGNMENT";
    const scope = categoryToScope(cat);
    if (!scope) continue;
    const cur = byScope.get(scope) || { label: cat, requested: 0 };
    cur.requested += w;
    byScope.set(scope, cur);
  }

  for (const [, entry] of byScope.entries()) {
    const info = getGroupRemainingInfo(gradebookGroups, entry.label, excludeIds);
    const maxAllowed = info ? info.remaining : 100;
    const groupLabel = info ? info.groupName : entry.label;
    if (entry.requested > maxAllowed + 0.001) {
      return `Nhóm "${groupLabel}" chỉ còn trống ${maxAllowed}% nhưng các mốc đang phân bổ ${entry.requested}%. Vui lòng điều chỉnh lại.`;
    }
  }
  return null;
}
