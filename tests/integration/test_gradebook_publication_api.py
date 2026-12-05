# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Grade publication visibility and emergency unlock API integration tests."""

import asyncio
from contextvars import ContextVar
import os
import uuid

from httpx import ASGITransport, AsyncClient
import pytest
import pytest_asyncio
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.database import get_db
from app.main import app
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.system.models import User
from dotenv import load_dotenv


@pytest_asyncio.fixture
async def publication_client():
    url = os.environ.get("DATABASE_URL")
    if not url:
        pytest.skip("DATABASE_URL is not configured for PostgreSQL integration tests")
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    engine = create_async_engine(url, pool_pre_ping=True)
    connection = await engine.connect()
    outer_tx = await connection.begin()
    session = AsyncSession(
        bind=connection, expire_on_commit=False, join_transaction_mode="create_savepoint",
    )
    active_user: list[User] = []

    async def _get_db():
        yield session
        await session.flush()

    async def _get_user():
        return CurrentUser(user=active_user[0], token="integration-test-token")

    app.dependency_overrides[get_db] = _get_db
    app.dependency_overrides[get_current_user] = _get_user
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        try:
            yield client, session, active_user
        finally:
            app.dependency_overrides.clear()
            await session.close()
            await outer_tx.rollback()
            await connection.close()
            await engine.dispose()


@pytest.mark.asyncio
async def test_publish_student_visibility_rbac_and_emergency_unlock(publication_client):
    client, session, active_user = publication_client
    course_id, instructor_id, student_id, outsider_id, second_admin_id = [uuid.uuid4() for _ in range(5)]
    suffix = course_id.hex[:8]
    users = [
        (instructor_id, f"instructor-{suffix}@example.test", "Instructor", "ADMIN"),
        (student_id, f"student-{suffix}@example.test", "Student", "USER"),
        (outsider_id, f"outsider-{suffix}@example.test", "Outsider", "USER"),
        (second_admin_id, f"admin-{suffix}@example.test", "Second Admin", "ADMIN"),
    ]
    for user_id, email, name, system_role in users:
        await session.execute(text("""INSERT INTO identity.users (id, email, full_name, password_hash, system_role)
                                       VALUES (:id, :email, :name, 'test-only', :role)"""),
                              {"id": user_id, "email": email, "name": name, "role": system_role})
    await session.execute(text("""INSERT INTO course.courses
        (id, course_code, section_code, name, semester, credits, start_date, end_date, created_by, status)
        VALUES (:id, 'PUBTEST', :section, 'Publication API Test', '2026-1', 3,
                CURRENT_DATE, CURRENT_DATE + 14, :instructor, 'PUBLISHED')"""),
        {"id": course_id, "section": suffix, "instructor": instructor_id})
    await session.execute(text("""INSERT INTO course.course_enrollments (course_id, user_id, contextual_role)
                                  VALUES (:course, :instructor, 'INSTRUCTOR'), (:course, :student, 'STUDENT')"""),
                          {"course": course_id, "instructor": instructor_id, "student": student_id})
    group_id = (await session.execute(text("""INSERT INTO gradebook.gradebook_groups
        (course_id, group_name, weight_percent) VALUES (:course, 'Quá trình', 100) RETURNING id"""),
        {"course": course_id})).scalar_one()
    column_ids = []
    for title in ("Bài giữa kỳ", "Bài cuối kỳ"):
        column_ids.append((await session.execute(text("""INSERT INTO gradebook.gradebook_columns
            (course_id, group_id, item_type, title, max_points, is_muted)
            VALUES (:course, :group_id, 'MANUAL', :title, 10, TRUE) RETURNING id"""),
            {"course": course_id, "group_id": group_id, "title": title})).scalar_one())
    for column_id, score in zip(column_ids, (8, 9)):
        await session.execute(text("""INSERT INTO gradebook.grades (column_id, user_id, official_score)
                                      VALUES (:column_id, :student_id, :score)"""),
                              {"column_id": column_id, "student_id": student_id, "score": score})
    await session.execute(text("INSERT INTO gradebook.course_gradebook_locks (course_id, is_locked) VALUES (:course, FALSE)"),
                          {"course": course_id})
    active_user.append(User(id=instructor_id, email=users[0][1], full_name="Instructor", password_hash="test-only", system_role="ADMIN"))

    response = await client.get(f"/api/v1/gradebook/courses/{course_id}/publication-status")
    assert response.status_code == 200
    assert len(response.json()["columns"]) == 2
    first_version = response.json()["columns"][0]["version"]
    response = await client.post(
        f"/api/v1/gradebook/courses/{course_id}/columns/{column_ids[0]}/post",
        json={"expected_version": first_version, "notify_students": False},
    )
    assert response.status_code == 200 and response.json()["is_muted"] is False

    active_user[0] = User(id=student_id, email=users[1][1], full_name="Student", password_hash="test-only", system_role="USER")
    response = await client.get(f"/api/v1/gradebook/courses/{course_id}/students/me")
    assert response.status_code == 200
    assert response.json()["hidden_column_count"] == 0
    assert {column["column_id"] for column in response.json()["columns"]} == {str(column_ids[0]), str(column_ids[1])}
    assert isinstance(response.json()["final_grade_visible"], bool)

    active_user[0] = User(id=outsider_id, email=users[2][1], full_name="Outsider", password_hash="test-only", system_role="USER")
    response = await client.get(f"/api/v1/gradebook/courses/{course_id}/publication-status")
    assert response.status_code == 403
    response = await client.get("/api/v1/gradebook/unlock-requests")
    assert response.status_code == 403

    await session.execute(text("UPDATE gradebook.course_gradebook_locks SET is_locked = TRUE WHERE course_id = :course"),
                          {"course": course_id})
    active_user[0] = User(id=instructor_id, email=users[0][1], full_name="Instructor", password_hash="test-only", system_role="ADMIN")
    response = await client.post(f"/api/v1/gradebook/courses/{course_id}/unlock-requests", json={
        "reference_code": f"DEC-{suffix}",
        "request_reason": "Điều chỉnh theo quyết định học vụ đã được ghi nhận trong hồ sơ chính thức.",
    })
    assert response.status_code == 201
    request_id = response.json()["id"]

    response = await client.post(f"/api/v1/gradebook/unlock-requests/{request_id}/decision", json={
        "decision": "APPROVE", "decision_reason": "Tôi tự duyệt yêu cầu của chính mình theo quyết định."})
    assert response.status_code == 403

    active_user[0] = User(id=second_admin_id, email=users[3][1], full_name="Second Admin", password_hash="test-only", system_role="ADMIN")
    response = await client.post(f"/api/v1/gradebook/unlock-requests/{request_id}/decision", json={
        "decision": "APPROVE", "decision_reason": "Đã xác minh công văn và chấp thuận mở khóa có thời hạn 24 giờ."})
    assert response.status_code == 200
    assert response.json()["status"] == "APPROVED"
    lock_state = (await session.execute(text("SELECT is_locked, unlock_expires_at FROM gradebook.course_gradebook_locks WHERE course_id = :course"),
                                        {"course": course_id})).one()
    assert lock_state.is_locked is False and lock_state.unlock_expires_at is not None


