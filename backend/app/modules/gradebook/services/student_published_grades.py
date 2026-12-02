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

"""Read-only published grade snapshot helper for TV2 Student Dashboard (B2 & B3 fallback)."""

from decimal import Decimal
import uuid

from sqlalchemy import and_, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.gradebook.models import Grade, GradebookColumn, GradebookGroup


async def _resolve_exam_attempt_id(
    db: AsyncSession,
    column: GradebookColumn,
    grade: Grade,
    student_id: uuid.UUID,
) -> uuid.UUID | None:
    if grade.published_attempt_id is not None:
        return grade.published_attempt_id
    if column.item_type != "EXAMINATION" or column.item_id is None:
        return None
    if grade.source_ref is not None:
        is_sub = (
            await db.execute(
                text("SELECT 1 FROM examination.quiz_submissions WHERE id = :sid LIMIT 1"),
                {"sid": grade.source_ref},
            )
        ).scalar_one_or_none()
        if is_sub is not None:
            return grade.source_ref
    return (
        await db.execute(
            text(
                """
                SELECT id FROM examination.quiz_submissions
                WHERE quiz_id = :qid AND user_id = :uid AND submitted_at IS NOT NULL
                ORDER BY COALESCE(final_score, auto_score, 0) DESC, submitted_at DESC
                LIMIT 1
                """
            ),
            {"qid": column.item_id, "uid": student_id},
        )
    ).scalar_one_or_none()


async def fetch_student_published_grades(
    db: AsyncSession, course_id: uuid.UUID, student_id: uuid.UUID
) -> list[dict]:
    """Read published grades with fallback to official_score/instructor_feedback when not muted."""
    rows = (
        await db.execute(
            select(GradebookColumn, GradebookGroup, Grade)
            .join(GradebookGroup, GradebookGroup.id == GradebookColumn.group_id)
            .outerjoin(
                Grade,
                and_(Grade.column_id == GradebookColumn.id, Grade.user_id == student_id),
            )
            .where(
                GradebookColumn.course_id == course_id,
                GradebookColumn.is_active.is_(True),
                GradebookGroup.is_active.is_(True),
            )
            .order_by(GradebookGroup.group_name, GradebookColumn.title, GradebookColumn.id)
        )
    ).all()

    items: list[dict] = []
    for column, group, grade in rows:
        is_muted = bool(column.is_muted)
        if is_muted or grade is None:
            items.append(
                {
                    "column_id": column.id,
                    "title": column.title,
                    "group_name": group.group_name,
                    "item_type": column.item_type,
                    "item_id": column.item_id,
                    "max_points": Decimal(str(column.max_points)),
                    "is_muted": is_muted,
                    "score": None,
                    "feedback": None,
                    "rubric_scores": None,
                    "graded_at": None,
                    "submission_id": None,
                    "attempt_id": None,
                }
            )
            continue

        raw_score = grade.published_score if grade.published_score is not None else grade.official_score
        feedback = grade.published_feedback if grade.published_feedback is not None else grade.instructor_feedback
        rubric_scores = grade.published_rubric_scores if grade.published_rubric_scores is not None else grade.rubric_scores
        graded_at = grade.published_at if grade.published_at is not None else grade.graded_at
        attempt_id = await _resolve_exam_attempt_id(db, column, grade, student_id)
        items.append(
            {
                "column_id": column.id,
                "title": column.title,
                "group_name": group.group_name,
                "item_type": column.item_type,
                "item_id": column.item_id,
                "max_points": Decimal(str(column.max_points)),
                "is_muted": False,
                "score": None if raw_score is None else Decimal(str(raw_score)),
                "feedback": feedback,
                "rubric_scores": rubric_scores,
                "graded_at": graded_at,
                "submission_id": grade.submission_id,
                "attempt_id": attempt_id,
            }
        )
    return items
