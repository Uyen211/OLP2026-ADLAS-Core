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

import type { BloomLevel } from "../course";
import type { DecimalValue, GradeReleasePolicy, LateEntryPolicy, QuestionOption, QuestionType, QuizStatus, SecurityMode } from "./question";

export interface QuizMatrixRule {
  bank_id: string;
  bloom_level?: BloomLevel | null;
  lo_id?: string | null;
  count: number;
}

export interface QuizCreate {
  title: string;
  time_limit_mins: number;
  available_from: string;
  available_until: string;
  late_entry_minutes: number;
  late_entry_policy: LateEntryPolicy;
  passcode?: string | null;
  grade_release_policy: GradeReleasePolicy;
  security_mode: SecurityMode;
  strict_mode_enabled: boolean;
  max_attempts: number;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  snapshot_mode: boolean;
  grade_group_id?: string | null;
  grade_category?: string;
  weight_percent?: number;
  is_graded?: boolean;
  matrix_config: QuizMatrixRule[];
  question_ids: string[];
}

export interface QuizSettingsUpdate {
  title?: string | null;
  time_limit_mins: number;
  available_from: string;
  available_until: string;
  late_entry_minutes: number;
  late_entry_policy: LateEntryPolicy;
  passcode?: string | null;
  remove_passcode?: boolean;
  security_mode: SecurityMode;
  strict_mode_enabled: boolean;
  max_attempts: number;
  grade_release_policy: GradeReleasePolicy;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  grade_group_id?: string | null;
  grade_category?: string | null;
  weight_percent?: number | null;
  is_graded?: boolean | null;
}

export interface QuizQuestionSnapshotResponse {
  id: string;
  question_id?: string | null;
  lo_id?: string | null;
  question_order: number;
  question_type: QuestionType;
  question_text_snapshot: string;
  options_snapshot: QuestionOption[];
  explanation_snapshot?: string | null;
  default_points: DecimalValue;
}

export interface QuizSummaryResponse {
  id: string;
  course_id: string;
  title: string;
  status: QuizStatus;
  time_limit_mins: number;
  available_from: string;
  available_until: string;
  late_entry_minutes: number;
  late_entry_policy: LateEntryPolicy;
  security_mode: SecurityMode;
  strict_mode_enabled: boolean;
  max_attempts: number;
  grade_release_policy: GradeReleasePolicy;
  grades_published_at?: string | null;
  has_passcode: boolean;
  passcode?: string | null;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  snapshot_mode: boolean;
  has_essay?: boolean;
  grade_group_id?: string | null;
  grade_category?: string | null;
  weight_percent?: number | null;
  grade_multiplier?: number | null;
  question_count: number;
  used_attempts?: number;
  latest_submission_id?: string | null;
  latest_score?: number | null;
  regrade_status?: string | null;
  attempted_students?: number;
  total_students?: number;
  flagged_count?: number;
  pending_essay_count?: number;
  created_at: string;
  updated_at: string;
}

export interface QuizDetailResponse extends QuizSummaryResponse {
  matrix_config: QuizMatrixRule[];
  questions: QuizQuestionSnapshotResponse[];
}

export interface PasscodeRegenerateResponse {
  quiz_id: string;
  passcode: string;
}

export interface PublishGradesResponse {
  quiz_id: string;
  grades_published_at: string;
}

// ------------------------------------------------------------------
// Exam Attempts, Resume Exam & 2-Tier Autosave (T2-P-M4-03)
// ------------------------------------------------------------------


export interface QuizScoreBucket {
  label: string;
  count: number;
}

export interface QuizQuestionStatItem {
  question_text: string;
  question_type: string;
  total_attempts: number;
  wrong_count: number;
  wrong_rate_percent: number;
}

export interface QuizAnalyticsResponse {
  quiz_id: string;
  quiz_title: string;
  total_students: number;
  attempted_students: number;
  not_attempted_students: number;
  total_submissions: number;
  average_score?: number | null;
  highest_score?: number | null;
  lowest_score?: number | null;
  score_distribution: QuizScoreBucket[];
  top_missed_questions: QuizQuestionStatItem[];
  flagged_count?: number;
  not_attempted_list?: Array<{ user_id: string; full_name: string; email: string; user_code: string }>;
  lo_breakdown?: Array<{ lo_code: string; bloom_level: string; total: number; correct: number; accuracy_percent: number }>;
}
