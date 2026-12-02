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

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import { httpRequest } from "./httpClient";

export type SourceFilter = "ALL" | "ASSESSMENT" | "LEARNING" | "SOCRATIC";
export type CellStatus = "NO_DATA" | "MASTERED" | "CAUTION" | "BLIND_SPOT";

export interface HeatmapLO {
  id: string;
  code: string;
  description: string;
  bloom_level: string;
}

export interface HeatmapCell {
  week_number: number;
  lo_id: string;
  lo_code: string;
  status: CellStatus;
  adjusted_rate: number | null;
  raw_rate: number | null;
  sample_size: number;
  total_students: number;
  coverage_rate: number;
  is_low_coverage: boolean;
  avg_attempts_to_pass: number | null;
}

export interface MissedQuestion {
  question_text: string;
  source: string;
  wrong_rate: number;
  distractor_rates: Record<string, number>;
}

export interface CellDetail extends HeatmapCell {
  learning_objective: string;
  difficult_concepts: string[];
  top_misconceptions: MissedQuestion[];
  teaching_advice: string | null;
  source_breakdown: Record<string, unknown>;
}

export interface HeatmapMatrixResponse {
  course_id: string;
  source_filter: SourceFilter;
  weeks: number[];
  los: HeatmapLO[];
  cells: HeatmapCell[];
  teaching_plans: { week_number: number; top_questions: MissedQuestion[]; teaching_advice: string }[];
  unmapped_lo_count: number;
  updated_at: string;
  unavailable_sources: string[];
}

export type TeachingPlan = HeatmapMatrixResponse["teaching_plans"][number];

export interface AtRiskStudent {
  student_id: string;
  student_code: string | null;
  full_name: string;
  progress_percent: number | null;
  current_average_score: number | null;
  attendance_score: number | null;
  latest_assignment_score: number | null;
  weak_lo_codes: string[];
  risk_reasons: string[];
}

export interface AtRiskListResponse {
  course_id: string;
  total_students: number;
  at_risk_count: number;
  students: AtRiskStudent[];
  updated_at: string;
}

export const heatmapService = {
  getHeatmap(courseId: string, source: SourceFilter = "ALL"): Promise<HeatmapMatrixResponse> {
    return httpRequest<HeatmapMatrixResponse>(
      `/analytics/instructor/courses/${courseId}/heatmap?source=${source}`
    );
  },

  recomputeHeatmap(courseId: string): Promise<HeatmapMatrixResponse> {
    return httpRequest<HeatmapMatrixResponse>(
      `/analytics/instructor/courses/${courseId}/heatmap/recompute`,
      { method: "POST" }
    );
  },

  getCellDetail(
    courseId: string,
    weekNumber: number,
    loId: string,
    source: SourceFilter = "ALL"
  ): Promise<CellDetail> {
    return httpRequest<CellDetail>(
      `/analytics/instructor/courses/${courseId}/heatmap/cells/${weekNumber}/${loId}?source=${source}`
    );
  },

  sendReminder(courseId: string, studentId: string, message: string): Promise<void> {
    return httpRequest<void>(
      `/analytics/instructor/courses/${courseId}/at-risk/${studentId}/reminders`,
      { method: "POST", body: JSON.stringify({ message }) }
    );
  },

  getAtRiskStudents(courseId: string): Promise<AtRiskListResponse> {
    return httpRequest<AtRiskListResponse>(
      `/analytics/instructor/courses/${courseId}/at-risk`
    );
  },
};
