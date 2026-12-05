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

"""Real PostgreSQL end-to-end flow: Course -> Assignment(weight) -> SpeedGrader -> Gradebook -> MyGrades -> Reporting."""

import os
import uuid
from datetime import datetime, timedelta, timezone

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from sqlalchemy.pool import NullPool
from app.core.database import engine as app_engine, get_db
from app.main import app
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.system.models import User


@pytest_asyncio.fixture
async def real_pg_client():
    url = os.environ.get("DATABASE_URL")
    if not url:
        pytest.skip("DATABASE_URL is not configured")
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    app_engine.sync_engine.dispose(close=False)
    engine = create_async_engine(url, poolclass=NullPool)
    connection = await engine.connect()
    transaction = await connection.begin()
    session = AsyncSession(bind=connection, expire_on_commit=False, join_transaction_mode="create_savepoint")
    active_user: list[User] = []

    async def _get_db():
        yield session
        await session.flush()

    async def _get_user():
        return CurrentUser(user=active_user[0], token="real-pg-e2e-test")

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
async def test_real_course_assignment_weight_speedgrader_gradebook_mygrades_reporting(real_pg_client):
    client, db, active = real_pg_client
    course_id, instructor_id, student_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    suffix = course_id.hex[:8]
    for uid, email, name, role in (
        (instructor_id, f"real-inst-{suffix}@test.local", "Real Instructor", "ADMIN"),
        (student_id, f"real-stu-{suffix}@test.local", "Real Student", "USER"),
    ):
        await db.execute(
            text("INSERT INTO identity.users (id, email, full_name, password_hash, system_role) VALUES (:id, :e, :n, 'x', :r)"),
            {"id": uid, "e": email, "n": name, "r": role},
        )
    await db.execute(
        text(
            "INSERT INTO course.courses (id, course_code, section_code, name, semester, credits, start_date, end_date, created_by, status) "
            "VALUES (:id, 'REALE2E', :sec, 'Real E2E Course', '2026-1', 3, CURRENT_DATE, CURRENT_DATE + 30, :inst, 'PUBLISHED')"
        ),
        {"id": course_id, "sec": suffix, "inst": instructor_id},
    )
    await db.execute(
        text(
            "INSERT INTO course.course_enrollments (course_id, user_id, contextual_role) "
            "VALUES (:c, :i, 'INSTRUCTOR'), (:c, :s, 'STUDENT')"
        ),
        {"c": course_id, "i": instructor_id, "s": student_id},
    )

    inst_user = User(id=instructor_id, email=f"real-inst-{suffix}@test.local", full_name="Real Instructor", password_hash="x", system_role="ADMIN")
    stu_user = User(id=student_id, email=f"real-stu-{suffix}@test.local", full_name="Real Student", password_hash="x", system_role="USER")
    active.append(inst_user)

    # 1. Configure category weights (10/30/20/40) via real API (midterm & final have NO columns yet!)
    gb_res = await client.get(f"/api/v1/gradebook/courses/{course_id}")
    assert gb_res.status_code == 200, gb_res.text
    gb_data = gb_res.json()
    cat_weights = {"assignments": "30", "attendance": "10", "midterm": "20", "final": "40"}
    cat_order = {"assignments": 1, "attendance": 2, "midterm": 3, "final": 4}
    struct_res = await client.put(
        f"/api/v1/gradebook/courses/{course_id}/structure",
        json={
            "expected_version": gb_data["structure_version"],
            "categories": [
                {
                    "category_key": c["category_key"],
                    "display_order": cat_order[c["category_key"]],
                    "weight_percent": cat_weights[c["category_key"]],
                    "is_active": True,
                    "version": c["version"],
                }
                for c in gb_data["categories"]
            ],
            "groups": [
                {
                    "id": g["id"],
                    "group_name": g["group_name"],
                    "category_scope": g["category_scope"],
                    "weight_percent": g["weight_percent"],
                    "distribution_mode": g["distribution_mode"],
                    "drop_lowest_count": g["drop_lowest_count"],
                    "is_hurdle": g["is_hurdle"],
                    "hurdle_min_score": g["hurdle_min_score"],
                    "is_active": g["is_active"],
                    "version": g["version"],
                }
                for g in gb_data["groups"]
            ],
        },
    )
    assert struct_res.status_code == 200, struct_res.text

    # 2. Instructor creates & publishes Assignment 1 (30%) and Assignment 2 (70%) via real API
    due = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    a1 = await client.post(
        f"/api/v1/assessments/courses/{course_id}/assignments",
        json={"title": "Bai tap 1", "instructions": "Lam bai 1", "grade_category": "ASSIGNMENT", "weight_percent": 30, "due_date": due, "publish": True},
    )
    assert a1.status_code == 201, a1.text
    a1_id = a1.json()["id"]

    a2 = await client.post(
        f"/api/v1/assessments/courses/{course_id}/assignments",
        json={"title": "Bai tap 2", "instructions": "Lam bai 2", "grade_category": "ASSIGNMENT", "weight_percent": 70, "due_date": due, "publish": True},
    )
    assert a2.status_code == 201, a2.text

    # Verify Gradebook group automatically switched to CUSTOM and reflects 30% / 70%
    gb_after_asn = (await client.get(f"/api/v1/gradebook/courses/{course_id}")).json()
    assign_group = next(g for g in gb_after_asn["groups"] if g["category_scope"] == "assignments")
    assert assign_group["distribution_mode"] == "CUSTOM"
    assert float(assign_group["allocated_percent"]) == 100.0

    # 3. Student signs integrity pledge & submits Assignment 1 with 0% AI (no description!)
    active[0] = stu_user
    pledge = await client.post(
        f"/api/v1/assessments/assignments/{a1_id}/integrity-pledge",
        json={"accepted": True, "self_contribution_pct": 100, "tools_used": [], "usage_description": ""},
    )
    assert pledge.status_code == 201, pledge.text

    sub = await client.post(
        f"/api/v1/assessments/assignments/{a1_id}/submissions",
        json={
            "project_title": "Bai nop hop le 0% AI",
            "artifacts": [{"artifact_type": "LINK", "url": "https://example.com/demo"}],
            "ai_disclosure": {"self_contribution_pct": 100, "tools_used": [], "usage_description": ""},
            "is_pledge_signed": True,
        },
    )
    assert sub.status_code == 201, sub.text
    sub_id = sub.json()["id"]

    # 4. Instructor grades Assignment 1 (score = 8.5) in SpeedGrader while midterm/final have NO columns
    active[0] = inst_user
    graded = await client.post(
        f"/api/v1/assessments/submissions/{sub_id}/grade",
        json={"score": 8.5, "feedback": "Tot", "rubric_scores": {}},
    )
    assert graded.status_code == 200, graded.text

    # 5. Instructor Gradebook MUST show assignments = 8.5 (NOT None!)
    gb_final = (await client.get(f"/api/v1/gradebook/courses/{course_id}")).json()
    stu_row = next(s for s in gb_final["students"] if s["user_id"] == str(student_id))
    assert float(stu_row["category_scores"]["assignments"]) == 2.55

    # 6. Student MyGrades MUST show Bai tap 1 = 8.5
    active[0] = stu_user
    my_grades = await client.get(f"/api/v1/gradebook/courses/{course_id}/students/me")
    assert my_grades.status_code == 200, my_grades.text
    cols = my_grades.json()["columns"]
    assert any(c["title"] == "Bai tap 1" and float(c["official_score"]) == 8.5 for c in cols)

    # 7. Reporting preview MUST return 200 OK (no 422 crash!)
    active[0] = inst_user
    preview = await client.get(f"/api/v1/analytics/reports/courses/{course_id}/export-preview")
    assert preview.status_code == 200, preview.text


