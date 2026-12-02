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

/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track */
/* SPDX-License-Identifier: MIT */
import type { RegradeSummaryResponse } from "./attempt";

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
