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

export interface AIDisclosure {
  self_contribution_pct: number;
  tools_used: string[];
  usage_description: string;
}

export interface SubmissionCreateRequest {
  project_title?: string;
  file_url?: string;
  file_name?: string;
  git_repo_url?: string;
  comments?: string;
  artifacts?: Array<{ artifact_type: "FILE" | "LINK"; url: string; file_name?: string }>;
  milestone_id?: string | null;
  idempotency_key?: string;
  ai_disclosure: AIDisclosure;
  is_pledge_signed: boolean;
}

export interface Submission {
  id: string;
  assignment_id: string;
  milestone_id?: string | null;
  user_id: string;
  group_id?: string | null;
  group_name?: string | null;
  group_beneficiary_snapshot?: Array<{ student_id: string; student_name: string; role?: string }>;
  my_viva_status?: string | null;
  version: number;
  project_title?: string | null;
  file_url?: string | null;
  git_repo_url?: string | null;
  repo_audit_data?: {
    repo_url?: string | null;
    repo_name_check?: { enabled: boolean; passed: boolean; repo_name: string; pattern?: string | null };
    required_structure?: { present: string[]; missing: string[] };
    file_naming?: { convention: string; checked_count: number; violations: string[] };
    junk_found?: string[];
    commit_stats?: {
      total_commits: number;
      authors: Array<{
        author: string;
        commit_count: number;
        samples: Array<{ sha: string; date: string; message: string }>;
      }>;
    };
  } | null;
  comments?: string | null;
  ai_disclosure_data: {
    self_contribution_pct: number;
    tools_used: string[];
    usage_description: string;
    [key: string]: unknown;
  };
  self_contribution_pct: number;
  is_pledge_signed: boolean;
  submitted_at: string;
  is_late: boolean;
  late_penalty_applied: number;
  late_seconds?: number;
  late_duration_text?: string | null;
  status: "PENDING_VIVA" | "IN_VIVA" | "VIVA_COMPLETED" | "SUBMITTED" | "GRADED" | string;
  teacher_score?: number | null;
  teacher_feedback?: string | null;
  ai_proposed_score?: number | null;
  ai_feedback?: string | null;
  artifacts?: SubmissionArtifact[];
  history_evidence?: {
    summary_text?: string | null;
    summary_status?: string | null;
    viva_status?: string | null;
    questions: Array<{ id?: string; question_index?: number; question_text?: string; category?: string }>;
    answers: Record<string, { answer_text?: string; time_spent_seconds?: number | null; submitted_at?: string | null }>;
  } | null;
}

export interface SubmissionArtifact {
  id: string;
  artifact_type: "FILE" | "LINK" | "GIT_SNAPSHOT" | string;
  storage_key?: string | null;
  original_name?: string | null;
  source_url?: string | null;
  media_type?: string | null;
  byte_size?: number | null;
  sha256_checksum?: string | null;
  github_commit_sha?: string | null;
  scan_status: string;
}

export type AIPolicyLevel = "GREEN" | "YELLOW" | "RED";
export type SubmissionType = "FILE_UPLOAD" | "GIT_REPOSITORY" | "HYBRID";
export type MasteryLevelCode = "EXCELLENT" | "GOOD" | "PROFICIENT" | "INSUFFICIENT";

export interface AssignmentSummaryItem {
  id: string;
  course_id: string;
  title: string;
  assignment_type?: "INDIVIDUAL" | "GROUP" | string;
  is_group_assignment?: boolean;
  submission_schedule_mode?: "SINGLE" | "MILESTONES" | string;
  due_date: string;
  until_date?: string | null;
  late_penalty_percent: number;
  is_viva_required: boolean;
  viva_question_count: number;
  viva_difficulty?: "EASY" | "MEDIUM" | "HARD";
  ai_policy_level: AIPolicyLevel | string;
  is_published?: boolean;
  available_from?: string | null;
  max_points?: number;
  max_attempts?: number | null;
  has_rubric?: boolean;
  rubric_is_frozen?: boolean;
  submission_count: number;
  latest_status?: string | null;
}

