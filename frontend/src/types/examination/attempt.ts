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

import type { DecimalValue, GradeReleasePolicy, QuestionType, RegradeScope, RegradeStatus, SecurityMode, SubmissionStatus } from "./question";
import type { QuestionOption } from "./question";

export type StudentAnswerValue = string | string[];
export type StudentAnswersMap = Record<string, StudentAnswerValue>;

export interface AttemptStartRequest {
  passcode?: string | null;
}

export interface AttemptQuestionResponse {
  id: string;
  question_order: number;
  question_type: QuestionType;
  question_text: string;
  options_snapshot: QuestionOption[];
  default_points: DecimalValue;
}

export interface AttemptStartResponse {
  submission_id: string;
  quiz_id: string;
  attempt_number: number;
  resumed: boolean;
  status: SubmissionStatus;
  started_at: string;
  expires_at: string;
  remaining_seconds: number;
  seq_num: number;
  student_answers: StudentAnswersMap;
  flagged_questions: string[];
  security_mode: SecurityMode;
  strict_mode_enabled: boolean;
  questions: AttemptQuestionResponse[];
}

export interface ViolationEventPayload {
  type: "TAB_BLUR" | "FULLSCREEN_EXIT" | "COPY_PASTE_ATTEMPT" | "CONTEXT_MENU";
  timestamp: string;
  detail?: string;
}

export interface AutosaveRequest {
  seq_num: number;
  answers: StudentAnswersMap;
  flagged_questions?: string[] | null;
  tab_blur_delta?: number;
  fullscreen_exit_delta?: number;
  violation_event?: ViolationEventPayload | null;
}

export interface AutosaveResponse {
  submission_id: string;
  accepted: boolean;
  seq_num: number;
  remaining_seconds: number;
  tab_blur_count: number;
  fullscreen_exit_count: number;
}

export interface SubmitAttemptRequest {
  answers?: StudentAnswersMap | null;
  flagged_questions?: string[] | null;
}

export interface SubmitAttemptResponse {
  submission_id: string;
  quiz_id: string;
  status: SubmissionStatus;
  submitted_at: string;
  grades_visible: boolean;
  auto_score?: DecimalValue | null;
  final_score?: DecimalValue | null;
}

export interface ActiveSessionResponse {
  has_active_session: boolean;
  quiz_id: string;
  submission_id?: string | null;
  expires_at?: string | null;
}

// ------------------------------------------------------------------
// Results & 48-Hour Regrade Workflow (T2-P-M4-04)
// ------------------------------------------------------------------
export interface ResultQuestionAnalysis {
  attempt_question_id: string;
  question_order: number;
  question_type: QuestionType;
  question_text: string;
  default_points: DecimalValue;
  earned_points: DecimalValue;
  is_correct: boolean;
  selected_keys: string[];
  correct_keys: string[];
  essay_answer?: string | null;
  options_snapshot: QuestionOption[];
  explanation_snapshot?: string | null;
  ai_essay_proposal?: {
    suggested_score: number | null;
    strengths: string;
    gaps: string;
    rationale: string;
  } | null;
  instructor_feedback?: string | null;
}

export interface RegradeSummaryResponse {
  id: string;
  submission_id: string;
  attempt_question_id?: string | null;
  student_reason: string;
  evidence_url?: string | null;
  regrade_scope: RegradeScope;
  status: RegradeStatus;
  old_score: DecimalValue;
  new_score?: DecimalValue | null;
  reviewer_feedback?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

export interface AttemptResultResponse {
  submission_id: string;
  quiz_id: string;
  quiz_title: string;
  status: SubmissionStatus;
  submitted_at?: string | null;
  grade_release_policy: GradeReleasePolicy;
  grades_visible: boolean;
  release_timestamp?: string | null;
  regrade_deadline?: string | null;
  can_request_regrade: boolean;
  auto_score?: DecimalValue | null;
  final_score?: DecimalValue | null;
  questions: ResultQuestionAnalysis[];
  regrades: RegradeSummaryResponse[];
}

export interface LocalExamDraft {
  submission_id: string;
  quiz_id: string;
  seq_num: number;
  answers: StudentAnswersMap;
  flagged_questions: string[];
  updated_at: string;
}

// ------------------------------------------------------------------
// Folders & 1-Click Extraction (TV3 Feature)
// ------------------------------------------------------------------
