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

"""Exercise Heatmap's real cross-module reads and persisted snapshot on migrated PostgreSQL."""

import json
import os
from datetime import UTC, datetime
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.core.database import get_db
from app.core.security import create_access_token
from app.main import app


async def seed_heatmap(session):
    keys = ("course", "lo", "second_lo", "teacher", "first", "second", "module", "material",
            "checkpoint", "quiz", "first_submission", "second_submission", "first_question",
            "repeat_question", "second_question", "week_two_quiz", "third_submission",
            "third_question", "green_question")
    ids = {key: uuid4() for key in keys}

    async def insert(sql, **params):
        await session.execute(text(sql), ids | params)

    for key in ("teacher", "first", "second"):
        await insert("""
            INSERT INTO identity.users (id, email, full_name, password_hash)
            VALUES (:person, :email, :name, 'fixture-only')
        """, person=ids[key], email=f"heatmap-{ids[key]}@example.test", name=key)
    await insert("""
        INSERT INTO course.courses
            (id, course_code, section_code, name, semester, credits, start_date, end_date, created_by)
        VALUES (:course, :code, '01', 'Heatmap', 'test', 3, '2026-11-01', '2026-12-01', :teacher)
    """, code=ids["course"].hex[:16])
    await insert("""
        INSERT INTO course.course_enrollments (course_id, user_id, contextual_role)
        VALUES (:course, :teacher, 'INSTRUCTOR'), (:course, :first, 'STUDENT'), (:course, :second, 'STUDENT')
    """)
    await insert("""
        INSERT INTO course.learning_objectives (id, course_id, code, description)
        VALUES (:lo, :course, 'LO-01', 'Frozen objective'), (:second_lo, :course, 'LO-02', 'Second objective')
    """)
    await insert("""
        INSERT INTO learning.modules (id, course_id, title, order_index, is_published)
        VALUES (:module, :course, 'Week 1', 1, TRUE)
    """)
    await insert("""
        INSERT INTO learning.learning_materials (id, module_id, lo_id, title, material_type, is_published)
        VALUES (:material, :module, :lo, 'Heatmap material', 'VIDEO', TRUE)
    """)
    await insert("""
        INSERT INTO learning.material_checkpoints
            (id, material_id, question_text, expected_concept, correct_option, stop_time_seconds)
        VALUES (:checkpoint, :material, 'Checkpoint question', 'Checkpoint concept', 'A', 10)
    """)
    await insert("""
        INSERT INTO learning.student_checkpoint_attempts
            (user_id, checkpoint_id, selected_option, is_correct, attempt_count)
        VALUES (:first, :checkpoint, 'B', FALSE, 2)
    """)
    await insert("""
        INSERT INTO learning.socratic_sessions (user_id, material_id, section_index, source_revision,
            mode, prompt_snapshot, state, confidence_level, closed_at)
        VALUES (:second, :material, 1, 'fixture', 'SELECTED_TEXT', '{}', 'CLOSED', 'GUESSING', NOW())
    """)
    await insert("""
        INSERT INTO examination.quizzes (id, course_id, title, available_from, available_until, status)
        VALUES (:quiz, :course, 'Week one quiz', '2026-11-01', '2026-11-20', 'PUBLISHED'),
               (:week_two_quiz, :course, 'Week two quiz', '2026-11-08', '2026-11-20', 'PUBLISHED')
    """)
    for student, quiz, submission, day, score, answers in (
        ("first", "quiz", "first_submission", "2026-11-02", 10, {
            str(ids["first_question"]): "A", str(ids["repeat_question"]): "A", str(ids["green_question"]): "A",
        }),
        ("second", "week_two_quiz", "second_submission", "2026-11-09", 0, {str(ids["second_question"]): "B"}),
        ("first", "week_two_quiz", "third_submission", "2026-11-09", 0, {str(ids["third_question"]): "B"}),
    ):
        await insert("""
            INSERT INTO examination.quiz_submissions (id, quiz_id, user_id, started_at, submitted_at,
                student_answers, status, auto_score)
            VALUES (:submission, :quiz_id, :person, CAST(:day AS timestamptz), CAST(:day AS timestamptz),
                CAST(:answers AS jsonb), 'SUBMITTED', :score)
        """, submission=ids[submission], quiz_id=ids[quiz], person=ids[student],
            day=datetime.fromisoformat(day).replace(tzinfo=UTC),
            answers=json.dumps(answers), score=score)
    await insert("""
        INSERT INTO examination.quiz_attempt_questions (id, submission_id, lo_id, question_order,
            question_text, options_snapshot)
        VALUES (:first_question, :first_submission, :lo, 1, 'Quiz question', CAST(:options AS jsonb)),
               (:repeat_question, :first_submission, :lo, 2, 'Repeated quiz evidence', CAST(:options AS jsonb)),
               (:green_question, :first_submission, :second_lo, 3, 'Second objective', CAST(:options AS jsonb)),
               (:second_question, :second_submission, :lo, 1, 'Quiz question', CAST(:options AS jsonb)),
               (:third_question, :third_submission, :lo, 1, 'Quiz question', CAST(:options AS jsonb))
    """, options=json.dumps([
        {"key": "A", "text": "Correct", "is_correct": True},
        {"key": "B", "text": "Distractor", "is_correct": False},
    ]))
    return ids


