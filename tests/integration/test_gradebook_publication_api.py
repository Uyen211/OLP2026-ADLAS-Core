# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Grade publication visibility and emergency unlock API integration tests."""

import os
import uuid

from httpx import ASGITransport, AsyncClient
import pytest
import pytest_asyncio
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.core.database import get_db
from app.main import app
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.system.models import User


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
    assert response.json()["hidden_column_count"] == 1
    assert [column["column_id"] for column in response.json()["columns"]] == [str(column_ids[0])]
    assert response.json()["final_grade_visible"] is False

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
