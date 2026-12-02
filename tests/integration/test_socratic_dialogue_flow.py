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

"""Exercise the Socratic migration on dedicated PostgreSQL test databases."""

import asyncio
import os
from pathlib import Path
from uuid import uuid4

import asyncpg
import pytest
import pytest_asyncio


INIT_SCRIPTS = Path(__file__).resolve().parents[2] / "infra" / "database" / "init-scripts"
MIGRATIONS_DIR = Path(__file__).resolve().parents[2] / "infra" / "database" / "migrations"
MIGRATION = MIGRATIONS_DIR / "0022_tv2_learning_schema.sql"


@pytest_asyncio.fixture
async def socratic_database():
    """Create a fresh database on the explicitly configured disposable PostgreSQL instance."""
    dsn = os.environ.get("DATABASE_URL")
    if not dsn:
        pytest.fail("Set DATABASE_URL to the disposable pgvector server for G2.")
    dsn = dsn.replace("postgresql+asyncpg://", "postgresql://", 1)
    admin = await asyncpg.connect(dsn)
    name = f"adlas_socratic_test_{uuid4().hex}"
    try:
        await admin.execute(f'CREATE DATABASE "{name}"')
        try:
            connection = await asyncpg.connect(dsn, database=name)
            try:
                yield connection, dsn, name
            finally:
                await connection.close()
        finally:
            await admin.execute(f'DROP DATABASE "{name}"')
    finally:
        await admin.close()


async def _seed_material(connection):
    instructor, student, course, objective, module, material = (uuid4() for _ in range(6))
    for user in (instructor, student):
        await connection.execute(
            """
            INSERT INTO identity.users (id, email, full_name, password_hash)
            VALUES ($1, $2, 'Fixture', 'fixture')
            """,
            user,
            f"{user}@example.test",
        )
    await connection.execute(
        """
        INSERT INTO course.courses
            (id, course_code, section_code, name, semester, credits, start_date, end_date, created_by)
        VALUES ($1, 'SOC', 'A', 'Socratic course', '2026', 3, '2026-08-01', '2026-12-01', $2)
        """,
        course,
        instructor,
    )
    await connection.execute(
        """
        INSERT INTO course.learning_objectives (id, course_id, code, description)
        VALUES ($1, $2, 'LO1', 'Evaluate a counter-example.')
        """,
        objective,
        course,
    )
    await connection.execute(
        "INSERT INTO learning.modules (id, course_id, title) VALUES ($1, $2, 'Chapter')",
        module,
        course,
    )
    await connection.execute(
        """
        INSERT INTO learning.learning_materials (id, module_id, title, material_type)
        VALUES ($1, $2, 'Reading', 'PDF')
        """,
        material,
        module,
    )
    return instructor, student, objective, module, material


