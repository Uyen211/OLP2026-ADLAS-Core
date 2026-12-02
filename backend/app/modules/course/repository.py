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

"""Async SQLAlchemy repository restricted strictly to course.* tables."""

from datetime import datetime, timezone
from typing import Dict, Iterable, List, Optional, Sequence, Tuple
import uuid
from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.enums import ContextualRole, EnrollmentStatus
from app.modules.course.models import (
    Course,
    CourseEnrollment,
    CourseGroup,
    CourseGroupMember,
    LearningObjective,
)
from app.modules.system.models import OutboxEvent, User
from app.modules.course.repositories.enrollment_group_repo import EnrollmentGroupMixin


class CourseRepository(EnrollmentGroupMixin):
    """Data access layer for course.*, plus read-only User joins and transactional Outbox."""

    def __init__(self, db: AsyncSession):
        self.db = db

    # ------------------------------------------------------------------
    # Courses & Templates
    # ------------------------------------------------------------------
    async def create_course(self, course: Course) -> Course:
        self.db.add(course)
        await self.db.flush()
        return course

    async def get_course_by_id(self, course_id: uuid.UUID) -> Optional[Course]:
        stmt = select(Course).where(Course.id == course_id)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_course_by_join_code(self, join_code: str, join_code_hash: Optional[str] = None) -> Optional[Course]:
        if join_code_hash:
            stmt = select(Course).where((Course.join_code == join_code) | (Course.join_code_hash == join_code_hash))
        else:
            stmt = select(Course).where(Course.join_code == join_code)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def join_code_exists(self, join_code: str) -> bool:
        stmt = select(func.count(Course.id)).where(Course.join_code == join_code)
        result = await self.db.execute(stmt)
        return (result.scalar() or 0) > 0

    async def list_courses_for_user(
        self,
        user_id: uuid.UUID,
        is_admin: bool = False,
        role_filter: Optional[str] = None,
        status_filter: Optional[str] = None,
        search_query: Optional[str] = None,
    ) -> List[Tuple[Course, Optional[str]]]:
        """List courses visible to user along with their contextual_role."""
        if is_admin:
            stmt = (
                select(Course, CourseEnrollment.contextual_role)
                .outerjoin(
                    CourseEnrollment,
                    (CourseEnrollment.course_id == Course.id)
                    & (CourseEnrollment.user_id == user_id)
                    & (CourseEnrollment.enrollment_status == EnrollmentStatus.ACTIVE.value),
                )
            )
        else:
            stmt = (
                select(Course, CourseEnrollment.contextual_role)
                .join(CourseEnrollment, CourseEnrollment.course_id == Course.id)
                .where(
                    CourseEnrollment.user_id == user_id,
                    CourseEnrollment.enrollment_status == EnrollmentStatus.ACTIVE.value,
                )
            )

        if role_filter:
            stmt = stmt.where(CourseEnrollment.contextual_role == role_filter.upper())
        if status_filter:
            stmt = stmt.where(Course.status == status_filter.upper())
        if search_query:
            q = f"%{search_query.strip()}%"
            stmt = stmt.where(
                or_(
                    Course.name.ilike(q),
                    Course.course_code.ilike(q),
                    Course.section_code.ilike(q),
                )
            )

        stmt = stmt.order_by(Course.created_at.desc())
        result = await self.db.execute(stmt)
        return [(row[0], row[1]) for row in result.all()]

    async def list_templates(self) -> List[Course]:
        stmt = (
            select(Course)
            .where(Course.is_template.is_(True))
            .order_by(Course.created_at.desc())
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def count_course_metrics(
        self,
        course_ids: Sequence[uuid.UUID],
    ) -> Tuple[Dict[uuid.UUID, int], Dict[uuid.UUID, int]]:
        """Batch count active students and learning objectives per course."""
        if not course_ids:
            return {}, {}

        student_stmt = (
            select(CourseEnrollment.course_id, func.count(CourseEnrollment.id))
            .where(
                CourseEnrollment.course_id.in_(course_ids),
                CourseEnrollment.contextual_role == ContextualRole.STUDENT.value,
                CourseEnrollment.enrollment_status == EnrollmentStatus.ACTIVE.value,
            )
            .group_by(CourseEnrollment.course_id)
        )
        lo_stmt = (
            select(LearningObjective.course_id, func.count(LearningObjective.id))
            .where(LearningObjective.course_id.in_(course_ids))
            .group_by(LearningObjective.course_id)
        )
        student_res = await self.db.execute(student_stmt)
        lo_res = await self.db.execute(lo_stmt)

        return (
            {row[0]: int(row[1]) for row in student_res.all()},
            {row[0]: int(row[1]) for row in lo_res.all()},
        )

    # ------------------------------------------------------------------
    # Learning Objectives
    # ------------------------------------------------------------------
    async def list_los(self, course_id: uuid.UUID) -> List[LearningObjective]:
        stmt = (
            select(LearningObjective)
            .where(LearningObjective.course_id == course_id)
            .order_by(LearningObjective.order_index.asc(), LearningObjective.created_at.asc())
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def get_lo_by_id(
        self,
        course_id: uuid.UUID,
        lo_id: uuid.UUID,
    ) -> Optional[LearningObjective]:
        stmt = select(LearningObjective).where(
            LearningObjective.course_id == course_id,
            LearningObjective.id == lo_id,
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def create_lo(self, lo: LearningObjective) -> LearningObjective:
        self.db.add(lo)
        await self.db.flush()
        return lo

    async def delete_lo(self, lo: LearningObjective) -> None:
        await self.db.delete(lo)
        await self.db.flush()

    async def count_los(self, course_id: uuid.UUID) -> int:
        stmt = select(func.count(LearningObjective.id)).where(
            LearningObjective.course_id == course_id
        )
        result = await self.db.execute(stmt)
        return int(result.scalar() or 0)
