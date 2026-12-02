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

"""Persistence operations restricted to gradebook.* plus system.outbox_events."""

from typing import Any, Dict, List, Optional, Sequence, Tuple
import uuid
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.gradebook.models import (
    CourseFinalGrade,
    CourseGradebookLock,
    CourseGradebookCategory,
    CourseGradebookVersion,
    Grade,
    GradeAuditLog,
    GradebookColumn,
    GradebookGroup,
)
from app.modules.system.models import OutboxEvent


class GradebookRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_groups(self, course_id: uuid.UUID) -> List[GradebookGroup]:
        result = await self.db.execute(
            select(GradebookGroup)
            .where(GradebookGroup.course_id == course_id)
            .order_by(GradebookGroup.category_scope, GradebookGroup.group_name, GradebookGroup.id)
        )
        return list(result.scalars().all())

    async def list_categories(self, course_id: uuid.UUID) -> List[CourseGradebookCategory]:
        result = await self.db.execute(
            select(CourseGradebookCategory)
            .where(CourseGradebookCategory.course_id == course_id)
            .order_by(CourseGradebookCategory.display_order)
        )
        return list(result.scalars().all())

    async def list_columns(self, course_id: uuid.UUID) -> List[GradebookColumn]:
        result = await self.db.execute(
            select(GradebookColumn)
            .where(GradebookColumn.course_id == course_id)
            .order_by(GradebookColumn.group_id, GradebookColumn.title, GradebookColumn.id)
        )
        return list(result.scalars().all())

    async def list_grades(self, course_id: uuid.UUID) -> List[Grade]:
        result = await self.db.execute(
            select(Grade)
            .join(GradebookColumn, GradebookColumn.id == Grade.column_id)
            .where(GradebookColumn.course_id == course_id)
        )
        return list(result.scalars().all())

    async def list_final_grades(self, course_id: uuid.UUID) -> List[CourseFinalGrade]:
        result = await self.db.execute(
            select(CourseFinalGrade).where(CourseFinalGrade.course_id == course_id)
        )
        return list(result.scalars().all())

    async def get_group(self, group_id: uuid.UUID) -> Optional[GradebookGroup]:
        return await self.db.get(GradebookGroup, group_id)

    async def get_column(self, column_id: uuid.UUID, *, for_update: bool = False) -> Optional[GradebookColumn]:
        stmt = select(GradebookColumn).where(GradebookColumn.id == column_id)
        if for_update:
            stmt = stmt.with_for_update()
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_grade(self, column_id: uuid.UUID, user_id: uuid.UUID, *, for_update: bool = False) -> Optional[Grade]:
        stmt = select(Grade).where(Grade.column_id == column_id, Grade.user_id == user_id)
        if for_update:
            stmt = stmt.with_for_update()
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_structure_version_for_update(self, course_id: uuid.UUID) -> Optional[CourseGradebookVersion]:
        result = await self.db.execute(
            select(CourseGradebookVersion)
            .where(CourseGradebookVersion.course_id == course_id)
            .with_for_update()
        )
        return result.scalar_one_or_none()

    async def get_structure_version(self, course_id: uuid.UUID) -> Optional[CourseGradebookVersion]:
        return await self.db.get(CourseGradebookVersion, course_id)

    async def get_course_lock(self, course_id: uuid.UUID, *, for_update: bool = False) -> Optional[CourseGradebookLock]:
        stmt = select(CourseGradebookLock).where(CourseGradebookLock.course_id == course_id)
        if for_update:
            stmt = stmt.with_for_update()
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def column_has_scores(self, column_id: uuid.UUID) -> bool:
        result = await self.db.execute(
            select(func.count(Grade.id)).where(
                Grade.column_id == column_id,
                Grade.official_score.is_not(None),
            )
        )
        return int(result.scalar() or 0) > 0

    async def add_audit(self, **values: Any) -> GradeAuditLog:
        audit = GradeAuditLog(**values)
        self.db.add(audit)
        await self.db.flush()
        return audit

    async def enqueue_outbox_event(
        self,
        event_type: str,
        aggregate_type: str,
        aggregate_id: uuid.UUID,
        payload: Dict[str, Any],
    ) -> OutboxEvent:
        event = OutboxEvent(
            event_type=event_type,
            aggregate_type=aggregate_type,
            aggregate_id=aggregate_id,
            payload=payload,
            status="PENDING",
        )
        self.db.add(event)
        await self.db.flush()
        return event

    async def flush(self) -> None:
        await self.db.flush()
