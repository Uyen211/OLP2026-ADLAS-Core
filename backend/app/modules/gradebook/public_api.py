# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Read-only Gradebook contract for Reporting, Assessment, and Examination contexts."""

from decimal import Decimal
import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.public_api import CoursePublicService
from app.modules.gradebook.contracts import CourseGradeMatrixDTO, GradebookLockDTO, GradeCellDTO, GradeColumnDTO
from app.modules.gradebook.models import CourseGradebookLock, Grade, GradebookColumn, GradebookGroup


class GradebookPublicService:
    """Expose stable grade and lock snapshots without leaking ORM entities."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_lock_status(self, course_id: uuid.UUID) -> GradebookLockDTO:
        lock = await self.db.get(CourseGradebookLock, course_id)
        return GradebookLockDTO(
            course_id=course_id,
            is_locked=bool(lock.is_locked) if lock else False,
            locked_at=lock.locked_at if lock and lock.is_locked else None,
        )

    async def get_grade_matrix(self, course_id: uuid.UUID) -> CourseGradeMatrixDTO:
        rows = (await self.db.execute(
            select(GradebookColumn, GradebookGroup)
            .join(GradebookGroup, GradebookGroup.id == GradebookColumn.group_id)
            .where(GradebookColumn.course_id == course_id)
            .order_by(GradebookGroup.group_name, GradebookColumn.title)
        )).all()
        columns = tuple(
            GradeColumnDTO(
                column_id=column.id,
                group_id=group.id,
                group_name=group.group_name,
                weight_percent=int(group.weight_percent),
                is_hurdle=bool(group.is_hurdle),
                hurdle_min_score=None if group.hurdle_min_score is None else Decimal(str(group.hurdle_min_score)),
                title=column.title,
                max_points=Decimal(str(column.max_points)),
            )
            for column, group in rows
        )
        grade_rows = (await self.db.execute(
            select(Grade.column_id, Grade.user_id, Grade.official_score, Grade.rubric_scores)
            .join(GradebookColumn, GradebookColumn.id == Grade.column_id)
            .where(GradebookColumn.course_id == course_id)
        )).all()
        cells = tuple(
            GradeCellDTO(
                column_id=row.column_id,
                user_id=row.user_id,
                official_score=None if row.official_score is None else Decimal(str(row.official_score)),
                rubric_scores=row.rubric_scores,
            )
            for row in grade_rows
        )
        students = await CoursePublicService(self.db).list_active_students(course_id)
        return CourseGradeMatrixDTO(course_id, columns, cells, tuple(students))
