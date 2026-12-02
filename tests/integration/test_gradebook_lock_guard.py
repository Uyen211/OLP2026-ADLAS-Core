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

"""Database-level lock tests; requires init scripts 01–17 on DATABASE_URL."""

import asyncio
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
        grade_guards = await conn.fetch(
            """SELECT tgname FROM pg_trigger
               WHERE tgrelid = 'gradebook.grades'::regclass AND NOT tgisinternal
               ORDER BY tgname"""
        )
        assert [row["tgname"] for row in grade_guards] == ["trg_guard_lock_grades"]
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


@pytest.mark.asyncio
async def test_direct_grade_write_serializes_with_final_lock_transaction():
    url = _database_url()
    lock_conn = await asyncpg.connect(url, timeout=10)
    write_conn = await asyncpg.connect(url, timeout=10)
    course_id, instructor_id, student_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    write_task = None
    try:
        await lock_conn.executemany(
            """INSERT INTO identity.users (id, email, full_name, password_hash)
               VALUES ($1, $2, $3, 'test-only')""",
            [
                (instructor_id, f"{instructor_id}@example.test", "Race Test Instructor"),
                (student_id, f"{student_id}@example.test", "Race Test Student"),
            ],
        )
        await lock_conn.execute(
            """INSERT INTO course.courses
               (id, course_code, section_code, name, semester, credits, start_date, end_date, created_by, status)
               VALUES ($1, 'G11RACE', $2, 'Lock Race Test', '2026-1', 3,
                       CURRENT_DATE, CURRENT_DATE + 14, $3, 'PUBLISHED')""",
            course_id, course_id.hex[:8], instructor_id,
        )
        group_id = await lock_conn.fetchval(
            "INSERT INTO gradebook.gradebook_groups (course_id, group_name, weight_percent) VALUES ($1, 'Test', 100) RETURNING id",
            course_id,
        )
        column_id = await lock_conn.fetchval(
            """INSERT INTO gradebook.gradebook_columns (course_id, group_id, item_type, title, max_points, is_muted)
               VALUES ($1, $2, 'MANUAL', 'Race Test', 10, FALSE) RETURNING id""",
            course_id, group_id,
        )
        await lock_conn.execute("INSERT INTO gradebook.course_gradebook_locks (course_id, is_locked) VALUES ($1, FALSE)", course_id)
        grade_id = await lock_conn.fetchval(
            "INSERT INTO gradebook.grades (column_id, user_id, official_score) VALUES ($1, $2, 7) RETURNING id",
            column_id, student_id,
        )

        lock_tx = lock_conn.transaction()
        await lock_tx.start()
        await lock_conn.execute(
            "SELECT pg_advisory_xact_lock(hashtextextended('gradebook-final-lock:' || $1::text, 0))",
            str(course_id),
        )
        await lock_conn.execute("UPDATE gradebook.course_gradebook_locks SET is_locked = TRUE WHERE course_id = $1", course_id)

        write_task = asyncio.create_task(
            write_conn.execute("UPDATE gradebook.grades SET official_score = 8 WHERE id = $1", grade_id)
        )
        await asyncio.sleep(0.2)
        assert not write_task.done(), "Direct grade write must wait for the in-flight final-lock transaction."
        await lock_tx.commit()
        with pytest.raises(asyncpg.ObjectNotInPrerequisiteStateError) as error:
            await asyncio.wait_for(write_task, timeout=5)
        assert error.value.constraint_name == "gradebook_course_locked"
    finally:
        if write_task is not None and not write_task.done():
            write_task.cancel()
            await asyncio.gather(write_task, return_exceptions=True)
        await lock_conn.execute(
            "UPDATE gradebook.course_gradebook_locks SET is_locked = FALSE, unlock_expires_at = NULL WHERE course_id = $1",
            course_id,
        )
        await lock_conn.execute("DELETE FROM course.courses WHERE id = $1", course_id)
        await lock_conn.execute("DELETE FROM identity.users WHERE id = ANY($1::uuid[])", [instructor_id, student_id])
        await write_conn.close()
        await lock_conn.close()
