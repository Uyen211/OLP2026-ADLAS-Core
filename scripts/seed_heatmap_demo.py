# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Idempotent seed script for T2-I-M6-02 Heatmap & At-risk demo on web."""

import asyncio
import os
import sys
import uuid
from datetime import UTC, datetime

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)
BACKEND_DIR = os.path.join(REPO_ROOT, "backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from dotenv import load_dotenv

env_path = os.path.join(REPO_ROOT, ".env")
if os.path.exists(env_path):
    load_dotenv(env_path)

db_url = os.getenv("DATABASE_URL", "")
if "@postgres:" in db_url and not os.path.exists("/.dockerenv"):
    os.environ["DATABASE_URL"] = db_url.replace("@postgres:", "@localhost:")

from app.core.database import AsyncSessionLocal
from sqlalchemy import text


async def seed_heatmap_demo() -> None:
    async with AsyncSessionLocal() as db:
        courses = (
            await db.execute(
                text("""
                    SELECT c.id, c.course_code, c.name
                    FROM course.courses c
                    WHERE EXISTS (
                        SELECT 1 FROM course.learning_objectives lo WHERE lo.course_id = c.id
                    )
                    ORDER BY c.course_code
                """)
            )
        ).mappings().all()

        if not courses:
            print("No courses with Learning Objectives found. Run seed_learning_demo.py first.")
            return

        inserted_attempts = 0
        for course in courses:
            course_id = course["id"]
            students = (
                await db.execute(
                    text("""
                        SELECT user_id
                        FROM course.course_enrollments
                        WHERE course_id = :cid
                          AND contextual_role = 'STUDENT'
                          AND enrollment_status = 'ACTIVE'
                        ORDER BY user_id
                    """),
                    {"cid": course_id},
                )
            ).scalars().all()

            checkpoints = (
                await db.execute(
                    text("""
                        SELECT cp.id, cp.correct_option, m.order_index AS week_number
                        FROM learning.material_checkpoints cp
                        JOIN learning.learning_materials mat ON mat.id = cp.material_id
                        JOIN learning.modules m ON m.id = mat.module_id
                        WHERE m.course_id = :cid AND cp.lo_id IS NOT NULL
                        ORDER BY m.order_index, cp.id
                    """),
                    {"cid": course_id},
                )
            ).mappings().all()

            if not students or not checkpoints:
                continue

            for idx_cp, cp in enumerate(checkpoints):
                # Vary difficulty across checkpoints so heatmap shows Green, Yellow, Red, and Low-coverage
                mode = idx_cp % 4
                if mode == 0:
                    # Red / Blind spot: majority fail on 1st attempt (attempt_count = 3)
                    target_students = students
                    fail_ratio = 0.75
                elif mode == 1:
                    # Yellow / Caution: moderate struggle
                    target_students = students
                    fail_ratio = 0.35
                elif mode == 2:
                    # Green / Mastered: most pass on 1st attempt
                    target_students = students
                    fail_ratio = 0.10
                else:
                    # Low coverage: only 1 student attempted and struggled
                    target_students = students[:1]
                    fail_ratio = 1.0

                fail_cutoff = max(1, int(len(target_students) * fail_ratio)) if fail_ratio >= 0.3 else int(len(target_students) * fail_ratio)
                for idx_s, sid in enumerate(target_students):
                    exists = (
                        await db.execute(
                            text("""
                                SELECT 1 FROM learning.student_checkpoint_attempts
                                WHERE user_id = :uid AND checkpoint_id = :cpid
                            """),
                            {"uid": sid, "cpid": cp["id"]},
                        )
                    ).first()
                    if exists:
                        continue

                    struggled = idx_s < fail_cutoff
                    attempt_count = 3 if struggled else 1
                    is_correct = True if (not struggled or idx_s % 2 == 0) else False
                    selected = "B" if struggled else (cp["correct_option"] or "A")
                    await db.execute(
                        text("""
                            INSERT INTO learning.student_checkpoint_attempts (
                                id, user_id, checkpoint_id, selected_option,
                                is_correct, attempt_count, passed_at, updated_at
                            )
                            VALUES (
                                :id, :uid, :cpid, :sel,
                                :is_correct, :attempt_count, :now, :now
                            )
                        """),
                        {
                            "id": uuid.uuid4(),
                            "uid": sid,
                            "cpid": cp["id"],
                            "sel": selected,
                            "is_correct": is_correct,
                            "attempt_count": attempt_count,
                            "now": datetime.now(UTC),
                        },
                    )
                    inserted_attempts += 1

            print(
                f"Course {course['course_code']} ({course['name']}): "
                f"{len(students)} students, {len(checkpoints)} LO-mapped checkpoints."
            )

        await db.commit()
        print(f"Heatmap demo seed complete. Inserted {inserted_attempts} checkpoint attempts.")


if __name__ == "__main__":
    asyncio.run(seed_heatmap_demo())
