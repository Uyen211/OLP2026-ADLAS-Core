/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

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
  group_beneficiary_snapshot?: Array<{ student_id: string; student_name: string; role?: string }>;
  my_viva_status?: string | null;
  version: number;
  project_title?: string | null;
  file_url?: string | null;
  git_repo_url?: string | null;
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
  status: "PENDING_VIVA" | "IN_VIVA" | "VIVA_COMPLETED" | "SUBMITTED" | "GRADED" | string;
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
  is_group_assignment?: boolean;
  submission_schedule_mode?: "SINGLE" | "MILESTONES" | string;
  is_transfer_task?: boolean;
  max_attempts?: number | null;
  has_rubric?: boolean;
  rubric_is_frozen?: boolean;
  submissions: Submission[];
}

// ----------------------------------------------------------------------
// Assignment Authoring (T2-P-M3-01)
// ----------------------------------------------------------------------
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
export interface MasteryLevelItem {
  level: MasteryLevelCode;
  label?: string | null;
  description: string;
  points: number;
}

export type RadarAxisType =
  | "KNOWLEDGE"
  | "PRACTICE"
  | "PROBLEM_SOLVING"
  | "VERIFICATION";

export interface RubricCriterionPayload {
  title: string;
  description?: string | null;
  lo_id?: string | null;
  competency_code?: string | null;
  radar_axis?: RadarAxisType | null;
  max_points: number;
  rating_levels: MasteryLevelItem[];
}

export interface RubricSaveRequest {
  title: string;
  criteria: RubricCriterionPayload[];
}

export interface RubricCriterionResponse {
  id: string;
  title: string;
  description?: string | null;
  lo_id?: string | null;
  competency_code?: string | null;
  radar_axis?: RadarAxisType | null;
  max_points: number;
  rating_levels: MasteryLevelItem[];
  order_index: number;
}

export interface RubricResponse {
  assignment_id: string;
  exists: boolean;
  rubric_id?: string | null;
  title?: string | null;
  total_points: number;
  is_frozen: boolean;
  version: number;
  submission_count: number;
  criteria: RubricCriterionResponse[];
}

// ----------------------------------------------------------------------
// Integrity Pledge (T2-P-M3-03)
// ----------------------------------------------------------------------
export interface PledgeTerm {
  code: string;
  text: string;
}

export interface PledgeSignRequest {
  accepted: boolean;
  self_contribution_pct: number;
  tools_used: string[];
  usage_description?: string | null;
}

export interface PledgeStatusResponse {
  assignment_id: string;
  pledge_version: string;
  ai_policy_level: AIPolicyLevel | string;
  terms: PledgeTerm[];
  signed: boolean;
  signed_at?: string | null;
  self_contribution_pct?: number | null;
}

export interface PledgeSignResponse extends PledgeStatusResponse {
  pledge_id: string;
}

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
  question: VivaQuestion;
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
  student_name: string;
  student_email: string;
  version: number;
  project_title?: string | null;
  file_url?: string | null;
  git_repo_url?: string | null;
  self_contribution_pct: number;
  submitted_at: string;
  is_late: boolean;
  late_penalty_applied: number;
  status: string;
  is_viva_required?: boolean;
  viva_status?: string | null;
  has_ai_digest: boolean;
  violation_count: number;
  teacher_score?: number | null;
  teacher_feedback?: string | null;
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
  group_beneficiary_snapshot?: Array<{ student_id: string; student_name: string; role?: string }>;
  version: number;
  project_title?: string | null;
  file_url?: string | null;
  git_repo_url?: string | null;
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
}

export interface SubmissionGradeRequest {
  score: number;
  feedback?: string | null;
  rubric_scores?: Record<string, number>;
  expected_graded_at?: string | null;
}

export interface SubmissionGradeResponse {
  submission_id: string;
  status: string;
  score: number;
  feedback?: string | null;
  rubric_scores: Record<string, number>;
  graded_at: string;
}

// ----------------------------------------------------------------------
// Milestones, Collaborative Groups, and Peer Review (TV3 Realigned)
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

export interface TopicCreateRequest {
  topic_code: string;
  title: string;
  description?: string;
  max_groups?: number;
}

export interface TopicResponse {
  id: string;
  assignment_id: string;
  topic_code: string;
  title: string;
  description?: string | null;
  max_groups: number;
  current_groups_count: number;
  is_active: boolean;
  created_at?: string;
}

export interface GroupMemberResponse {
  id: string;
  group_id: string;
  student_id: string;
  student_name?: string;
  student_email?: string;
  role: string;
  joined_at: string;
}

export interface StudentGroupResponse {
  id: string;
  assignment_id: string;
  group_name: string;
  join_code: string | null;
  topic_id?: string | null;
  topic_title?: string | null;
  repo_url?: string | null;
  leader_student_id: string;
  is_finalized: boolean;
  is_archived?: boolean;
  members: GroupMemberResponse[];
  created_at: string;
}

export interface GroupJoinRequestResponse {
  id: string;
  group_id: string;
  requester_id: string;
  requester_name?: string | null;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "WITHDRAWN";
  requested_at: string;
  decided_at?: string | null;
  decision_note?: string | null;
}

export interface GroupCreateRequest {
  group_name?: string;
  member_ids?: string[];
  topic_id?: string;
}

export interface AssignmentGroupRosterStudent {
  id: string;
  full_name: string;
  email: string;
  is_grouped: boolean;
}

export interface GroupLeaderNominationStatus {
  group_id: string;
  member_count: number;
  nominations: Array<{ id: string; candidate_id: string; status: string; votes: number }>;
  confirmed_leader_id?: string | null;
  unresolved: boolean;
}

export interface PeerReviewSubmitRequest {
  milestone_id?: string | null;
  reviewee_id: string;
  criteria_scores: Record<string, number>;
  total_score: number;
  comment?: string | null;
}

export interface PeerReviewResponse {
  id: string;
  assignment_id: string;
  milestone_id?: string | null;
  reviewee_id: string;
  criteria_scores_json?: Record<string, number>;
  total_score: number;
  comment?: string | null;
  submitted_at: string;
}

export interface PeerReviewMemberSummary {
  student_id: string;
  student_name: string;
  student_email: string;
  average_score_received: number;
  group_average_score: number;
  factor_f: number;
  raw_grade: number;
  adjusted_grade: number;
}

export interface PeerReviewSummaryResponse {
  assignment_id: string;
  group_id: string;
  milestone_id?: string | null;
  summaries: PeerReviewMemberSummary[];
}
