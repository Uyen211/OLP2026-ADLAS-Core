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

"""Shared helper methods for Gradebook sub-services."""

from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional, Sequence
import uuid

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.course.enums import ContextualRole
from app.modules.course.exceptions import CourseForbiddenException
from app.modules.course.public_api import CoursePublicService
from app.modules.gradebook.models import (
    CourseGradebookCategory,
    CourseGradebookVersion,
    GradebookColumn,
    GradebookGroup,
)
from app.modules.gradebook.repository import GradebookRepository
from app.modules.gradebook.schemas import GradeColumnResponse, GradeGroupResponse
from app.modules.system.models import User

ZERO = Decimal("0")
HUNDRED = Decimal("100")


class GradebookBaseHelper:
    """Common authorization, locking, and validation helpers."""

    def __init__(self, db: AsyncSession, repo: Optional[GradebookRepository] = None):
        self.db = db
        self.repo = repo or GradebookRepository(db)
        self.course_public = CoursePublicService(db)

    @staticmethod
    def error(status_code: int, code: str, message: str) -> HTTPException:
        return HTTPException(status_code=status_code, detail={"code": code, "message": message})

    async def assert_instructor(self, course_id: uuid.UUID, actor: User) -> None:
        try:
            await self.course_public.assert_course_role(
                course_id,
                actor.id,
                {ContextualRole.INSTRUCTOR, ContextualRole.TA},
                is_admin=getattr(actor, "system_role", "USER") == "ADMIN",
            )
        except CourseForbiddenException as exc:
            raise self.error(403, "E-GB-403", "Bạn không có quyền cấu hình sổ điểm môn học này.") from exc

    async def mark_course_provisional(self, course_id: uuid.UUID) -> None:
        finals = await self.repo.list_final_grades(course_id)
        for final in finals:
            final.is_provisional = True

    async def course_info(self, course_id: uuid.UUID):
        info = await self.course_public.get_course_info(course_id)
        if info is None:
            raise self.error(404, "E-GB-404", "Không tìm thấy môn học.")
        return info

    async def lock_structure(self, course_id: uuid.UUID) -> CourseGradebookVersion:
        key = f"gradebook-structure:{course_id}"
        await self.db.execute(select(func.pg_advisory_xact_lock(func.hashtextextended(key, 0))))
        version = await self.repo.get_structure_version(course_id)
        if version is None:
            version = CourseGradebookVersion(course_id=course_id, structure_version=1)
            self.db.add(version)
            await self.db.flush()
        return version

    async def assert_unlocked(self, course_id: uuid.UUID) -> None:
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"gradebook-final-lock:{course_id}", 0)
        )))
        lock = await self.repo.get_course_lock(course_id, for_update=True)
        if lock and (lock.is_locked or (lock.unlock_expires_at is not None and lock.unlock_expires_at <= datetime.now(timezone.utc))):
            raise self.error(409, "E-GB-LOCKED", "Sổ điểm đã khóa; không thể chỉnh sửa cấu trúc hoặc điểm.")

    @staticmethod
    def group_response(group: GradebookGroup, columns: Sequence[GradebookColumn]) -> GradeGroupResponse:
        active_columns = [column for column in columns if column.is_active]
        allocated = sum((Decimal(str(column.weight_within_group or 0)) for column in active_columns), ZERO)
        return GradeGroupResponse(
            id=group.id,
            group_name=group.group_name,
            category_scope=group.category_key,
            weight_percent=group.weight_percent,
            distribution_mode=group.distribution_mode,
            drop_lowest_count=group.drop_lowest_count,
            is_hurdle=group.is_hurdle,
            hurdle_min_score=None if group.hurdle_min_score is None else Decimal(str(group.hurdle_min_score)),
            is_active=group.is_active,
            version=group.version,
            columns=[
                GradeColumnResponse(
                    id=column.id,
                    group_id=column.group_id,
                    item_type=column.item_type,
                    item_id=column.item_id,
                    title=column.title,
                    max_points=Decimal(str(column.max_points)),
                    weight_within_group=None if column.weight_within_group is None else Decimal(str(column.weight_within_group)),
                    multiplier=None if column.multiplier is None else Decimal(str(column.multiplier)),
                    is_muted=column.is_muted,
                    is_active=column.is_active,
                    version=column.version,
                )
                for column in columns
            ],
            allocated_percent=allocated,
            remaining_percent=max(ZERO, HUNDRED - allocated),
        )

    @staticmethod
    def subweights_ready(
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
        zero_categories: Optional[set[str]] = None,
    ) -> bool:
        ignored = zero_categories or set()
        for group in groups:
            if not group.is_active or group.category_key in ignored:
                continue
            active = [c for c in columns if c.group_id == group.id and c.is_active]
            if group.weight_percent > 0 and not active:
                return False
            if group.distribution_mode == "CUSTOM" and active:
                if any(c.weight_within_group is None for c in active):
                    return False
                if sum((Decimal(str(c.weight_within_group)) for c in active), ZERO) != HUNDRED:
                    return False
                if group.drop_lowest_count:
                    return False
            if group.distribution_mode == "MULTIPLIER" and any(c.multiplier is None for c in active):
                return False
        return True

    @classmethod
    def categories_ready(
        cls,
        categories: Sequence[CourseGradebookCategory],
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
    ) -> bool:
        active_categories = [category for category in categories if category.is_active]
        if len(active_categories) != 4 or sum((Decimal(str(category.weight_percent)) for category in active_categories), ZERO) != HUNDRED:
            return False
        zero_categories = {c.category_key for c in active_categories if Decimal(str(c.weight_percent)) <= ZERO}
        if not cls.subweights_ready(groups, columns, zero_categories):
            return False
        for category in active_categories:
            category_groups = [group for group in groups if group.is_active and group.category_key == category.category_key]
            if category.weight_percent > ZERO and not category_groups:
                return False
            if category_groups and sum((Decimal(str(group.weight_percent)) for group in category_groups), ZERO) != HUNDRED:
                return False
        return True