@pytest.mark.asyncio
async def test_unlock_request_races_with_admin_decision_without_deadlock():
    """Concurrent public API writes must follow the same course lock order."""
    env_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))
    load_dotenv(env_path)
    url = os.environ.get("DATABASE_URL")
    if not url:
        pytest.skip("DATABASE_URL is not configured for PostgreSQL integration tests")
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)

    engine = create_async_engine(url, pool_pre_ping=True, pool_size=4)
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    course_id, instructor_id, admin_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    suffix = course_id.hex[:8]
    instructor = User(id=instructor_id, email=f"instructor-{suffix}@example.test", full_name="Instructor",
                      password_hash="test-only", system_role="USER")
    admin = User(id=admin_id, email=f"admin-{suffix}@example.test", full_name="Admin",
                 password_hash="test-only", system_role="ADMIN")
    actor_context: ContextVar[User] = ContextVar("gradebook_unlock_race_actor")
    saved_overrides = app.dependency_overrides.copy()

    async def _get_db():
        async with sessions() as session:
            yield session

    async def _get_user():
        return CurrentUser(user=actor_context.get(), token="integration-test-token")

    try:
        async with engine.begin() as connection:
            await connection.execute(text("""INSERT INTO identity.users
                (id, email, full_name, password_hash, system_role)
                VALUES (:id, :email, :name, 'test-only', :role)"""), [
                {"id": instructor_id, "email": instructor.email, "name": "Instructor", "role": "USER"},
                {"id": admin_id, "email": admin.email, "name": "Admin", "role": "ADMIN"},
            ])
            await connection.execute(text("""INSERT INTO course.courses
                (id, course_code, section_code, name, semester, credits, start_date, end_date, created_by, status)
                VALUES (:id, 'UNLOCKRACE', :section, 'Unlock Race Test', '2026-1', 3,
                        CURRENT_DATE, CURRENT_DATE + 14, :instructor, 'PUBLISHED')"""),
                {"id": course_id, "section": suffix, "instructor": instructor_id})
            await connection.execute(text("""INSERT INTO course.course_enrollments
                (course_id, user_id, contextual_role)
                VALUES (:course, :instructor, 'INSTRUCTOR')"""),
                {"course": course_id, "instructor": instructor_id})
            await connection.execute(text("""INSERT INTO gradebook.course_gradebook_locks
                (course_id, is_locked) VALUES (:course, TRUE)"""), {"course": course_id})

        app.dependency_overrides[get_db] = _get_db
        app.dependency_overrides[get_current_user] = _get_user
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://testserver") as client:
            for attempt in range(3):
                async with engine.begin() as connection:
                    request_id = (await connection.execute(text("""INSERT INTO gradebook.gradebook_unlock_requests
                        (course_id, requester_id, reference_code, request_reason, status, expires_at)
                        VALUES (:course, :requester, :reference, 'Race test decision reason is sufficiently detailed.',
                                'PENDING', NOW() + INTERVAL '7 days') RETURNING id"""), {
                        "course": course_id, "requester": instructor_id, "reference": f"RACE-{suffix}-{attempt}",
                    })).scalar_one()

                async def request_again():
                    token = actor_context.set(instructor)
                    try:
                        return await client.post(f"/api/v1/gradebook/courses/{course_id}/unlock-requests", json={
                            "reference_code": f"DUP-{suffix}-{attempt}",
                            "request_reason": "Concurrent duplicate request used to verify transaction lock ordering.",
                        })
                    finally:
                        actor_context.reset(token)

                async def decide():
                    token = actor_context.set(admin)
                    try:
                        return await client.post(f"/api/v1/gradebook/unlock-requests/{request_id}/decision", json={
                            "decision": "APPROVE",
                            "decision_reason": "Concurrent integration decision by a different administrator.",
                        })
                    finally:
                        actor_context.reset(token)

                duplicate_response, decision_response = await asyncio.wait_for(
                    asyncio.gather(request_again(), decide()), timeout=15,
                )
                assert decision_response.status_code == 200, decision_response.text
                assert duplicate_response.status_code == 409, duplicate_response.text
                async with engine.connect() as connection:
                    pending_count = (await connection.execute(text("""SELECT count(*) FROM gradebook.gradebook_unlock_requests
                        WHERE course_id = :course AND status = 'PENDING'"""), {"course": course_id})).scalar_one()
                assert pending_count == 0
                if attempt < 2:
                    async with engine.begin() as connection:
                        await connection.execute(text("""UPDATE gradebook.course_gradebook_locks
                            SET is_locked = TRUE, unlock_expires_at = NULL WHERE course_id = :course"""),
                            {"course": course_id})
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(saved_overrides)
        async with engine.begin() as connection:
            await connection.execute(text("ALTER TABLE gradebook.grade_audit_logs DISABLE TRIGGER trg_grade_audit_logs_immutable"))
            await connection.execute(text("DELETE FROM gradebook.grade_audit_logs WHERE course_id = :course"),
                                     {"course": course_id})
            await connection.execute(text("""DELETE FROM system.outbox_events WHERE aggregate_id IN
                (SELECT id FROM gradebook.gradebook_unlock_requests WHERE course_id = :course)
                OR aggregate_id = :course"""), {"course": course_id})
            await connection.execute(text("DELETE FROM gradebook.gradebook_unlock_requests WHERE course_id = :course"),
                                     {"course": course_id})
            await connection.execute(text("DELETE FROM gradebook.course_gradebook_locks WHERE course_id = :course"),
                                     {"course": course_id})
            await connection.execute(text("DELETE FROM course.course_enrollments WHERE course_id = :course"),
                                     {"course": course_id})
            await connection.execute(text("DELETE FROM course.courses WHERE id = :course"), {"course": course_id})
            await connection.execute(text("DELETE FROM identity.users WHERE id IN (:instructor, :admin)"),
                                     {"instructor": instructor_id, "admin": admin_id})
            await connection.execute(text("ALTER TABLE gradebook.grade_audit_logs ENABLE TRIGGER trg_grade_audit_logs_immutable"))
        await engine.dispose()
