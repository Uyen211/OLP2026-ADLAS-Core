# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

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

router = APIRouter(prefix="/api/v1/assessments", tags=["Assessment Authoring & Rubric"])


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
    result = []
    for group in groups:
        group_items = []
        for milestone in checkpoints:
            due_at = milestone.due_date if milestone else assignment.due_date
            until_at = milestone.until_date if milestone else assignment.until_date
            submission = latest.get((group.id, milestone.id if milestone else None))
            state = "SUBMITTED" if submission else ("MISSING" if now <= (until_at or due_at) else "OVERDUE")
            snapshot = {str(item.get("student_id")) for item in (submission.group_beneficiary_snapshot or []) if isinstance(item, dict)} if submission else set()
            group_items.append({
                "milestone_id": str(milestone.id) if milestone else None,
                "milestone_title": milestone.title if milestone else "Bài nộp",
                "due_at": due_at.isoformat(), "until_at": until_at.isoformat() if until_at else None,
                "status": "LATE" if submission and submission.is_late else state,
                "submission_id": str(submission.id) if submission else None,
                "version": submission.version if submission else None,
                "submitted_at": submission.submitted_at.isoformat() if submission else None,
                "members": [{
                    "student_id": str(member.student_id),
                    "student_name": member.student.full_name if member.student else "Sinh viên",
                    "status": "SUBMITTED" if str(member.student_id) in snapshot else "NOT_INCLUDED" if submission else state,
                    "is_beneficiary": str(member.student_id) in snapshot,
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