export interface AssignmentDetail {
  id: string;
  course_id: string;
  title: string;
  instructions: string;
  attachment_url?: string | null;
  submission_type: SubmissionType | string;
  allowed_extensions: string;
  max_file_size_mb: number;
  due_date: string;
  until_date?: string | null;
  late_penalty_percent: number;
  is_viva_required: boolean;
  viva_question_count: number;
  viva_difficulty?: "EASY" | "MEDIUM" | "HARD";
  ai_policy_level: AIPolicyLevel | string;
  my_role?: "INSTRUCTOR" | "STUDENT" | string | null;
  is_published?: boolean;
  available_from?: string | null;
  max_points?: number;
  assignment_type?: "INDIVIDUAL" | "GROUP" | string;
  is_group_assignment?: boolean;
  submission_schedule_mode?: "SINGLE" | "MILESTONES" | string;
  is_transfer_task?: boolean;
  group_formation_mode?: string | null;
  group_min_size?: number | null;
  group_max_size?: number | null;
  group_formation_deadline?: string | null;
  topic_management_mode?: string | null;
  is_peer_review_required?: boolean;
  grade_category?: string | null;
  grade_group_id?: string | null;
  weight_percent?: number | null;
  max_attempts?: number | null;
  has_rubric?: boolean;
  rubric_is_frozen?: boolean;
  submissions: Submission[];
}

// ----------------------------------------------------------------------
// Assignment Authoring (T2-P-M3-01)
// ----------------------------------------------------------------------

export interface VivaQuestion {
  id: string;
  question_index: number;
  total_questions: number;
  question_text: string;
  category: string;
}

export interface VivaViolationLog {
  type: string;
  timestamp: string;
  details?: Record<string, unknown>;
}

export interface VivaStartResponse {
  session_id: string;
  submission_id: string;
  total_questions: number;
  total_duration_seconds: number;
  remaining_seconds: number;
  current_question_index: number;
  question?: VivaQuestion | null;
  status: string;
  violation_logs?: VivaViolationLog[];
}

export interface VivaTimeoutRequest {
  question_id?: string;
  answer_text?: string;
  time_spent_seconds?: number;
}

export interface VivaAnswerSubmitRequest {
  question_id: string;
  answer_text: string;
  time_spent_seconds?: number;
}

export interface VivaAnswerSubmitResponse {
  session_id: string;
  is_completed: boolean;
  next_question?: VivaQuestion | null;
  status: string;
  message: string;
}

export interface VivaSecurityViolationRequest {
  violation_type: "PASTE_ATTEMPT" | "WINDOW_BLUR" | string;
  details?: Record<string, unknown>;
}

export interface PresignedUploadUrlRequest {
  file_name: string;
  content_type: string;
  file_size_bytes: number;
}

export interface PresignedUploadUrlResponse {
  upload_url: string;
  file_url: string;
}

export interface SubmissionReviewSummaryItem {
  id: string;
  assignment_id: string;
  user_id: string;
  milestone_id?: string | null;
  group_id?: string | null;
  group_name?: string | null;
  student_name: string;
  student_email: string;
  version: number;
  project_title?: string | null;
  file_url?: string | null;
  git_repo_url?: string | null;
  repo_audit_data?: {
    repo_url?: string | null;
    repo_name_check?: { enabled: boolean; passed: boolean; repo_name: string; pattern?: string | null };
    required_structure?: { present: string[]; missing: string[] };
    file_naming?: { convention: string; checked_count: number; violations: string[] };
    junk_found?: string[];
    commit_stats?: {
      total_commits: number;
      authors: Array<{
        author: string;
        commit_count: number;
        samples: Array<{ sha: string; date: string; message: string }>;
      }>;
    };
  } | null;
  self_contribution_pct: number;
  submitted_at: string;
  is_late: boolean;
  late_penalty_applied: number;
  late_seconds?: number;
  late_duration_text?: string | null;
  viva_is_late?: boolean;
  viva_late_seconds?: number;
  viva_late_duration_text?: string | null;
  status: string;
  is_viva_required?: boolean;
  viva_status?: string | null;
  has_ai_digest: boolean;
  violation_count: number;
  teacher_score?: number | null;
  teacher_feedback?: string | null;
  member_scores?: Record<string, number>;
  group_beneficiary_snapshot?: Array<{ student_id: string; student_name: string; role?: string }>;
  graded_at?: string | null;
}

