# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Database-level lock tests; requires init scripts 01–17 on DATABASE_URL."""

import os
import uuid

import asyncpg
from dotenv import load_dotenv
import pytest


def _database_url() -> str:
    env_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))
    load_dotenv(env_path)
    value = os.getenv("DATABASE_URL")
    if not value:
        pytest.skip("DATABASE_URL is not configured for PostgreSQL integration tests")
    return value.replace("postgresql+asyncpg://", "postgresql://", 1)


@pytest.mark.asyncio
async def test_locked_grade_and_roster_writes_are_blocked_and_unlock_expiry_relocks():
    conn = await asyncpg.connect(_database_url(), timeout=10)
    transaction = conn.transaction()
    await transaction.start()

    course_id, instructor_id, student_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    try:
        await conn.executemany(
            """INSERT INTO identity.users (id, email, full_name, password_hash)
               VALUES ($1, $2, $3, $4)""",
            [
                (instructor_id, f"{instructor_id}@example.test", "Lock Test Instructor", "test-only"),
                (student_id, f"{student_id}@example.test", "Lock Test Student", "test-only"),
            ],
        )
        await conn.execute(
            """INSERT INTO course.courses
               (id, course_code, section_code, name, semester, credits, start_date, end_date, created_by, status)
               VALUES ($1, 'G11TEST', $2, 'Lock Guard Test', '2026-1', 3,
                       CURRENT_DATE, CURRENT_DATE + 14, $3, 'PUBLISHED')""",
            course_id, course_id.hex[:8], instructor_id,
        )
        group_id = await conn.fetchval(
            "INSERT INTO gradebook.gradebook_groups (course_id, group_name, weight_percent) VALUES ($1, 'Test', 100) RETURNING id",
            course_id,
        )
        column_id = await conn.fetchval(
            """INSERT INTO gradebook.gradebook_columns (course_id, group_id, item_type, title, max_points, is_muted)
               VALUES ($1, $2, 'MANUAL', 'Guard Test', 10, FALSE) RETURNING id""",
            course_id, group_id,
        )
        await conn.execute(
            "INSERT INTO gradebook.course_gradebook_locks (course_id, is_locked) VALUES ($1, FALSE)",
            course_id,
        )
        grade_id = await conn.fetchval(
            "INSERT INTO gradebook.grades (column_id, user_id, official_score) VALUES ($1, $2, 7) RETURNING id",
            column_id, student_id,
        )

        await conn.execute("UPDATE gradebook.course_gradebook_locks SET is_locked = TRUE WHERE course_id = $1", course_id)
        with pytest.raises(asyncpg.ObjectNotInPrerequisiteStateError) as grade_error:
            async with conn.transaction():
                await conn.execute("UPDATE gradebook.grades SET official_score = 8 WHERE id = $1", grade_id)
        assert grade_error.value.constraint_name == "gradebook_course_locked"

        with pytest.raises(asyncpg.ObjectNotInPrerequisiteStateError) as roster_error:
            async with conn.transaction():
                await conn.execute(
                    "INSERT INTO course.course_enrollments (course_id, user_id, contextual_role) VALUES ($1, $2, 'STUDENT')",
                    course_id, student_id,
                )
        assert roster_error.value.constraint_name == "gradebook_course_locked"

        await conn.execute(
            """UPDATE gradebook.course_gradebook_locks
               SET is_locked = FALSE, unlock_expires_at = NOW() + INTERVAL '24 hours'
               WHERE course_id = $1""",
            course_id,
        )
        await conn.execute("UPDATE gradebook.grades SET official_score = 8 WHERE id = $1", grade_id)

        await conn.execute(
            "UPDATE gradebook.course_gradebook_locks SET unlock_expires_at = NOW() - INTERVAL '1 second' WHERE course_id = $1",
            course_id,
        )
        with pytest.raises(asyncpg.ObjectNotInPrerequisiteStateError) as expired_error:
            async with conn.transaction():
                await conn.execute("UPDATE gradebook.grades SET official_score = 9 WHERE id = $1", grade_id)
        assert expired_error.value.constraint_name == "gradebook_course_locked"
    finally:
        await transaction.rollback()
        await conn.close()
