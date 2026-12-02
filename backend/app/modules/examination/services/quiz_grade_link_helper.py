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

"""Shared helper to resolve/sync a quiz's GradebookGroup and GradebookColumn."""

from datetime import datetime, timezone
from decimal import Decimal
from typing import Dict, Optional, Tuple
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.examination.exceptions import ExaminationNotFoundException
from app.modules.examination.models import Quiz, QuizSubmission
from app.modules.examination.schemas.quiz import PublishGradesResponse
from app.modules.gradebook.models import GradebookColumn, GradebookGroup
from app.modules.gradebook.public_api import GradebookPublicService


async def sync_quiz_grade_link(
    db: AsyncSession,
    quiz: Quiz,
    *,
    grade_category: Optional[str] = None,
    grade_group_id: Optional[uuid.UUID] = None,
    weight_percent: Optional[Decimal] = None,
    is_graded: Optional[bool] = None,
    register_column: bool = True,
) -> None:
    """Resolve grade_group_id from category when needed and register/update the grade column."""
    if is_graded is False or grade_category == "practice":
        quiz.grade_group_id = None
        existing_col = (
            await db.execute(
                select(GradebookColumn).where(
                    GradebookColumn.course_id == quiz.course_id,
                    GradebookColumn.item_type == "EXAMINATION",
                    GradebookColumn.item_id == quiz.id,
                    GradebookColumn.is_active.is_(True),
                )
            )
        ).scalar_one_or_none()
        if existing_col is not None:
            existing_col.is_active = False
            await db.flush()
        return

    resolved_group_id = grade_group_id if grade_group_id is not None else quiz.grade_group_id
    if resolved_group_id is not None and grade_category in ("assignments", "midterm", "final"):
        current_group = await db.get(GradebookGroup, resolved_group_id)
        if current_group is None or current_group.category_key != grade_category:
            resolved_group_id = None
    if resolved_group_id is None and grade_category in ("assignments", "midterm", "final"):
        group_row = (
            await db.execute(
                select(GradebookGroup)
                .where(
                    GradebookGroup.course_id == quiz.course_id,
                    GradebookGroup.category_key == grade_category,
                    GradebookGroup.is_active.is_(True),
                )
                .order_by(GradebookGroup.id.asc())
                .limit(1)
            )
        ).scalar_one_or_none()
        if group_row is None:
            group_labels = {"assignments": "Bài tập", "midterm": "Giữa kỳ", "final": "Cuối kỳ"}
            group_row = GradebookGroup(
                course_id=quiz.course_id,
                group_name=group_labels.get(grade_category, "Bài kiểm tra"),
                category_scope=grade_category,
                category_key=grade_category,
                weight_percent=Decimal("100"),
                distribution_mode="CUSTOM" if weight_percent is not None else "EQUAL",
                is_active=True,
                version=1,
            )
            db.add(group_row)
            await db.flush()
        resolved_group_id = group_row.id

    if resolved_group_id is not None:
        quiz.grade_group_id = resolved_group_id
        existing_col = (
            await db.execute(
                select(GradebookColumn).where(
                    GradebookColumn.course_id == quiz.course_id,
                    GradebookColumn.item_type == "EXAMINATION",
                    GradebookColumn.item_id == quiz.id,
                )
            )
        ).scalar_one_or_none()
        if existing_col is not None and existing_col.group_id != resolved_group_id:
            existing_col.group_id = resolved_group_id
            await db.flush()

    if register_column and quiz.grade_group_id is not None:
        await GradebookPublicService(db).register_source_column(
            course_id=quiz.course_id,
            group_id=quiz.grade_group_id,
            item_type="EXAMINATION",
            item_id=quiz.id,
            title=quiz.title,
            max_points=Decimal("10"),
            weight_within_group=weight_percent,
            multiplier=Decimal(str(quiz.grade_multiplier or Decimal("1.00"))),
        )



async def publish_quiz_grades_helper(
    db: AsyncSession,
    repo,
    quiz_id: uuid.UUID,
    actor,
    assert_instructor_fn,
) -> PublishGradesResponse:
    """Manually publish exam grades and start the 48h regrade window (BR-REG-02)."""
    quiz = await repo.get_quiz_by_id(quiz_id)
    if quiz is None:
        raise ExaminationNotFoundException("Khong tim thay ky thi.")

    await assert_instructor_fn(quiz.course_id, actor)

    now = datetime.now(timezone.utc)
    quiz.grades_published_at = now
    quiz.updated_at = now
    await db.flush()

    submissions = await repo.list_submitted_submissions_by_quiz(quiz.id)
    best_by_user: Dict[uuid.UUID, Tuple[Decimal, QuizSubmission]] = {}
    for item in submissions:
        if item.is_flagged and not item.review_decision:
            continue
        score = item.final_score if item.final_score is not None else item.auto_score
        if score is None:
            continue
        current = best_by_user.get(item.user_id)
        if current is None or score > current[0]:
            best_by_user[item.user_id] = (score, item)

    for user_id, (score, item) in best_by_user.items():
        if quiz.grade_group_id:
            gradebook = GradebookPublicService(db)
            column = await gradebook.register_source_column(
                course_id=quiz.course_id,
                group_id=quiz.grade_group_id,
                item_type="EXAMINATION",
                item_id=quiz.id,
                title=quiz.title,
                max_points=Decimal("10"),
                multiplier=Decimal(str(quiz.grade_multiplier)),
            )
            await gradebook.upsert_published_score(
                course_id=quiz.course_id,
                column_id=column.id,
                user_id=user_id,
                score=score,
                actor_id=actor.id,
                source_ref=item.id,
            )
        await repo.enqueue_outbox_event(
            event_type="examination.grade_published",
            aggregate_type="QuizGrade",
            aggregate_id=item.id,
            payload={
                "schema_version": 1,
                "course_id": str(quiz.course_id),
                "quiz_id": str(quiz.id),
                "submission_id": str(item.id),
                "user_id": str(user_id),
                "attempt_number": item.attempt_number,
                "score": float(score),
                "best_score": float(score),
                "score_scale": 10,
                "published_at": now.isoformat(),
            },
        )

    return PublishGradesResponse(quiz_id=quiz.id, grades_published_at=now)


async def resolve_quiz_grade_meta(db: AsyncSession, quiz: Quiz) -> tuple[Optional[str], Optional[float]]:
    """Return (grade_category, weight_percent) for a quiz from its GradebookGroup/Column."""
    if not quiz.grade_group_id:
        return None, None
    group = await db.get(GradebookGroup, quiz.grade_group_id)
    category = group.category_key if group else None
    col = (
        await db.execute(
            select(GradebookColumn).where(
                GradebookColumn.course_id == quiz.course_id,
                GradebookColumn.item_type == "EXAMINATION",
                GradebookColumn.item_id == quiz.id,
                GradebookColumn.is_active.is_(True),
            )
        )
    ).scalar_one_or_none()
    weight = float(col.weight_within_group) if col and col.weight_within_group is not None else None
    return category, weight
