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

"""PostgreSQL-backed API coverage for calculation snapshots and input digests."""

from contextvars import ContextVar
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
async def grade_calculation_client():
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
        return CurrentUser(user=active_user[0], token="calculation-integration-test")

    saved_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_db] = _get_db
    app.dependency_overrides[get_current_user] = _get_user
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as client:
        try:
            yield client, session, active_user
        finally:
            app.dependency_overrides.clear()
            app.dependency_overrides.update(saved_overrides)
            await session.close()
            await transaction.rollback()
            await connection.close()
            await engine.dispose()


@pytest.mark.asyncio
async def test_breakdown_snapshot_persists_and_detects_changed_inputs(grade_calculation_client):
    client, session, active_user = grade_calculation_client
    course_id, instructor_id, student_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    suffix = course_id.hex[:8]
    for user_id, email, name, role in (
        (instructor_id, f"calc-instructor-{suffix}@example.test", "Calculation Instructor", "ADMIN"),
        (student_id, f"calc-student-{suffix}@example.test", "Calculation Student", "USER"),
    ):
        await session.execute(text("""INSERT INTO identity.users
            (id, email, full_name, password_hash, system_role)
            VALUES (:id, :email, :name, 'test-only', :role)"""),
            {"id": user_id, "email": email, "name": name, "role": role})
    await session.execute(text("""INSERT INTO course.courses
        (id, course_code, section_code, name, semester, credits, start_date, end_date, created_by, status)
        VALUES (:id, 'CALCAPI', :section, 'Calculation API Test', '2026-1', 3,
                CURRENT_DATE, CURRENT_DATE + 14, :instructor, 'PUBLISHED')"""),
        {"id": course_id, "section": suffix, "instructor": instructor_id})
    await session.execute(text("""INSERT INTO course.course_enrollments
        (course_id, user_id, contextual_role) VALUES
        (:course, :instructor, 'INSTRUCTOR'), (:course, :student, 'STUDENT')"""),
        {"course": course_id, "instructor": instructor_id, "student": student_id})
    await session.execute(text("""UPDATE gradebook.course_gradebook_categories
        SET weight_percent = CASE category_key WHEN 'assignments' THEN 100 ELSE 0 END
        WHERE course_id = :course"""), {"course": course_id})
    group_id = (await session.execute(text("""INSERT INTO gradebook.gradebook_groups
        (course_id, group_name, category_scope, weight_percent, drop_lowest_count)
        VALUES (:course, 'Golden group', 'assignments', 100, 1) RETURNING id"""), {"course": course_id})).scalar_one()
    column_ids = []
    for title in ("Submitted", "Late", "Missing"):
        column_ids.append((await session.execute(text("""INSERT INTO gradebook.gradebook_columns
            (course_id, group_id, item_type, title, max_points, is_muted)
            VALUES (:course, :group_id, 'MANUAL', :title, 10, FALSE) RETURNING id"""),
            {"course": course_id, "group_id": group_id, "title": title})).scalar_one())
    for column_id, score in zip(column_ids[:2], (8, 5)):
        await session.execute(text("""INSERT INTO gradebook.grades
            (column_id, user_id, official_score) VALUES (:column, :student, :score)"""),
            {"column": column_id, "student": student_id, "score": score})
    active_user.append(User(id=instructor_id, email=f"calc-instructor-{suffix}@example.test",
                            full_name="Calculation Instructor", password_hash="test-only", system_role="ADMIN"))

    breakdown_url = f"/api/v1/gradebook/courses/{course_id}/students/{student_id}/breakdown"
    breakdown = await client.get(breakdown_url)
    assert breakdown.status_code == 200
    payload = breakdown.json()
    from decimal import Decimal
    assert Decimal(str(payload["total_score_10"])) == Decimal("6.50")
    assert payload["letter_grade"] is None and payload["gpa_4"] is None
    assert payload["is_provisional"] is True
    missing_column = next(item for item in payload["groups"][0]["columns"] if item["column_id"] == str(column_ids[2]))
    assert missing_column["is_missing"] is True
    assert missing_column["is_dropped"] is True
    assert payload["calculation_run_id"] is None

    recalculated = await client.post(f"/api/v1/gradebook/courses/{course_id}/recalculate")
    assert recalculated.status_code == 200
    breakdown = await client.get(breakdown_url)
    assert breakdown.status_code == 200
    persisted = breakdown.json()
    assert persisted["calculation_is_current"] is True
    assert persisted["calculation_run_id"]
    assert persisted["categories"][0]["category_key"] == "assignments"
    assert persisted["input_digest_sha256"] == persisted["current_input_digest_sha256"]
    run_id = uuid.UUID(persisted["calculation_run_id"])
    run_count = await session.scalar(text("SELECT count(*) FROM gradebook.grade_calculation_runs WHERE id = :id"), {"id": run_id})
    component_count = await session.scalar(text("SELECT count(*) FROM gradebook.grade_calculation_components WHERE run_id = :id"), {"id": run_id})
    assert run_count == 1
    assert component_count == 4  # one group row plus three column rows

    await session.execute(text("UPDATE gradebook.grades SET official_score = 9 WHERE column_id = :column AND user_id = :student"),
                          {"column": column_ids[0], "student": student_id})
    stale = (await client.get(breakdown_url)).json()
    assert stale["calculation_is_current"] is False
    assert stale["input_digest_sha256"] != stale["current_input_digest_sha256"]
