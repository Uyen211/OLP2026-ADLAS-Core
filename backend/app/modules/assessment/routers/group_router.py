# A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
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


@router.get(
    "/assignments/{assignment_id}/groups",
    response_model=list[StudentGroupResponse],
)
async def list_groups(
    assignment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    groups = await GroupService(db).list_groups(assignment_id, current_user.user)
    return [_to_student_group_response(g) for g in groups]


@router.get("/assignments/{assignment_id}/group-progress")
async def get_group_submission_progress(
    assignment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Instructor progress view derived from saved group submissions and immutable beneficiary snapshots."""
    service = GroupService(db)
    assignment = await service._get_assignment(assignment_id)
    await service._assert_instructor(assignment.course_id, current_user.user)
    groups = await service.list_groups(assignment_id)
    milestones = list((await db.scalars(select(AssignmentMilestone).where(
        AssignmentMilestone.assignment_id == assignment_id,
    ).order_by(AssignmentMilestone.sort_order))).all())
    submissions = list((await db.scalars(select(AssignmentSubmission).where(
        AssignmentSubmission.assignment_id == assignment_id,
        AssignmentSubmission.group_id.is_not(None),
    ).order_by(AssignmentSubmission.submitted_at.desc()))).all())
    latest: dict[tuple[uuid.UUID, Optional[uuid.UUID]], AssignmentSubmission] = {}
    for submission in submissions:
        latest.setdefault((submission.group_id, submission.milestone_id), submission)
    now = datetime.now(timezone.utc)
    checkpoints = milestones or [None]
    from app.modules.assessment.services.submission_helpers import compute_late_metrics, load_gradebook_scores_map, resolve_teacher_grade_for_user
    gb_scores = await load_gradebook_scores_map(db, assignment.course_id, [assignment.id, *[m.id for m in milestones]])
    result = []
    for group in groups:
        group_items = []
        for milestone in checkpoints:
            due_at = milestone.due_date if milestone else assignment.due_date
            until_at = milestone.until_date if milestone else assignment.until_date
            submission = latest.get((group.id, milestone.id if milestone else None))
            state = "SUBMITTED" if submission else ("MISSING" if now <= (until_at or due_at) else "OVERDUE")
            snapshot = {str(item.get("student_id")) for item in (submission.group_beneficiary_snapshot or []) if isinstance(item, dict)} if submission else set()
            sub_late, _, sub_late_text = compute_late_metrics(submission.submitted_at, due_at) if submission else (False, 0, None)
            target_item_id = milestone.id if milestone else assignment.id
            group_items.append({
                "milestone_id": str(milestone.id) if milestone else None,
                "milestone_title": milestone.title if milestone else "Bài nộp",
                "weight_percent": float(milestone.weight_percent or 0) if milestone else float(assignment.weight_percent or 100),
                "due_at": due_at.isoformat(), "until_at": until_at.isoformat() if until_at else None,
                "status": "LATE" if (submission and (submission.is_late or sub_late)) else state,
                "late_duration_text": sub_late_text,
                "submission_id": str(submission.id) if submission else None,
                "version": submission.version if submission else None,
                "submitted_at": submission.submitted_at.isoformat() if submission else None,
                "members": [{
                    "student_id": str(member.student_id),
                    "student_name": member.student.full_name if member.student else "Sinh viên",
                    "status": "SUBMITTED" if str(member.student_id) in snapshot else "NOT_INCLUDED" if submission else state,
                    "is_beneficiary": str(member.student_id) in snapshot,
                    "score": (
                        resolve_teacher_grade_for_user(submission.ai_disclosure_data, member.student_id)[0]
                        if resolve_teacher_grade_for_user(submission.ai_disclosure_data, member.student_id)[0] is not None
                        else gb_scores.get((target_item_id, member.student_id), gb_scores.get((assignment.id, member.student_id)))
                    ) if (submission and str(member.student_id) in snapshot) else None,
                } for member in group.members],
            })
        result.append({"group_id": str(group.id), "group_name": group.group_name, "checkpoints": group_items})
    return {"assignment_id": str(assignment_id), "groups": result}


@router.get("/assignments/{assignment_id}/group-roster", response_model=list[AssignmentRosterStudentResponse])
async def list_assignment_group_roster(
    assignment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await GroupService(db).list_assignment_students(assignment_id, current_user.user)


@router.get(
    "/assignments/{assignment_id}/groups/my-group",
    response_model=Optional[StudentGroupResponse],
)
async def get_my_group(
    assignment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    group = await GroupService(db).get_my_group(assignment_id, current_user.user)
    return _to_student_group_response(group) if group else None


@router.post(
    "/assignments/{assignment_id}/groups",
    response_model=StudentGroupResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_group(
    assignment_id: uuid.UUID,
    payload: StudentGroupCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    group = await GroupService(db).create_group(
        assignment_id=assignment_id,
        leader=current_user.user,
        group_name=payload.group_name,
        member_ids=payload.member_ids,
        topic_id=payload.topic_id,
    )
    return _to_student_group_response(group)


@router.put("/groups/{group_id}", response_model=StudentGroupResponse)
async def update_group(
    group_id: uuid.UUID,
    payload: StudentGroupUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    group = await GroupService(db).manage_group(
        group_id, current_user.user, group_name=payload.group_name, is_finalized=payload.is_finalized,
    )
    return _to_student_group_response(group)


@router.delete("/groups/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
async def archive_group(
    group_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    await GroupService(db).archive_group(group_id, current_user.user)


@router.post("/groups/{group_id}/members", response_model=StudentGroupResponse)
async def add_group_member(
    group_id: uuid.UUID,
    payload: GroupMemberManageRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    group = await GroupService(db).add_group_member(group_id, payload.student_id, current_user.user)
    return _to_student_group_response(group)


@router.delete("/groups/{group_id}/members/{student_id}", response_model=StudentGroupResponse)
async def remove_group_member(
    group_id: uuid.UUID,
    student_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    group = await GroupService(db).remove_group_member(group_id, student_id, current_user.user)
    return _to_student_group_response(group)


@router.put("/groups/{group_id}/leader", response_model=StudentGroupResponse)
async def assign_group_leader(
    group_id: uuid.UUID,
    payload: GroupLeaderAssignRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    group = await GroupService(db).assign_group_leader(group_id, payload.student_id, current_user.user)
    return _to_student_group_response(group)


@router.post("/groups/{group_id}/leader-nominations", response_model=LeaderElectionStatusResponse, status_code=status.HTTP_201_CREATED)
async def nominate_group_leader(
    group_id: uuid.UUID,
    payload: LeaderNominationRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = GroupService(db)
    await service.nominate_leader(group_id, current_user.user, payload.candidate_id)
    return await service.get_leader_election(group_id, current_user.user)


@router.get("/groups/{group_id}/leader-election", response_model=LeaderElectionStatusResponse)
async def get_group_leader_election(
    group_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await GroupService(db).get_leader_election(group_id, current_user.user)


@router.post("/groups/{group_id}/leader-votes", response_model=LeaderElectionStatusResponse)
async def vote_group_leader(
    group_id: uuid.UUID,
    payload: LeaderVoteRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await GroupService(db).vote_for_leader(group_id, payload.nomination_id, current_user.user, payload.approved)


@router.post(
    "/assignments/{assignment_id}/groups/join",
    response_model=GroupJoinRequestResponse,
)
async def join_group_by_code(
    assignment_id: uuid.UUID,
    payload: StudentGroupJoinRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    request = await GroupService(db).join_group_by_code(
        assignment_id=assignment_id,
        user=current_user.user,
        join_code=payload.join_code,
    )
    return GroupJoinRequestResponse(
        id=request.id, group_id=request.group_id, requester_id=request.requester_id,
        status=request.status, requested_at=request.requested_at, decided_at=request.decided_at,
        decision_note=request.decision_note,
    )


@router.post(
    "/groups/{group_id}/join",
    response_model=GroupJoinRequestResponse,
)
async def join_group_by_id(
    group_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    request = await GroupService(db).join_group_by_id(
        group_id=group_id,
        user=current_user.user,
    )
    return GroupJoinRequestResponse(
        id=request.id, group_id=request.group_id, requester_id=request.requester_id,
        status=request.status, requested_at=request.requested_at, decided_at=request.decided_at,
        decision_note=request.decision_note,
    )


@router.get("/groups/{group_id}/join-requests", response_model=list[GroupJoinRequestResponse])
async def list_group_join_requests(
    group_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    requests = await GroupService(db).list_group_join_requests(group_id, current_user.user)
    return [GroupJoinRequestResponse(
        id=row.id, group_id=row.group_id, requester_id=row.requester_id,
        requester_name=row.requester.full_name if row.requester else None,
        status=row.status, requested_at=row.requested_at, decided_at=row.decided_at,
        decision_note=row.decision_note,
    ) for row in requests]
