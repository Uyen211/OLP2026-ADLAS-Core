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

export interface GradeColumn {
  id: string; group_id: string; item_type: string; item_id: string | null; title: string;
  max_points: number; weight_within_group: number | null; multiplier: number | null;
  is_muted: boolean; is_active: boolean; version: number;
}
export interface GradeGroup {
  id: string; group_name: string; category_scope: GradeCategoryKey; weight_percent: number;
  distribution_mode: "EQUAL" | "CUSTOM" | "MULTIPLIER"; drop_lowest_count: number;
  is_hurdle: boolean; hurdle_min_score: number | null; is_active: boolean; version: number;
  columns: GradeColumn[]; allocated_percent: number; remaining_percent: number;
}
export type GradeCategoryKey = "assignments" | "attendance" | "final" | "midterm";
export interface GradeCategory {
  category_key: GradeCategoryKey; display_order: number; weight_percent: number; is_active: boolean; version: number;
}
export interface GradeCell { grade_id: string | null; official_score: number | null; proposed_ai_score: number | null; is_overridden: boolean; version: number; }
export interface StudentGrade {
  user_id: string; user_code: string | null; full_name: string; email: string;
  cells: Record<string, GradeCell>; process_score_10: number | null; final_score_10: number | null;
  category_scores: Record<GradeCategoryKey, number | null>;
  total_score_10: number | null; gpa_4: number | null; letter_grade: string | null;
  hurdle_status: string; is_provisional: boolean; missing_columns_count: number;
}
export interface GradebookPageData {
  course_id: string; course_name: string; structure_version: number; total_weight: number;
  is_ready: boolean; categories: GradeCategory[]; groups: GradeGroup[]; students: StudentGrade[]; calculated_at: string | null;
}
export interface CalculationBreakdown {
  total_score_10: number | null; process_score_10: number | null; final_score_10: number | null;
  categories: Array<{category_key:GradeCategoryKey;display_order:number;weight_percent:number;score_10:number|null;contribution_to_total:number}>;
  letter_grade: string | null; gpa_4: number | null; is_provisional: boolean;
  missing_columns_count: number; groups: Array<{
    group_id: string; group_name: string; category_scope:GradeCategoryKey; score_10: number | null;
    weight_percent: number; category_weight_percent:number;
    missing_count: number; hurdle_failed: boolean; contribution_to_total: number;
    dropped_column_ids: string[]; columns: Array<{
      column_id: string; title: string; item_type: string; item_id: string | null;
      grade_id: string | null; grade_version: number; source_type: string; source_ref: string | null; submission_id: string | null;
      graded_by: string | null; graded_at: string | null; instructor_feedback: string | null; override_reason: string | null;
      late_penalty_applied: number;
      raw_score: number | null; max_points: number; normalized_score_10: number;
      peer_factor: number; effective_weight_percent: number; contribution_to_group: number;
      contribution_to_total: number;
      is_missing: boolean; is_dropped: boolean;
    }>;
  }>;
  calculation_is_current: boolean;
  calculation_run_id: string | null;
  input_digest_sha256: string | null;
  current_input_digest_sha256: string | null;
}