export interface VivaAnswerEntry {
  answer_text: string;
  time_spent_seconds?: number | null;
  submitted_at?: string | null;
  auto_saved_on_timeout?: boolean;
}

export interface SubmissionReviewDetailResponse {
  submission_id: string;
  assignment_id: string;
  assignment_title: string;
  max_points: number;
  course_id: string;
  student_id: string;
  student_name: string;
  student_email: string;
  group_id?: string | null;
  group_name?: string | null;
  group_beneficiary_snapshot?: Array<{ student_id: string; student_name: string; role?: string }>;
  version: number;
  project_title?: string | null;
  file_url?: string | null;
  git_repo_url?: string | null;
  repo_audit_data?: {
    repo_url?: string | null;
    repo_name_check?: { enabled: boolean; passed: boolean; repo_name: string; pattern?: string | null };
    required_structure?: { present: string[]; missing: string[] };
    file_naming?: { convention: string; checked_count: number; violations: string[] };
    junk_found?: string[];
    commit_stats?: {
      total_commits: number;
      authors: Array<{
        author: string;
        commit_count: number;
        samples: Array<{ sha: string; date: string; message: string }>;
      }>;
    };
  } | null;
  comments?: string | null;
  ai_disclosure_data: {
    self_contribution_pct?: number;
    tools_used?: string[];
    usage_description?: string;
    [key: string]: unknown;
  };
  self_contribution_pct: number;
  is_pledge_signed: boolean;
  submitted_at: string;
  is_late: boolean;
  late_penalty_applied: number;
  late_seconds?: number;
  late_duration_text?: string | null;
  viva_is_late?: boolean;
  viva_late_seconds?: number;
  viva_late_duration_text?: string | null;
  status: string;
  is_viva_required?: boolean;
  viva_status?: string | null;
  viva_started_at?: string | null;
  viva_completed_at?: string | null;
  ai_digest_summary?: string | null;
  digest_type?: string | null;
  summary_status?: string | null;
  summary_provider_model?: string | null;
  summary_prompt_version?: string | null;
  summary_input_digest_sha256?: string | null;
  digest_metadata?: Record<string, unknown>;
  summarizer_mode?: string | null;
  generation_source?: string | null;
  total_questions: number;
  questions: VivaQuestion[];
  answers: Record<string, VivaAnswerEntry>;
  group_viva_members?: Array<{
    student_id: string;
    student_name: string;
    status: string;
    question_count: number;
    provider_model?: string | null;
    prompt_version?: string | null;
    questions: VivaQuestion[];
    answers: Record<string, VivaAnswerEntry>;
    violation_logs: VivaViolationLog[];
    evidence_checksum?: string | null;
    sealed_at?: string | null;
  }>;
  violation_logs: VivaViolationLog[];
  teacher_score?: number | null;
  teacher_feedback?: string | null;
  rubric_scores?: Record<string, number>;
  member_scores?: Record<string, number>;
  graded_at?: string | null;
}

export interface SubmissionArtifactItem {
  id: string;
  artifact_type: "FILE" | "LINK" | "GIT_SNAPSHOT" | string;
  original_name?: string | null;
  media_type?: string | null;
  size_bytes?: number | null;
  source_url?: string | null;
  sha256_checksum?: string | null;
  github_commit_sha?: string | null;
  scan_status: string;
  paths: Array<{ path: string; size_bytes: number; type: "file" | "dir" }>;
  can_preview: boolean;
}

export interface SubmissionArtifactFilePreview {
  artifact_id: string;
  path: string;
  content?: string | null;
  content_base64?: string | null;
  size_bytes: number;
  media_type: string;
  previewable?: boolean;
  message?: string | null;
}

export interface SubmissionGradeRequest {
  score: number;
  feedback?: string | null;
  rubric_scores?: Record<string, number>;
  member_scores?: Record<string, number>;
  expected_graded_at?: string | null;
}

export interface SubmissionGradeResponse {
  submission_id: string;
  status: string;
  score: number;
  feedback?: string | null;
  rubric_scores: Record<string, number>;
  member_scores?: Record<string, number>;
  graded_at: string;
}

// ----------------------------------------------------------------------
// Milestones, Collaborative Groups, and Peer Review (TV3 Realigned)
// ----------------------------------------------------------------------
