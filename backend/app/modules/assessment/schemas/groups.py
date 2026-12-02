# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    ADLAS Team (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Pydantic DTOs for assignment authoring, Mastery rubric and integrity pledge (TV3)."""

from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Dict, List, Literal, Optional
import uuid
from pydantic import BaseModel, ConfigDict, Field, field_validator


class TopicCreateRequest(BaseModel):
    topic_code: str = Field(..., min_length=1, max_length=50)
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    max_groups: int = Field(1, ge=1, le=100)


class TopicResponse(BaseModel):
    id: uuid.UUID
    assignment_id: uuid.UUID
    topic_code: str
    title: str
    description: Optional[str] = None
    max_groups: int
    current_groups_count: int
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class TopicSelectRequest(BaseModel):
    topic_id: uuid.UUID


class GroupMemberResponse(BaseModel):
    id: uuid.UUID
    group_id: uuid.UUID
    student_id: uuid.UUID
    student_name: Optional[str] = None
    student_email: Optional[str] = None
    role: str = "MEMBER"
    joined_at: datetime

    model_config = ConfigDict(from_attributes=True)


class StudentGroupCreateRequest(BaseModel):
    group_name: Optional[str] = Field(None, min_length=1, max_length=100)
    topic_id: Optional[uuid.UUID] = None
    member_ids: List[uuid.UUID] = Field(default_factory=list)


class StudentGroupUpdateRequest(BaseModel):
    group_name: Optional[str] = Field(None, min_length=1, max_length=100)
    is_finalized: Optional[bool] = None


class GroupMemberManageRequest(BaseModel):
    student_id: uuid.UUID


class GroupLeaderAssignRequest(BaseModel):
    student_id: uuid.UUID


class AssignmentRosterStudentResponse(BaseModel):
    id: uuid.UUID
    full_name: str
    email: str
    is_grouped: bool


class LeaderNominationRequest(BaseModel):
    candidate_id: uuid.UUID


class LeaderVoteRequest(BaseModel):
    nomination_id: uuid.UUID
    approved: bool = True


class LeaderElectionStatusResponse(BaseModel):
    group_id: uuid.UUID
    member_count: int
    nominations: List[Dict[str, Any]] = Field(default_factory=list)
    confirmed_leader_id: Optional[uuid.UUID] = None
    unresolved: bool = False


class StudentGroupResponse(BaseModel):
    id: uuid.UUID
    assignment_id: uuid.UUID
    group_name: str
    join_code: Optional[str] = None
    topic_id: Optional[uuid.UUID] = None
    topic_code: Optional[str] = None
    topic_title: Optional[str] = None
    leader_student_id: uuid.UUID
    is_finalized: bool
    is_archived: bool = False
    members: List[GroupMemberResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class StudentGroupJoinRequest(BaseModel):
    join_code: str = Field(..., min_length=4, max_length=10)


class GroupJoinRequestResponse(BaseModel):
    id: uuid.UUID
    group_id: uuid.UUID
    requester_id: uuid.UUID
    requester_name: Optional[str] = None
    status: str
    requested_at: datetime
    decided_at: Optional[datetime] = None
    decision_note: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class GroupJoinDecisionRequest(BaseModel):
    approved: bool
    note: Optional[str] = Field(None, max_length=1000)


# ----------------------------------------------------------------------
# Blind Peer Review & Factor Fi (TV3 Feature)
# ----------------------------------------------------------------------
class PeerReviewSubmitRequest(BaseModel):
    milestone_id: Optional[uuid.UUID] = None
    reviewee_id: uuid.UUID
    criteria_scores: Dict[str, float] = Field(default_factory=dict)
    total_score: Decimal = Field(..., ge=0, le=100)
    comment: Optional[str] = None


class PeerReviewResponse(BaseModel):
    id: uuid.UUID
    assignment_id: uuid.UUID
    milestone_id: Optional[uuid.UUID] = None
    reviewee_id: uuid.UUID
    criteria_scores_json: Dict[str, Any] = Field(default_factory=dict)
    total_score: float
    comment: Optional[str] = None
    submitted_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PeerReviewMemberSummary(BaseModel):
    student_id: uuid.UUID
    student_name: Optional[str] = None
    student_email: Optional[str] = None
    average_score_received: float
    group_average_score: float
    factor_f: float
    raw_grade: float
    adjusted_grade: float


class PeerReviewSummaryResponse(BaseModel):
    assignment_id: uuid.UUID
    group_id: uuid.UUID
    milestone_id: Optional[uuid.UUID] = None
    summaries: List[PeerReviewMemberSummary] = Field(default_factory=list)
