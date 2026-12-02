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

import type { AIPolicyLevel, SubmissionType } from "./submission";

export interface AssignmentCreateRequest {
  title: string;
  instructions: string;
  attachment_url?: string | null;
  submission_type?: SubmissionType;
  allowed_extensions?: string;
  max_file_size_mb?: number;
  is_group_assignment?: boolean;
  is_transfer_task?: boolean;
  group_formation_mode?: string;
  group_min_size?: number;
  group_max_size?: number;
  group_formation_deadline?: string | null;
  topic_management_mode?: string;
  is_peer_review_required?: boolean;
  submission_schedule_mode?: string;
  grade_group_id?: string | null;
  grade_category?: "ASSIGNMENT" | "PRACTICE" | "HOMEWORK" | "MIDTERM" | "FINAL" | null;
  weight_percent?: number | null;
  is_graded?: boolean;
  max_points?: number;
  available_from?: string | null;
  due_date: string;
  until_date?: string | null;
  late_penalty_percent?: number;
  is_viva_required?: boolean;
  viva_question_count?: number;
  viva_difficulty?: "EASY" | "MEDIUM" | "HARD";
  ai_policy_level?: AIPolicyLevel;
  max_attempts?: number | null;
  publish?: boolean;
}

export interface AssignmentUpdateRequest {
  title?: string;
  instructions?: string;
  attachment_url?: string | null;
  submission_type?: SubmissionType;
  allowed_extensions?: string;
  max_file_size_mb?: number;
  is_group_assignment?: boolean;
  is_transfer_task?: boolean;
  group_formation_mode?: string;
  group_min_size?: number;
  group_max_size?: number;
  group_formation_deadline?: string | null;
  topic_management_mode?: string;
  is_peer_review_required?: boolean;
  submission_schedule_mode?: string;
  grade_group_id?: string | null;
  grade_category?: "ASSIGNMENT" | "PRACTICE" | "HOMEWORK" | "MIDTERM" | "FINAL" | null;
  weight_percent?: number | null;
  is_graded?: boolean;
  max_points?: number;
  available_from?: string | null;
  due_date?: string;
  until_date?: string | null;
  late_penalty_percent?: number;
  is_viva_required?: boolean;
  viva_question_count?: number;
  viva_difficulty?: "EASY" | "MEDIUM" | "HARD";
  ai_policy_level?: AIPolicyLevel;
  max_attempts?: number | null;
}

export interface AssignmentAuthoringResponse {
  id: string;
  course_id: string;
  title: string;
  instructions: string;
  attachment_url?: string | null;
  submission_type: SubmissionType | string;
  allowed_extensions: string;
  max_file_size_mb: number;
  is_group_assignment: boolean;
  is_transfer_task: boolean;
  group_formation_mode?: string;
  group_min_size?: number;
  group_max_size?: number;
  group_formation_deadline?: string | null;
  topic_management_mode?: string;
  is_peer_review_required?: boolean;
  submission_schedule_mode?: string;
  grade_group_id?: string | null;
  grade_category?: "ASSIGNMENT" | "PRACTICE" | "HOMEWORK" | "MIDTERM" | "FINAL" | null;
  weight_percent?: number | null;
  is_graded?: boolean;
  available_from?: string | null;
  due_date: string;
  until_date?: string | null;
  late_penalty_percent: number;
  is_viva_required: boolean;
  viva_question_count: number;
  viva_difficulty?: "EASY" | "MEDIUM" | "HARD";
  ai_policy_level: AIPolicyLevel | string;
  is_published: boolean;
  max_points: number;
  max_attempts?: number | null;
}

export interface AssignmentDeleteResponse {
  id: string;
  deleted: boolean;
}

// ----------------------------------------------------------------------
// Rubric 4 Mastery Levels (T2-P-M3-02)
// ----------------------------------------------------------------------

export interface MilestoneCreateRequest {
  id?: string;
  title: string;
  note?: string | null;
  guide_artifact_key?: string | null;
  due_date: string;
  until_date?: string | null;
  weight_percent: number;
  is_graded?: boolean;
  grade_category?: "ASSIGNMENT" | "MIDTERM" | "FINAL" | null;
  sort_order?: number;
  is_viva_required?: boolean;
  viva_difficulty?: "EASY" | "MEDIUM" | "HARD";
  viva_question_count?: number;
}

export interface MilestoneResponse {
  id: string;
  assignment_id: string;
  title: string;
  note?: string | null;
  guide_artifact_key?: string | null;
  due_date: string;
  until_date?: string | null;
  weight_percent: number;
  is_graded?: boolean;
  grade_category?: string | null;
  sort_order: number;
  is_viva_required?: boolean;
  viva_difficulty?: "EASY" | "MEDIUM" | "HARD";
  viva_question_count?: number;
  created_at: string;
}