@pytest.mark.asyncio
@pytest.mark.parametrize("upgrade", [False, True], ids=["fresh", "upgrade"])
async def test_socratic_migration_keeps_evidence_and_existing_dialogue(socratic_database, upgrade):
    connection, dsn, database_name = socratic_database
    scripts = sorted(INIT_SCRIPTS.glob("*.sql"))
    base_migrations = sorted(
        m for m in MIGRATIONS_DIR.glob("*.sql") if m.name < "0022_"
    )
    for script in [*scripts, *base_migrations]:
        await connection.execute(script.read_text(encoding="utf-8"))

    legacy_id = None
    if upgrade:
        users = await _seed_material(connection)
        legacy_id = await connection.fetchval(
            """
            INSERT INTO learning.socratic_dialogues (user_id, student_message, ai_response)
            VALUES ($1, 'Original answer', 'Original question') RETURNING id
            """,
            users[1],
        )

    migration = MIGRATION.read_text(encoding="utf-8")
    await connection.execute(migration)
    await connection.execute(migration)
    if not upgrade:
        users = await _seed_material(connection)
    else:
        assert await connection.fetchval(
            "SELECT student_message FROM learning.socratic_dialogues WHERE id = $1", legacy_id
        ) == "Original answer"

    instructor, student, objective, module, material = users
    criteria = '[{"id":"one"},{"id":"two"}]'
    exercise = await connection.fetchval(
        """
        INSERT INTO learning.socratic_exercises
            (material_id, section_index, lo_id, question_text, criteria, created_by)
        VALUES ($1, 1, $2, 'What changes under this condition?', $3, $4) RETURNING id
        """,
        material,
        objective,
        criteria,
        instructor,
    )
    with pytest.raises(asyncpg.UniqueViolationError):
        await connection.execute(
            """
            INSERT INTO learning.socratic_exercises
                (material_id, section_index, lo_id, question_text, criteria, created_by)
            VALUES ($1, 1, $2, 'Duplicate', $3, $4)
            """,
            material,
            objective,
            criteria,
            instructor,
        )
    with pytest.raises(asyncpg.CheckViolationError):
        await connection.execute("DELETE FROM course.learning_objectives WHERE id = $1", objective)

    session = await connection.fetchval(
        """
        INSERT INTO learning.socratic_sessions
            (user_id, material_id, section_index, exercise_id, exercise_revision,
             source_revision, mode, prompt_snapshot)
        VALUES ($1, $2, 1, $3, 1, 'fixture', 'ASSIGNED', $4)
        RETURNING id
        """,
        student,
        material,
        exercise,
        '{"lo":{"code":"LO1"}}',
    )
    with pytest.raises(asyncpg.CheckViolationError):
        await connection.execute(
            "UPDATE learning.socratic_sessions SET confidence_level = 'GUESSING' WHERE id = $1",
            session,
        )
    insert_turn = """
        INSERT INTO learning.socratic_turns (session_id, turn_index, request_id, student_message)
        VALUES ($1, 1, $2, $3)
    """
    request_id = uuid4()
    contender = await asyncpg.connect(dsn, database=database_name)
    duplicate = None
    try:
        async with connection.transaction():
            await connection.execute(insert_turn, session, request_id, "First response")
            duplicate = asyncio.create_task(
                contender.execute(insert_turn, session, request_id, "Duplicate response")
            )
            async with asyncio.timeout(10):
                while not await connection.fetchval(
                    "SELECT EXISTS (SELECT 1 FROM pg_locks WHERE pid = $1 AND NOT granted)",
                    contender.get_server_pid(),
                ):
                    await asyncio.sleep(0.01)
        with pytest.raises(asyncpg.UniqueViolationError):
            await duplicate
    finally:
        if duplicate is not None and not duplicate.done():
            duplicate.cancel()
            with pytest.raises(asyncio.CancelledError):
                await duplicate
        await contender.close()

    with pytest.raises(asyncpg.ForeignKeyViolationError):
        await connection.execute("DELETE FROM learning.modules WHERE id = $1", module)
    assert await connection.fetchval(
        "SELECT student_message FROM learning.socratic_turns WHERE session_id = $1", session
    ) == "First response"

    await connection.execute("UPDATE learning.socratic_exercises SET archived_at = NOW() WHERE id = $1", exercise)
    await connection.execute("DELETE FROM course.learning_objectives WHERE id = $1", objective)
    assert await connection.fetchval(
        "SELECT prompt_snapshot->'lo'->>'code' FROM learning.socratic_sessions WHERE id = $1", session
    ) == "LO1"
    assert await connection.fetchval(
        "SELECT lo_id FROM learning.socratic_exercises WHERE id = $1", exercise
    ) is None

    await connection.execute("DELETE FROM identity.users WHERE id = $1", student)
    assert await connection.fetchval(
        "SELECT user_id FROM learning.socratic_sessions WHERE id = $1", session
    ) is None
    assert await connection.fetchval(
        "SELECT COUNT(*) FROM learning.socratic_turns WHERE session_id = $1", session
    ) == 1

    empty_material = await connection.fetchval(
        """
        INSERT INTO learning.learning_materials (module_id, title, material_type)
        VALUES ($1, 'Unused reading', 'PDF') RETURNING id
        """,
        module,
    )
    empty_session = await connection.fetchval(
        """
        INSERT INTO learning.socratic_sessions
            (material_id, section_index, source_revision, mode, prompt_snapshot)
        VALUES ($1, 1, 'fixture', 'SELECTED_TEXT', '{}') RETURNING id
        """,
        empty_material,
    )
    await connection.execute("DELETE FROM learning.learning_materials WHERE id = $1", empty_material)
    assert await connection.fetchval(
        "SELECT COUNT(*) FROM learning.socratic_sessions WHERE id = $1", empty_session
    ) == 0
