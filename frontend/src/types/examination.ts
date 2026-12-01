/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import type { BloomLevel } from "./course";

export type DecimalValue = number | string;

export type QuestionType = "MULTIPLE_CHOICE" | "MULTI_SELECT" | "ESSAY";

export type QuizStatus = "DRAFT" | "PUBLISHED" | "CLOSED";

export type SecurityMode = "CONTROLLED" | "REMOTE_PROCTORED" | "PRACTICE";

export type GradeReleasePolicy = "IMMEDIATE" | "AFTER_CLOSE" | "MANUAL";

export type SubmissionStatus =
  | "IN_PROGRESS"
  | "SUBMITTED"
  | "TIMED_OUT"
  | "AUTO_GRADED"
  | "REGRADE_PENDING"
  | "REGRADE_RESOLVED"
  | "FINALIZED"
  | "FORCE_STOPPED";

export type RegradeStatus = "PENDING" | "APPROVED" | "REJECTED";

// Keep ENTIRE_CLASS readable for legacy regrade records and the existing review flow.
export type RegradeScope = "SINGLE_STUDENT" | "ENTIRE_CLASS";
export type LateEntryPolicy = "SHRINK_TO_CLOSE" | "FULL_DURATION";

export type ExaminationErrorCode =
  | "E-EXAM-03"
  | "E-SEC-01"
  | "E-SEC-02"
  | "E-SEC-03"
  | "E-EXAM-CLOSED"
  | "E-REG-01"
  | "E-13"
  | "E-EXAM-NOT-FOUND"
  | "E-EXAM-FORBIDDEN"
  | "E-EXAM-STATE";

// ------------------------------------------------------------------
// Question Banks
// ------------------------------------------------------------------
export interface QuestionBankCreate {
  category_name: string;
}

export interface QuestionBankResponse {
  id: string;
  course_id: string;
  category_name: string;
  question_count: number;
  created_at: string;
}

// ------------------------------------------------------------------
// Questions
// ------------------------------------------------------------------
export interface QuestionOption {
  id?: string | null;
  key: string;
  text: string;
  is_correct?: boolean;
}

export interface QuestionCreate {
  bank_id: string;
  lo_id?: string | null;
  bloom_level: BloomLevel;
  question_text: string;
  question_type: QuestionType;
  default_points: number;
  options: Array<{
    id?: string | null;
    key: string;
    text: string;
    is_correct: boolean;
  }>;
  explanation?: string | null;
}

export interface QuestionUpdate {
  bank_id?: string;
  lo_id?: string | null;
  bloom_level?: BloomLevel;
  question_text?: string;
  question_type?: QuestionType;
  default_points?: number;
  options?: Array<{
    id?: string | null;
    key: string;
    text: string;
    is_correct: boolean;
  }>;
  explanation?: string | null;
}

export interface QuestionResponse {
  id: string;
  bank_id: string;
  folder_id?: string | null;
  lo_id?: string | null;
  bloom_level: BloomLevel;
  difficulty?: string;
  source_ref?: string | null;
  question_text: string;
  question_type: QuestionType;
  default_points: DecimalValue;
  options: QuestionOption[];
  explanation?: string | null;
  is_active: boolean;
  deleted_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuestionDeleteResponse {
  question_id: string;
  soft_deleted: boolean;
  message: string;
}

// ------------------------------------------------------------------
// Quizzes, Snapshots & Security Room Settings
// ------------------------------------------------------------------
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
  question_count: number;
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

export interface RegradeCreateRequest {
  attempt_question_id: string;
  student_reason: string;
  evidence_url?: string | null;
}

export interface RegradeReviewRequest {
  approved: boolean;
  regrade_scope: "SINGLE_STUDENT";
  new_score?: number | null;
  correct_option_ids?: string[] | null;
  award_full_question_credit: boolean;
  reviewer_feedback: string;
}

export interface RegradeReviewResponse {
  regrade: RegradeSummaryResponse;
  affected_submissions_count: number;
  closed_pending_regrades_count: number;
}

export interface ManualScoreAdjustmentRequest {
  new_score: number;
  reason: string;
  feedback?: string | null;
}

export interface ManualScoreAdjustmentResponse {
  id: string;
  quiz_submission_id: string;
  actor_id: string;
  old_score: number;
  new_score: number;
  reason: string;
  feedback?: string | null;
  created_at: string;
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
export interface QuestionFolderCreate {
  folder_name: string;
  parent_folder_id?: string | null;
}

export interface QuestionFolderResponse {
  id: string;
  course_id: string;
  folder_name: string;
  parent_folder_id?: string | null;
  created_by?: string | null;
  created_at: string;
}

export interface QuestionFolderStatsResponse {
  total_questions: number;
  folders_count: number;
  by_folder: Record<string, number>;
  by_difficulty: Record<string, number>;
}

export interface ExtractedQuestionDraft {
  prompt: string;
  question_type?: "SINGLE_CHOICE" | "MULTI_CHOICE" | "ESSAY" | string;
  options: QuestionOption[];
  correct_key?: string | null;
  correct_keys?: string[];
  sample_answer?: string | null;
  explanation?: string | null;
  difficulty: string;
  bloom_level?: string;
  confidence_score: number;
}

export interface ExtractionPreviewResponse {
  filename: string;
  total_extracted: number;
  extraction_mode?: string;
  questions: ExtractedQuestionDraft[];
}

export interface ExtractionBatchSaveRequest {
  bank_id: string;
  folder_id?: string | null;
  questions: ExtractedQuestionDraft[];
}

export interface DrawRuleItem {
  id?: string;
  folder_id?: string | null;
  bank_id?: string | null;
  difficulty?: string | null;
  count: number;
  points_per_question: number;
}

export interface ViolationRecordRequest {
  violation_type: string;
  client_ts?: string | null;
}

export interface ViolationRecordResponse {
  strike_count: number;
  max_strikes: number;
  is_flagged: boolean;
}

export interface AttemptReviewSummaryResponse {
  id: string;
  quiz_id: string;
  user_id: string;
  student_name?: string | null;
  student_email?: string | null;
  attempt_number: number;
  strike_count: number;
  is_flagged: boolean;
  auto_score?: number | null;
  final_score?: number | null;
  status?: string;
  started_at?: string | null;
  violation_logs?: Array<Record<string, unknown>> | null;
  review_decision?: string | null;
  instructor_note?: string | null;
  submitted_at?: string | null;
  activity_timeline?: AttemptActivityEvent[];
}

export interface AttemptActivityEvent {
  sequence_no: number;
  event_type: "STARTED" | "AUTOSAVED" | "VIOLATION" | "FORCE_STOPPED" | "SUBMITTED";
  actor_id?: string | null;
  occurred_at: string;
  reason?: string | null;
  metadata: Record<string, unknown>;
}

export interface ForceStopAttemptResponse {
  submission_id: string;
  status: "FORCE_STOPPED";
  submitted_at: string;
  auto_score: number;
  final_score: number;
}

export interface FinalizeReviewRequest {
  review_decision: "ACCEPTED" | "INVALIDATED" | string;
  essay_scores?: Record<string, number>;
  instructor_note?: string | null;
}
