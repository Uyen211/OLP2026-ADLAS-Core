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

"""PostgreSQL-backed recipient privacy, idempotency, read state, and dashboard tests."""

import os
import uuid
from datetime import date, datetime, timedelta, timezone

from httpx import ASGITransport, AsyncClient
import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.core.database import get_db
from app.main import app
from app.modules.course.models import Course, CourseEnrollment
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.assessment.models import Assignment
from app.modules.system.models import OutboxEvent, User
from app.modules.system.notification_dispatcher import dispatch_pending_notifications, enqueue_deadline_notifications


@pytest_asyncio.fixture
async def notification_client():
    url = os.environ.get("DATABASE_URL")
    if not url:
        pytest.skip("DATABASE_URL is not configured for PostgreSQL integration tests")
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    engine = create_async_engine(url, pool_pre_ping=True)
    connection = await engine.connect()
    transaction = await connection.begin()
    session = AsyncSession(bind=connection, expire_on_commit=False, join_transaction_mode="create_savepoint")
    active_user: list[User] = []

    async def _get_db():
        yield session
        await session.flush()

    async def _get_user():
        return CurrentUser(user=active_user[0], token="notification-integration-test")

    saved = app.dependency_overrides.copy()
    app.dependency_overrides[get_db] = _get_db
    app.dependency_overrides[get_current_user] = _get_user
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as client:
        try:
            yield client, session, active_user
        finally:
            app.dependency_overrides.clear()
            app.dependency_overrides.update(saved)
            await session.close()
            await transaction.rollback()
            await connection.close()
            await engine.dispose()


@pytest.mark.asyncio
async def test_group_outbox_notification_is_idempotent_private_and_readable(notification_client):
    client, db, active_user = notification_client
    suffix = uuid.uuid4().hex[:10]
    teacher = User(email=f"notice-teacher-{suffix}@example.test", full_name="Teacher", password_hash="test", system_role="USER")
    student = User(email=f"notice-student-{suffix}@example.test", full_name="Student", password_hash="test", system_role="USER")
    other = User(email=f"notice-other-{suffix}@example.test", full_name="Other", password_hash="test", system_role="USER")
    db.add_all([teacher, student, other])
    await db.flush()
    course_id, assignment_id, submission_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    now = datetime.now(timezone.utc)
    course = Course(
        id=course_id, course_code=f"NT{suffix[:6]}", section_code=suffix[:6], name="Notification test course",
        semester="2026-2", credits=3, start_date=date.today(), end_date=date.today() + timedelta(days=10),
        created_by=teacher.id, status="PUBLISHED",
    )
    db.add(course)
    db.add_all([
        CourseEnrollment(course_id=course_id, user_id=teacher.id, contextual_role="INSTRUCTOR", enrollment_status="ACTIVE"),
        CourseEnrollment(course_id=course_id, user_id=student.id, contextual_role="STUDENT", enrollment_status="ACTIVE"),
        CourseEnrollment(course_id=course_id, user_id=other.id, contextual_role="STUDENT", enrollment_status="ACTIVE"),
    ])
    assignment = Assignment(
        id=assignment_id, course_id=course_id, title="Group report", instructions="Submit a report.",
        due_date=now + timedelta(hours=12), until_date=now + timedelta(days=7), is_published=True,
        is_viva_required=False,
    )
    db.add(assignment)
    event = OutboxEvent(
        event_type="assessment.group_submission_created", aggregate_type="AssignmentSubmission",
        aggregate_id=submission_id,
        payload={
            "course_id": str(course_id), "assignment_id": str(assignment_id),
            "submission_id": str(submission_id), "title": "Group report", "version": 1,
            "recipient_ids": [str(student.id)],
            "private_transcript": "must never be copied into the notification",
        }, status="PENDING",
    )
    db.add(event)
    await db.flush()

    assert await enqueue_deadline_notifications(db, now=now, course_ids={course_id}) == 2
    assert await enqueue_deadline_notifications(db, now=now, course_ids={course_id}) == 0
    assert await dispatch_pending_notifications(db) == 3
    assert await dispatch_pending_notifications(db) == 0

    active_user.append(student)
    feed = (await client.get("/api/v1/notifications")).json()
    assert feed["unread_count"] == 2
    assert len(feed["items"]) == 2
    notification = next(item for item in feed["items"] if item["event_type"] == "assessment.group_submission_created")
    due_notification = next(item for item in feed["items"] if item["event_type"] == "assessment.assignment_due_soon")
    assert notification["target_url"] == f"/courses/{course_id}/assignments/{assignment_id}"
    assert "transcript" not in notification["body"].lower()
    assert "payload" not in notification

    tasks = (await client.get("/api/v1/dashboard/tasks")).json()
    assert tasks["role"] == "STUDENT"
    assert any(item["id"] == f"assignment:{assignment_id}" and item["state"] == "UPCOMING" for item in tasks["items"])

    read = await client.patch(f"/api/v1/notifications/{notification['id']}/read")
    assert read.status_code == 200
    assert read.json()["read_at"] is not None
    await client.patch(f"/api/v1/notifications/{due_notification['id']}/read")
    assert (await client.get("/api/v1/notifications?unread_only=true")).json()["unread_count"] == 0

    active_user[0] = other
    other_feed = (await client.get("/api/v1/notifications")).json()["items"]
    assert len(other_feed) == 1
    assert other_feed[0]["event_type"] == "assessment.assignment_due_soon"
    assert not any(item["event_type"] == "assessment.group_submission_created" for item in other_feed)
    assert (await client.patch(f"/api/v1/notifications/{notification['id']}/read")).status_code == 404

    active_user[0] = teacher
    instructor_tasks = (await client.get("/api/v1/dashboard/tasks")).json()
    assert instructor_tasks["role"] == "INSTRUCTOR"
