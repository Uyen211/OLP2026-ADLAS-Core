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