@pytest.mark.asyncio
async def test_multi_milestone_assignment_syncs_columns_to_gradebook(real_pg_client):
    client, db, active = real_pg_client
    course_id, instructor_id = uuid.uuid4(), uuid.uuid4()
    suffix = course_id.hex[:8]
    await db.execute(
        text("INSERT INTO identity.users (id, email, full_name, password_hash, system_role) VALUES (:id, :e, 'Inst', 'x', 'ADMIN')"),
        {"id": instructor_id, "e": f"ms-inst-{suffix}@test.local"},
    )
    await db.execute(
        text(
            "INSERT INTO course.courses (id, course_code, section_code, name, semester, credits, start_date, end_date, created_by, status) "
            "VALUES (:id, 'MSGRADE', :sec, 'Milestone Grade Test', '2026-1', 3, CURRENT_DATE, CURRENT_DATE + 30, :inst, 'PUBLISHED')"
        ),
        {"id": course_id, "sec": suffix, "inst": instructor_id},
    )
    await db.execute(
        text("INSERT INTO course.course_enrollments (course_id, user_id, contextual_role) VALUES (:c, :i, 'INSTRUCTOR')"),
        {"c": course_id, "i": instructor_id},
    )
    active.append(User(id=instructor_id, email=f"ms-inst-{suffix}@test.local", full_name="Inst", password_hash="x", system_role="ADMIN"))

    due = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    asn = await client.post(
        f"/api/v1/assessments/courses/{course_id}/assignments",
        json={"title": "Do an nhieu moc", "instructions": "Huong dan", "submission_schedule_mode": "MILESTONES", "due_date": due, "publish": True},
    )
    assert asn.status_code == 201, asn.text
    asn_id = asn.json()["id"]

    ms = await client.post(
        f"/api/v1/assessments/assignments/{asn_id}/milestones",
        json={
            "milestones": [
                {"title": "Giai doan 1", "due_date": due, "weight_percent": 50, "is_graded": True, "grade_category": "ASSIGNMENT", "sort_order": 1},
                {"title": "Giai doan 2", "due_date": due, "weight_percent": 50, "is_graded": True, "grade_category": "ASSIGNMENT", "sort_order": 2},
            ]
        },
    )
    assert ms.status_code == 201, ms.text

    gb = (await client.get(f"/api/v1/gradebook/courses/{course_id}")).json()
    assign_grp = next(g for g in gb["groups"] if g["category_scope"] == "assignments")
    assert assign_grp["distribution_mode"] == "CUSTOM"
    assert float(assign_grp["allocated_percent"]) == 100.0
    titles = [c["title"] for c in assign_grp["columns"]]
    assert "Do an nhieu moc — Giai doan 1" in titles
    assert "Do an nhieu moc — Giai doan 2" in titles
