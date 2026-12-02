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

/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import { httpRequest } from "../httpClient";
import type {
  AssignmentGroupRosterStudent,
  GroupCreateRequest,
  GroupJoinRequestResponse,
  GroupLeaderNominationStatus,
  PeerReviewResponse,
  PeerReviewSubmitRequest,
  PeerReviewSummaryResponse,
  StudentGroupResponse,
  TopicCreateRequest,
  TopicResponse,
} from "../../types/assessment";

export const assessmentGroupService = {
  listTopics(assignmentId: string): Promise<TopicResponse[]> {
    return httpRequest<TopicResponse[]>(`/assessments/assignments/${assignmentId}/topics`);
  },

  createTopic(assignmentId: string, payload: TopicCreateRequest): Promise<TopicResponse> {
    return httpRequest<TopicResponse>(`/assessments/assignments/${assignmentId}/topics`, {
      method: "POST",
      body: payload,
    });
  },

  createGroup(assignmentId: string, payload: GroupCreateRequest): Promise<StudentGroupResponse> {
    return httpRequest<StudentGroupResponse>(`/assessments/assignments/${assignmentId}/groups`, {
      method: "POST",
      body: payload,
    });
  },

  joinGroupByCode(assignmentId: string, joinCode: string): Promise<GroupJoinRequestResponse> {
    return httpRequest<GroupJoinRequestResponse>(`/assessments/assignments/${assignmentId}/groups/join`, {
      method: "POST",
      body: { join_code: joinCode },
    });
  },

  joinGroupById(groupId: string): Promise<GroupJoinRequestResponse> {
    return httpRequest<GroupJoinRequestResponse>(`/assessments/groups/${groupId}/join`, {
      method: "POST",
    });
  },

  listGroupJoinRequests(groupId: string): Promise<GroupJoinRequestResponse[]> {
    return httpRequest<GroupJoinRequestResponse[]>(`/assessments/groups/${groupId}/join-requests`);
  },

  listMyGroupJoinRequests(assignmentId: string): Promise<GroupJoinRequestResponse[]> {
    return httpRequest<GroupJoinRequestResponse[]>(`/assessments/assignments/${assignmentId}/groups/join-requests/me`);
  },

  withdrawGroupJoinRequest(requestId: string): Promise<GroupJoinRequestResponse> {
    return httpRequest<GroupJoinRequestResponse>(`/assessments/groups/join-requests/${requestId}/withdraw`, { method: "POST" });
  },

  decideGroupJoinRequest(requestId: string, approved: boolean, note?: string): Promise<GroupJoinRequestResponse> {
    return httpRequest<GroupJoinRequestResponse>(`/assessments/groups/join-requests/${requestId}/decision`, {
      method: "POST",
      body: { approved, note },
    });
  },

  selectGroupTopic(groupId: string, topicId: string): Promise<StudentGroupResponse> {
    return httpRequest<StudentGroupResponse>(`/assessments/groups/${groupId}/topic`, {
      method: "POST",
      body: { topic_id: topicId },
    });
  },

  autoAssignGroups(assignmentId: string): Promise<StudentGroupResponse[]> {
    return httpRequest<StudentGroupResponse[]>(`/assessments/assignments/${assignmentId}/groups/auto-assign`, {
      method: "POST",
    });
  },

  listGroups(assignmentId: string): Promise<StudentGroupResponse[]> {
    return httpRequest<StudentGroupResponse[]>(`/assessments/assignments/${assignmentId}/groups`);
  },

  getGroupSubmissionProgress(assignmentId: string): Promise<{ assignment_id: string; groups: Array<{ group_id: string; group_name: string; checkpoints: Array<{ milestone_id: string | null; milestone_title: string; due_at: string; until_at: string | null; status: string; submission_id: string | null; version: number | null; submitted_at: string | null; members: Array<{ student_id: string; student_name: string; status: string; is_beneficiary: boolean }> }> }> }> {
    return httpRequest(`/assessments/assignments/${assignmentId}/group-progress`);
  },

  listAssignmentGroupRoster(assignmentId: string): Promise<AssignmentGroupRosterStudent[]> {
    return httpRequest<AssignmentGroupRosterStudent[]>(`/assessments/assignments/${assignmentId}/group-roster`);
  },

  updateGroup(groupId: string, payload: { group_name?: string; is_finalized?: boolean }): Promise<StudentGroupResponse> {
    return httpRequest<StudentGroupResponse>(`/assessments/groups/${groupId}`, { method: "PUT", body: payload });
  },

  archiveGroup(groupId: string): Promise<void> {
    return httpRequest<void>(`/assessments/groups/${groupId}`, { method: "DELETE" });
  },

  addGroupMember(groupId: string, studentId: string): Promise<StudentGroupResponse> {
    return httpRequest<StudentGroupResponse>(`/assessments/groups/${groupId}/members`, { method: "POST", body: { student_id: studentId } });
  },

  removeGroupMember(groupId: string, studentId: string): Promise<StudentGroupResponse> {
    return httpRequest<StudentGroupResponse>(`/assessments/groups/${groupId}/members/${studentId}`, { method: "DELETE" });
  },

  assignGroupLeader(groupId: string, studentId: string): Promise<StudentGroupResponse> {
    return httpRequest<StudentGroupResponse>(`/assessments/groups/${groupId}/leader`, { method: "PUT", body: { student_id: studentId } });
  },

  nominateGroupLeader(groupId: string, candidateId: string): Promise<GroupLeaderNominationStatus> {
    return httpRequest<GroupLeaderNominationStatus>(`/assessments/groups/${groupId}/leader-nominations`, { method: "POST", body: { candidate_id: candidateId } });
  },

  getGroupLeaderElection(groupId: string): Promise<GroupLeaderNominationStatus> {
    return httpRequest<GroupLeaderNominationStatus>(`/assessments/groups/${groupId}/leader-election`);
  },

  voteGroupLeader(groupId: string, nominationId: string, approved = true): Promise<GroupLeaderNominationStatus> {
    return httpRequest<GroupLeaderNominationStatus>(`/assessments/groups/${groupId}/leader-votes`, { method: "POST", body: { nomination_id: nominationId, approved } });
  },

  getMyGroup(assignmentId: string): Promise<StudentGroupResponse | null> {
    return httpRequest<StudentGroupResponse | null>(`/assessments/assignments/${assignmentId}/groups/my-group`);
  },

  submitPeerReview(assignmentId: string, payload: PeerReviewSubmitRequest): Promise<PeerReviewResponse> {
    return httpRequest<PeerReviewResponse>(`/assessments/assignments/${assignmentId}/peer-reviews`, {
      method: "POST",
      body: payload,
    });
  },

  getPeerReviewFactors(
    assignmentId: string,
    groupId: string,
    milestoneId?: string,
    rawGroupGrade?: number
  ): Promise<PeerReviewSummaryResponse> {
    const params = new URLSearchParams();
    if (milestoneId) params.set("milestone_id", milestoneId);
    if (rawGroupGrade !== undefined) params.set("raw_group_grade", String(rawGroupGrade));
    const qs = params.toString() ? `?${params.toString()}` : "";
    return httpRequest<PeerReviewSummaryResponse>(
      `/assessments/assignments/${assignmentId}/groups/${groupId}/peer-reviews/factors${qs}`
    );
  },
};
