# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""PostgreSQL-backed group request approval flow and notification evidence."""

from datetime import date, datetime, timedelta, timezone
import os
import uuid

import pytest
import pytest_asyncio
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.modules.assessment.group_service import GroupService
from app.modules.assessment.models import Assignment, GroupMember, StudentGroup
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

    leader_notices = list((await session.scalars(select(UserNotification).where(
        UserNotification.recipient_id == leader.id,
    ))).all())
    assert len(leader_notices) == 1
    assert leader_notices[0].event_type == "GROUP_JOIN_REQUESTED"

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

