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

"""PostgreSQL-backed group request approval flow and notification evidence."""

from datetime import date, datetime, timedelta, timezone
import os
import uuid

import pytest
import pytest_asyncio
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.modules.assessment.group_service import GroupService
from app.modules.assessment.authoring_schemas import MilestoneCreateSchema, MilestonesBatchCreateRequest
from app.modules.assessment.authoring_service import AssignmentAuthoringService
from app.modules.assessment.exceptions import InvalidMilestoneDatesException
from app.modules.assessment.models import Assignment, AssignmentMilestone, AssignmentSubmission, GroupLeaderVote, GroupManagementAudit, GroupMember, StudentGroup
from app.modules.course.models import Course, CourseEnrollment
from app.modules.system.models import User, UserNotification


@pytest_asyncio.fixture
async def group_session():
    url = os.environ.get("DATABASE_URL")
    if not url:
        pytest.skip("DATABASE_URL is not configured for PostgreSQL integration tests")
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    engine = create_async_engine(url, pool_pre_ping=True)
    connection = await engine.connect()
    transaction = await connection.begin()
    session = AsyncSession(bind=connection, expire_on_commit=False, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        await session.close()
        await transaction.rollback()
        await connection.close()
        await engine.dispose()


@pytest.mark.asyncio
async def test_group_join_requires_leader_approval_and_notifies_both_users(group_session):
    session = group_session
    suffix = uuid.uuid4().hex[:10]
    leader = User(id=uuid.uuid4(), email=f"leader-{suffix}@example.test", full_name="Group Leader", password_hash="test-only", system_role="USER")
    requester = User(id=uuid.uuid4(), email=f"requester-{suffix}@example.test", full_name="Group Requester", password_hash="test-only", system_role="USER")
    course = Course(
        id=uuid.uuid4(), course_code=f"GJ{suffix.upper()}", section_code="01", name="Group Join Test",
        semester="HK2-2026", credits=3, start_date=date.today(), end_date=date.today() + timedelta(days=90),
        status="PUBLISHED", created_by=leader.id,
    )
    assignment = Assignment(
        id=uuid.uuid4(), course_id=course.id, title="Group project", instructions="Test approval workflow",
        due_date=datetime.now(timezone.utc) + timedelta(days=30), is_published=True,
        is_group_assignment=True, assignment_type="GROUP", group_max_size=4,
        group_formation_deadline=datetime.now(timezone.utc) + timedelta(days=7),
    )
    group = StudentGroup(
        id=uuid.uuid4(), assignment_id=assignment.id, group_name="Approval Team", join_code=suffix[:6].upper(),
        leader_student_id=leader.id, is_finalized=False,
    )
    session.add_all([leader, requester])
    await session.flush()
    session.add_all([course, assignment, group])
    session.add_all([
        CourseEnrollment(course_id=course.id, user_id=leader.id, contextual_role="STUDENT", enrollment_status="ACTIVE"),
        CourseEnrollment(course_id=course.id, user_id=requester.id, contextual_role="STUDENT", enrollment_status="ACTIVE"),
        GroupMember(group_id=group.id, student_id=leader.id, role="LEADER"),
    ])
    await session.flush()

    service = GroupService(session)
    request = await service.join_group_by_code(assignment.id, requester, group.join_code)
    assert request.status == "PENDING"
    memberships_before = await session.scalars(select(GroupMember).where(
        GroupMember.group_id == group.id, GroupMember.student_id == requester.id,
    ))
    assert memberships_before.first() is None

    duplicate = await service.join_group_by_code(assignment.id, requester, group.join_code)
    assert duplicate.id == request.id
    withdrawn = await service.withdraw_group_join_request(request.id, requester)
    assert withdrawn.status == "WITHDRAWN"
    request = await service.join_group_by_code(assignment.id, requester, group.join_code)
    assert request.id != duplicate.id

    leader_notices = list((await session.scalars(select(UserNotification).where(
        UserNotification.recipient_id == leader.id,
    ))).all())
    assert len(leader_notices) == 2
    assert all(row.event_type == "GROUP_JOIN_REQUESTED" for row in leader_notices)

    decided = await service.decide_group_join_request(request.id, leader, approved=True)
    assert decided.status == "ACCEPTED"
    memberships_after = list((await session.scalars(select(GroupMember).where(
        GroupMember.group_id == group.id, GroupMember.student_id == requester.id,
    ))).all())
    assert len(memberships_after) == 1
    requester_notices = list((await session.scalars(select(UserNotification).where(
        UserNotification.recipient_id == requester.id,
        UserNotification.event_type == "GROUP_JOIN_DECIDED",
    ))).all())
    assert len(requester_notices) == 1


@pytest.mark.asyncio
async def test_instructor_manages_group_roster_and_majority_vote_confirms_leader(group_session):
    session = group_session
    suffix = uuid.uuid4().hex[:10]
    instructor = User(id=uuid.uuid4(), email=f"teacher-{suffix}@example.test", full_name="Instructor", password_hash="test-only", system_role="USER")
    students = [User(id=uuid.uuid4(), email=f"member-{i}-{suffix}@example.test", full_name=f"Member {i}", password_hash="test-only", system_role="USER") for i in range(4)]
    course = Course(
        id=uuid.uuid4(), course_code=f"GM{suffix.upper()}", section_code="01", name="Group Management Test",
        semester="HK2-2026", credits=3, start_date=date.today(), end_date=date.today() + timedelta(days=90),
        status="PUBLISHED", created_by=instructor.id,
    )
    assignment = Assignment(
        id=uuid.uuid4(), course_id=course.id, title="Managed project", instructions="Instructor managed roster",
        due_date=datetime.now(timezone.utc) + timedelta(days=30), is_published=True,
        is_group_assignment=True, assignment_type="GROUP", group_min_size=2, group_max_size=4,
    )
    session.add_all([instructor, *students])
    await session.flush()
    session.add_all([course, assignment])
    session.add(CourseEnrollment(course_id=course.id, user_id=instructor.id, contextual_role="INSTRUCTOR", enrollment_status="ACTIVE"))
    session.add_all(CourseEnrollment(course_id=course.id, user_id=student.id, contextual_role="STUDENT", enrollment_status="ACTIVE") for student in students)
    await session.flush()

    service = GroupService(session)
    group = await service.create_group(assignment.id, instructor, None, [student.id for student in students])
    assert group.group_name == "Nhóm 1"
    assert len(group.members) == 4
    candidate = students[0]
    nomination = await service.nominate_leader(group.id, candidate, candidate.id)
    await service.vote_for_leader(group.id, nomination.id, students[1])

    with pytest.raises(HTTPException) as duplicate_vote:
        await service.vote_for_leader(group.id, nomination.id, students[1])
    assert duplicate_vote.value.status_code == 409

    await service.vote_for_leader(group.id, nomination.id, students[2])
    result = await service.vote_for_leader(group.id, nomination.id, students[3])
    assert result["unresolved"] is False
    assert str(result["confirmed_leader_id"]) == str(candidate.id)
    assert (await service.get_group(group.id)).leader_student_id == candidate.id
    votes = list((await session.scalars(select(GroupLeaderVote).where(GroupLeaderVote.group_id == group.id))).all())
    assert len(votes) == 3
    audit = list((await session.scalars(select(GroupManagementAudit).where(GroupManagementAudit.group_id == group.id))).all())
    assert {row.action for row in audit} >= {"GROUP_CREATED", "LEADER_NOMINATED", "LEADER_VOTED", "LEADER_CONFIRMED"}


@pytest.mark.asyncio
async def test_milestone_metadata_updates_keep_ids_and_submission_history(group_session):
    session = group_session
    suffix = uuid.uuid4().hex[:10]
    instructor = User(id=uuid.uuid4(), email=f"milestone-teacher-{suffix}@example.test", full_name="Milestone Instructor", password_hash="test-only", system_role="USER")
    student = User(id=uuid.uuid4(), email=f"milestone-student-{suffix}@example.test", full_name="Milestone Student", password_hash="test-only", system_role="USER")
    course = Course(
        id=uuid.uuid4(), course_code=f"MS{suffix.upper()}", section_code="01", name="Milestone Test",
        semester="HK2-2026", credits=3, start_date=date.today(), end_date=date.today() + timedelta(days=90),
        status="PUBLISHED", created_by=instructor.id,
    )
    assignment = Assignment(
        id=uuid.uuid4(), course_id=course.id, title="Phased project", instructions="Submit stages",
        due_date=datetime.now(timezone.utc) + timedelta(days=30), is_published=True,
    )
    session.add_all([instructor, student])
    await session.flush()
    session.add_all([course, assignment])
    session.add_all([
        CourseEnrollment(course_id=course.id, user_id=instructor.id, contextual_role="INSTRUCTOR", enrollment_status="ACTIVE"),
        CourseEnrollment(course_id=course.id, user_id=student.id, contextual_role="STUDENT", enrollment_status="ACTIVE"),
    ])
    await session.flush()

    due = datetime.now(timezone.utc) + timedelta(days=3)
    service = AssignmentAuthoringService(session)
    milestones = await service.create_milestones(assignment.id, instructor, MilestonesBatchCreateRequest(milestones=[
        MilestoneCreateSchema(title="Đề cương", note="Mô tả mục tiêu", guide_artifact_key="guide://outline.pdf", weight_percent=100, due_date=due, grade_category="ASSIGNMENT"),
        MilestoneCreateSchema(title="Bản cuối", weight_percent=0, due_date=due + timedelta(days=7), is_graded=False),
    ]))
    first_id, second_id = [row.id for row in milestones]
    assert milestones[0].guide_artifact_key == "guide://outline.pdf"
    assert milestones[0].grade_category == "ASSIGNMENT"
    assert milestones[1].is_graded is False

    updated = await service.create_milestones(assignment.id, instructor, MilestonesBatchCreateRequest(milestones=[
        MilestoneCreateSchema(id=first_id, title="Đề cương cập nhật", note="Giữ history", guide_artifact_key="guide://updated.pdf", weight_percent=100, due_date=due, grade_category="MIDTERM"),
        MilestoneCreateSchema(id=second_id, title="Bản cuối", weight_percent=0, due_date=due + timedelta(days=7), is_graded=False),
    ]))
    assert [row.id for row in updated] == [first_id, second_id]
    assert updated[0].title == "Đề cương cập nhật"

    session.add(AssignmentSubmission(
        id=uuid.uuid4(), assignment_id=assignment.id, user_id=student.id, milestone_id=first_id,
        version=1, self_contribution_pct=100, is_pledge_signed=True,
    ))
    await session.flush()
    with pytest.raises(InvalidMilestoneDatesException):
        await service.create_milestones(assignment.id, instructor, MilestonesBatchCreateRequest(milestones=[
            MilestoneCreateSchema(title="Thay thế", weight_percent=100, due_date=due),
        ]))
    preserved = await session.get(AssignmentMilestone, first_id)
    assert preserved is not None
    assert preserved.title == "Đề cương cập nhật"
