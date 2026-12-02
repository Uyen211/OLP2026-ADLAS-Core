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

export type MaterialType = "SLIDE" | "PDF" | "VIDEO" | "DOCUMENT";

export interface SocraticCriterion {
  id: string;
  label: string;
  description: string;
  hint: string;
}

export type SocraticBloomLevel =
  | "REMEMBER"
  | "UNDERSTAND"
  | "APPLY"
  | "ANALYZE"
  | "EVALUATE"
  | "CREATE";

export interface SocraticExerciseInput {
  section_index: number;
  lo_id: string;
  bloom_level: SocraticBloomLevel;
  is_required: boolean;
  question_text: string;
  criteria: SocraticCriterion[];
}

export interface SocraticExercise {
  id: string;
  section_index: number;
  lo_id: string | null;
  bloom_level: SocraticBloomLevel;
  is_required: boolean;
  question_text: string;
  revision: number;
  criteria?: SocraticCriterion[];
  archived_at?: string | null;
  session_id?: string | null;
  submitted?: boolean;
}

export type SocraticConfidence = "GUESSING" | "FAIRLY_CONFIDENT" | "VERY_CONFIDENT";
export type SocraticState = "AWAITING_INITIAL" | "FEEDBACK_PENDING" | "AWAITING_FOLLOW_UP" | "CLOSED";
export type SocraticFeedbackStatus = "pending" | "ready" | "unavailable";

export interface SocraticObservation {
  criterion_id: string;
  status: "demonstrated" | "partial" | "not_demonstrated";
  quote?: string | null;
}

export interface SocraticTurn {
  id: string;
  turn_index: number;
  student_message: string;
  submitted_at: string;
  response_text: string | null;
  responded_at: string | null;
  feedback_status: SocraticFeedbackStatus;
  criterion_observations?: SocraticObservation[] | null;
}

export interface SocraticSession {
  id: string;
  exercise_revision: number | null;
  source_revision: string;
  opening_text: string;
  selected_text: string | null;
  state: SocraticState;
  confidence_level: SocraticConfidence | null;
  turns: SocraticTurn[];
}

export interface SocraticSubmissionPage {
  items: { session_id: string; user_id: string | null; full_name: string | null; turns: SocraticTurn[] }[];
  total_submissions: number;
  active_students: number;
  active_submissions: number;
  next_cursor: string | null;
}

export interface SocraticTurnInput {
  request_id: string;
  turn_index: number;
  message: string;
  exercise_revision: number | null;
  source_revision: string;
}

export type SocraticEvent =
  | { event: "accepted"; data: { turn_id: string; submitted_at: string } }
  | { event: "delta"; data: { text: string } }
  | { event: "done"; data: { feedback_status: SocraticFeedbackStatus; state: SocraticState; can_follow_up: boolean } }
  | { event: "error"; data: { code?: string; message: string } };

export interface LearningMaterial {
  id: string;
  module_id: string;
  lo_id?: string | null;
  lo_code?: string | null;
  title: string;
  material_type: MaterialType;
  file_url?: string | null;
  is_mandatory: boolean;
  est_duration_minutes: number;
  is_published: boolean;
  created_at: string;
}

export interface LearningModule {
  id: string;
  course_id: string;
  title: string;
  order_index: number;
  unlock_at?: string | null;
  prerequisite_module_id?: string | null;
  prerequisite_title?: string | null;
  is_published: boolean;
  is_locked: boolean;
  lock_reason?: string | null;
  created_at: string;
  materials: LearningMaterial[];
}

export interface ModuleCreatePayload {
  title: string;
  order_index?: number;
  unlock_at?: string | null;
  prerequisite_module_id?: string | null;
  is_published?: boolean;
}

export interface ModuleUpdatePayload {
  title?: string;
  order_index?: number;
  unlock_at?: string | null;
  prerequisite_module_id?: string | null;
  is_published?: boolean;
}

export interface MaterialCreatePayload {
  title: string;
  material_type: MaterialType;
  lo_id?: string | null;
  file_url?: string | null;
  is_mandatory?: boolean;
  est_duration_minutes?: number;
  is_published?: boolean;
}

export interface MaterialUpdatePayload {
  title?: string;
  material_type?: MaterialType;
  lo_id?: string | null;
  file_url?: string | null;
  is_mandatory?: boolean;
  est_duration_minutes?: number;
  is_published?: boolean;
}

export interface MaterialUploadResult {
  file_url: string;
  file_name: string;
  size_bytes: number;
  material_type: MaterialType;
}

export interface MaterialCheckpoint {
  id: string;
  material_id: string;
  lo_id?: string | null;
  stop_time_seconds?: number | null;
  section_index?: number | null;
  question_text: string;
  question_type: string;
  options?: Record<string, string> | null;
  correct_option?: string | null;
  expected_concept?: string | null;
  bloom_level?: "REMEMBER" | "UNDERSTAND" | "APPLY" | null;
  source_citation?: string | null;
  is_blocking: boolean;
  time_limit_seconds: number;
  rewind_seconds: number;
  is_passed?: boolean;
  created_at: string;
}

export interface CheckpointCreatePayload {
  question_text: string;
  question_type?: string;
  stop_time_seconds?: number | null;
  section_index?: number | null;
  options: Record<string, string>;
  correct_option: string;
  expected_concept?: string | null;
  is_blocking?: boolean;
  time_limit_seconds?: number;
  rewind_seconds?: number;
  lo_id?: string | null;
  bloom_level?: "REMEMBER" | "UNDERSTAND" | "APPLY";
  source_citation?: string | null;
}

export interface CheckpointUpdatePayload {
  question_text?: string;
  stop_time_seconds?: number | null;
  section_index?: number | null;
  options?: Record<string, string>;
  correct_option?: string;
  expected_concept?: string | null;
  is_blocking?: boolean;
  time_limit_seconds?: number;
  rewind_seconds?: number;
  lo_id?: string | null;
  bloom_level?: "REMEMBER" | "UNDERSTAND" | "APPLY";
  source_citation?: string | null;
}

export interface CheckpointSubmitResult {
  checkpoint_id: string;
  is_correct: boolean;
  is_passed: boolean;
  rewind_seconds: number;
  message: string;
}

export interface MaterialPageItem {
  index: number;
  title: string;
  content_lines: string[];
  image_url?: string | null;
}

export interface MaterialStructuredContent {
  material_id: string;
  content_kind: "PDF_PAGES" | "SLIDE_DECK" | "DOC_SECTIONS" | "UNSUPPORTED";
  total_items: number;
  items: MaterialPageItem[];
}

export interface DocumentSection {
  section_id: number;
  title: string;
  start_page: number;
  end_page: number;
  word_count: number;
  summary: string;
}

export interface MaterialSectionsResponse {
  material_id: string;
  total_pages: number;
  sections: DocumentSection[];
}

export interface GenerateCheckpointSuggestionsRequest {
  section_ids: number[];
  bloom_level: "REMEMBER" | "UNDERSTAND" | "APPLY";
  bloom_distribution?: Record<string, number>;
  num_questions: number;
  lo_id?: string | null;
}

export interface SuggestPageCheckpointRequest {
  bloom_level: "REMEMBER" | "UNDERSTAND" | "APPLY";
  lo_id?: string | null;
}

export interface CheckpointSuggestion {
  temp_id: string;
  question_text: string;
  options: Record<string, string>;
  correct_option: string;
  bloom_level: "REMEMBER" | "UNDERSTAND" | "APPLY";
  lo_id?: string | null;
  citation_page: number;
  citation_paragraph: number;
  citation: string;
  evidence_quote: string;
}
