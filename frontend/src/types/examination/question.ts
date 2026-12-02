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
import type { BloomLevel } from "../course";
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
