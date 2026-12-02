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

@router.post(
    "/courses/{course_id}/assignments",
    response_model=AssignmentAuthoringResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_assignment(
    course_id: uuid.UUID,
    payload: AssignmentCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await AssignmentAuthoringService(db).create_assignment(course_id, current_user.user, payload)


@router.put("/assignments/{assignment_id}", response_model=AssignmentAuthoringResponse)
async def update_assignment(
    assignment_id: uuid.UUID,
    payload: AssignmentUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await AssignmentAuthoringService(db).update_assignment(assignment_id, current_user.user, payload)


@router.post("/assignments/{assignment_id}/publish", response_model=AssignmentAuthoringResponse)
async def publish_assignment(
    assignment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await AssignmentAuthoringService(db).publish_assignment(assignment_id, current_user.user)


@router.delete("/assignments/{assignment_id}", response_model=AssignmentDeleteResponse)
async def delete_assignment(
    assignment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await AssignmentAuthoringService(db).delete_assignment(assignment_id, current_user.user)


@router.get("/assignments/{assignment_id}/rubric", response_model=RubricResponse)
async def get_rubric(
    assignment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await RubricService(db).get_rubric(assignment_id, current_user.user)


@router.put("/assignments/{assignment_id}/rubric", response_model=RubricResponse)
async def save_rubric(
    assignment_id: uuid.UUID,
    payload: RubricSaveRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await RubricService(db).save_rubric(assignment_id, current_user.user, payload)


@router.get("/assignments/{assignment_id}/integrity-pledge", response_model=PledgeStatusResponse)
async def get_integrity_pledge(
    assignment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await PledgeService(db).get_status(assignment_id, current_user.user)


@router.post(
    "/assignments/{assignment_id}/integrity-pledge",
    response_model=PledgeSignResponse,
    status_code=status.HTTP_201_CREATED,
)
async def sign_integrity_pledge(
    assignment_id: uuid.UUID,
    payload: PledgeSignRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    client_ip = request.client.host if request.client else None
    return await PledgeService(db).sign(
        assignment_id,
        current_user.user,
        payload,
        client_ip=client_ip,
        user_agent=request.headers.get("user-agent"),
    )


# ----------------------------------------------------------------------
# Milestones Endpoints
# ----------------------------------------------------------------------
@router.post(
    "/assignments/{assignment_id}/milestones",
    response_model=list[MilestoneResponse],
    status_code=status.HTTP_201_CREATED,
)
@router.post(
    "/assignments/{assignment_id}/milestones/batch",
    response_model=list[MilestoneResponse],
    status_code=status.HTTP_201_CREATED,
    include_in_schema=False,
)
async def create_milestones(
    assignment_id: uuid.UUID,
    payload: MilestonesBatchCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await AssignmentAuthoringService(db).create_milestones(assignment_id, current_user.user, payload)


@router.get(
    "/assignments/{assignment_id}/milestones",
    response_model=list[MilestoneResponse],
)
async def list_milestones(
    assignment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await AssignmentAuthoringService(db).list_milestones(assignment_id, current_user.user)


@router.put(
    "/assignments/{assignment_id}/milestones/{milestone_id}",
    response_model=MilestoneResponse,
)
async def update_single_milestone(
    assignment_id: uuid.UUID,
    milestone_id: uuid.UUID,
    payload: MilestoneCreateSchema,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = AssignmentAuthoringService(db)
    assignment = await service._load_assignment(assignment_id)
    await service._assert_instructor(assignment.course_id, current_user.user)

    milestone = await db.get(AssignmentMilestone, milestone_id)
    if not milestone or milestone.assignment_id != assignment_id:
        raise HTTPException(404, "Không tìm thấy mốc bài tập.")

    if payload.title:
        milestone.title = payload.title
    if payload.note is not None:
        milestone.note = payload.note
    if payload.due_date:
        milestone.due_date = payload.due_date
    if payload.until_date is not None:
        milestone.until_date = payload.until_date
    if payload.weight_percent is not None:
        milestone.weight_percent = payload.weight_percent
    if payload.grade_category is not None:
        milestone.grade_category = payload.grade_category
    milestone.is_graded = payload.is_graded
    await db.commit()
    await db.refresh(milestone)
    return MilestoneResponse(
        id=milestone.id,
        assignment_id=milestone.assignment_id,
        title=milestone.title,
        note=milestone.note,
        guide_artifact_key=milestone.guide_artifact_key,
        weight_percent=float(milestone.weight_percent),
        is_graded=milestone.is_graded,
        grade_category=milestone.grade_category,
        due_date=milestone.due_date,
        until_date=milestone.until_date,
        sort_order=milestone.sort_order,
        created_at=milestone.created_at,
    )


@router.delete(
    "/assignments/{assignment_id}/milestones/{milestone_id}",
    status_code=status.HTTP_200_OK,
)
async def delete_single_milestone(
    assignment_id: uuid.UUID,
    milestone_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = AssignmentAuthoringService(db)
    assignment = await service._load_assignment(assignment_id)
    await service._assert_instructor(assignment.course_id, current_user.user)

    submission_count = await db.scalar(
        select(func.count(AssignmentSubmission.id)).where(
            AssignmentSubmission.milestone_id == milestone_id
        )
    )
    if submission_count:
        raise HTTPException(400, "Không thể xóa mốc đã có bài nộp; hãy chuyển sang không tính điểm nếu cần.")

    await db.execute(delete(AssignmentMilestone).where(AssignmentMilestone.id == milestone_id, AssignmentMilestone.assignment_id == assignment_id))
    await db.commit()
    return {"status": "DELETED", "milestone_id": str(milestone_id)}


# ----------------------------------------------------------------------
# Topics & Groups Endpoints
# ----------------------------------------------------------------------
@router.post(
    "/assignments/{assignment_id}/topics",
    response_model=TopicResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_topic(
    assignment_id: uuid.UUID,
    payload: TopicCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await GroupService(db).create_topic(
        assignment_id=assignment_id,
        user=current_user.user,
        topic_code=payload.topic_code,
        title=payload.title,
        description=payload.description,
        max_groups=payload.max_groups,
    )


@router.get(
    "/assignments/{assignment_id}/topics",
    response_model=list[TopicResponse],
)
async def list_topics(
    assignment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await GroupService(db).list_topics(assignment_id, current_user.user)
