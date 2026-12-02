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

"""REST router for assignment authoring, rubric and integrity pledge (TV3)."""

import uuid
from typing import Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select, delete, func
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.modules.assessment.authoring_schemas import (
    AssignmentAuthoringResponse,
    AssignmentCreateRequest,
    AssignmentDeleteResponse,
    AssignmentUpdateRequest,
    GroupJoinDecisionRequest,
    GroupJoinRequestResponse,
    GroupMemberManageRequest,
    GroupLeaderAssignRequest,
    AssignmentRosterStudentResponse,
    LeaderNominationRequest,
    LeaderVoteRequest,
    LeaderElectionStatusResponse,
    MilestoneCreateSchema,
    MilestoneResponse,
    MilestonesBatchCreateRequest,
    PeerReviewResponse,
    PeerReviewSubmitRequest,
    PeerReviewSummaryResponse,
    PledgeSignRequest,
    PledgeSignResponse,
    PledgeStatusResponse,
    RubricResponse,
    RubricSaveRequest,
    StudentGroupCreateRequest,
    StudentGroupJoinRequest,
    StudentGroupResponse,
    StudentGroupUpdateRequest,
    TopicCreateRequest,
    TopicResponse,
    TopicSelectRequest,
)
from app.modules.assessment.authoring_service import AssignmentAuthoringService
from app.modules.assessment.group_service import GroupService
from app.modules.assessment.models import AssignmentMilestone, AssignmentSubmission
from app.modules.assessment.peer_review_service import PeerReviewService
from app.modules.assessment.pledge_service import PledgeService
from app.modules.assessment.rubric_service import RubricService
from app.modules.identity.dependencies import CurrentUser, get_current_user

router = APIRouter()

def _to_student_group_response(group) -> StudentGroupResponse:
    return StudentGroupResponse(
        id=group.id,
        assignment_id=group.assignment_id,
        group_name=group.group_name,
        join_code=group.join_code,
        topic_id=group.topic_id,
        topic_code=group.topic.topic_code if group.topic else None,
        topic_title=group.topic.title if group.topic else None,
        leader_student_id=group.leader_student_id,
        is_finalized=group.is_finalized,
        is_archived=group.is_archived,
        created_at=group.created_at,
        updated_at=group.updated_at,
        members=[
            {
                "id": m.id,
                "group_id": m.group_id,
                "student_id": m.student_id,
                "student_name": m.student.full_name if m.student else None,
                # Group membership is visible to enrolled peers; contact details stay private.
                "student_email": None,
                "role": m.role,
                "joined_at": m.joined_at,
            }
            for m in group.members
        ],
    )



@router.get("/assignments/{assignment_id}/groups/join-requests/me", response_model=list[GroupJoinRequestResponse])
async def list_my_group_join_requests(
    assignment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    rows = await GroupService(db).list_my_join_requests(assignment_id, current_user.user)
    return [GroupJoinRequestResponse(
        id=row.id, group_id=row.group_id, requester_id=row.requester_id,
        status=row.status, requested_at=row.requested_at, decided_at=row.decided_at,
        decision_note=row.decision_note,
    ) for row in rows]


@router.post("/groups/join-requests/{request_id}/withdraw", response_model=GroupJoinRequestResponse)
async def withdraw_group_join_request(
    request_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    row = await GroupService(db).withdraw_group_join_request(request_id, current_user.user)
    return GroupJoinRequestResponse(
        id=row.id, group_id=row.group_id, requester_id=row.requester_id,
        status=row.status, requested_at=row.requested_at, decided_at=row.decided_at,
        decision_note=row.decision_note,
    )


@router.post("/groups/join-requests/{request_id}/decision", response_model=GroupJoinRequestResponse)
async def decide_group_join_request(
    request_id: uuid.UUID,
    payload: GroupJoinDecisionRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    row = await GroupService(db).decide_group_join_request(
        request_id, current_user.user, payload.approved, payload.note,
    )
    return GroupJoinRequestResponse(
        id=row.id, group_id=row.group_id, requester_id=row.requester_id,
        status=row.status, requested_at=row.requested_at, decided_at=row.decided_at,
        decision_note=row.decision_note,
    )


@router.post(
    "/groups/{group_id}/topic",
    response_model=StudentGroupResponse,
)
async def select_group_topic(
    group_id: uuid.UUID,
    payload: TopicSelectRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    group = await GroupService(db).select_topic(
        group_id=group_id,
        user=current_user.user,
        topic_id=payload.topic_id,
    )
    return _to_student_group_response(group)


@router.post(
    "/assignments/{assignment_id}/groups/auto-assign",
    response_model=list[StudentGroupResponse],
)
async def auto_assign_groups(
    assignment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    groups = await GroupService(db).auto_assign_orphan_students(
        assignment_id=assignment_id,
        instructor=current_user.user,
    )
    return [_to_student_group_response(g) for g in groups]


# ----------------------------------------------------------------------
# Blind Peer Review Endpoints
# ----------------------------------------------------------------------
@router.post(
    "/assignments/{assignment_id}/peer-reviews",
    response_model=PeerReviewResponse,
    status_code=status.HTTP_201_CREATED,
)
async def submit_peer_review(
    assignment_id: uuid.UUID,
    payload: PeerReviewSubmitRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await PeerReviewService(db).submit_peer_review(
        assignment_id=assignment_id,
        reviewer=current_user.user,
        payload=payload,
    )


@router.get(
    "/assignments/{assignment_id}/groups/{group_id}/peer-reviews/factors",
    response_model=PeerReviewSummaryResponse,
)
async def get_peer_review_factors(
    assignment_id: uuid.UUID,
    group_id: uuid.UUID,
    milestone_id: Optional[uuid.UUID] = None,
    raw_group_grade: float = 10.0,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await PeerReviewService(db).calculate_peer_review_factors(
        assignment_id=assignment_id,
        group_id=group_id,
        milestone_id=milestone_id,
        raw_group_grade=raw_group_grade,
        actor=current_user.user,
    )