@pytest.mark.asyncio
async def test_heatmap_postgres_sources_snapshot_and_private_reminder():
    url = os.getenv("DATABASE_URL")
    if not url:
        pytest.skip("DATABASE_URL is not configured for PostgreSQL integration tests")
    engine = create_async_engine(url.replace("postgresql://", "postgresql+asyncpg://", 1))
    overrides = app.dependency_overrides.copy()

    try:
        async with engine.connect() as connection:
            transaction = await connection.begin()
            async with AsyncSession(bind=connection, join_transaction_mode="create_savepoint") as session:
                ids = await seed_heatmap(session)
                await session.commit()
                async def get_test_db():
                    yield session

                app.dependency_overrides[get_db] = get_test_db
                root = f"/api/v1/analytics/instructor/courses/{ids['course']}"
                async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
                    def login_as(role):
                        token = create_access_token(str(ids[role]), {"type": "access"})
                        client.headers["Authorization"] = f"Bearer {token}"

                    login_as("teacher")
                    for _ in range(2):
                        response = await client.post(f"{root}/heatmap/recompute")
                        assert response.status_code == 200, response.text
                    matrix = response.json()
                    assert matrix["unavailable_sources"] == []
                    cells = {(c["week_number"], c["lo_code"]): c for c in matrix["cells"]}
                    assert cells[1, "LO-01"]["adjusted_rate"] == 38.57
                    assert cells[1, "LO-01"]["sample_size"] == 2
                    assert cells[1, "LO-01"]["status"] == "CAUTION"
                    assert cells[2, "LO-01"]["adjusted_rate"] == 52.0
                    assert cells[2, "LO-01"]["status"] == "BLIND_SPOT"
                    assert cells[1, "LO-02"]["status"] == "MASTERED"
                    assert cells[2, "LO-02"]["status"] == "NO_DATA"
                    assert matrix["teaching_plans"][1]["top_questions"][0]["distractor_rates"] == {
                        "Distractor": 100.0,
                    }

                    for source, expected in (("ASSESSMENT", 28.0), ("SOCRATIC", 40.0)):
                        response = await client.get(f"{root}/heatmap?source={source}")
                        assert response.status_code == 200
                        first_week = next(
                            c for c in response.json()["cells"]
                            if c["week_number"] == 1 and c["lo_code"] == "LO-01"
                        )
                        assert first_week["adjusted_rate"] == expected

                    persisted = (await session.execute(text("""
                        SELECT week_number, lo_id, struggle_rate, recompute_version
                        FROM analytics.class_diagnostics WHERE course_id = :course
                    """), ids)).all()
                    assert {(week, lo_id): (float(rate), version) for week, lo_id, rate, version in persisted} == {
                        (1, ids["lo"]): (38.57, 2),
                        (1, ids["second_lo"]): (15.0, 2),
                        (2, ids["lo"]): (52.0, 2),
                    }

                    reminder = await client.post(f"{root}/at-risk/{ids['second']}/reminders",
                                                 json={"message": "Review the material"})
                    assert reminder.status_code == 204, reminder.text
                    recipients = (await session.execute(text("""
                        SELECT recipient_id FROM system.user_notifications
                        WHERE course_id = :course AND event_type = 'LEARNING_REMINDER'
                    """), ids)).scalars().all()
                    assert recipients == [ids["second"]]

                    login_as("first")
                    assert (await client.get("/api/v1/notifications")).json()["items"] == []
                    assert (await client.get(f"{root}/heatmap")).status_code == 403
                    assert (await client.get(f"{root}/at-risk")).status_code == 403
                    assert (await client.post(f"{root}/at-risk/{ids['second']}/reminders",
                                             json={"message": "Forbidden"})).status_code == 403
                    login_as("second")
                    feed = (await client.get("/api/v1/notifications")).json()
                    assert [item["body"] for item in feed["items"]] == ["Review the material"]
            await transaction.rollback()
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(overrides)
        await engine.dispose()
