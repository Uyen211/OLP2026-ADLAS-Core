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

"""Excel template generation and manual column resolution for Gradebook."""

from __future__ import annotations

import io
import uuid
from decimal import Decimal
from typing import Dict

from openpyxl import Workbook
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.course.models import CourseEnrollment
from app.modules.gradebook.models import GradebookColumn, GradebookGroup
from app.modules.system.models import User

CATEGORY_LABELS: Dict[str, str] = {
    "attendance": "Chuyên cần",
    "assignments": "Bài tập",
    "midterm": "Giữa kỳ",
    "final": "Cuối kỳ",
}

LABEL_TO_CATEGORY: Dict[str, str] = {
    "chuyên cần": "attendance",
    "diem chuyen can": "attendance",
    "điểm chuyên cần": "attendance",
    "attendance": "attendance",
    "bài tập": "assignments",
    "diem bai tap": "assignments",
    "điểm bài tập": "assignments",
    "assignments": "assignments",
    "giữa kỳ": "midterm",
    "diem giua ky": "midterm",
    "điểm giữa kỳ": "midterm",
    "midterm": "midterm",
    "cuối kỳ": "final",
    "diem cuoi ky": "final",
    "điểm cuối kỳ": "final",
    "final": "final",
}


class ExcelTemplateService:
    """Builds Excel import templates and resolves manual category columns."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def ensure_manual_column(
        self, course_id: uuid.UUID, category_key: str
    ) -> GradebookColumn:
        """Return an existing active column in category or create a default MANUAL column."""
        col_res = await self.db.execute(
            select(GradebookColumn)
            .join(GradebookGroup, GradebookColumn.group_id == GradebookGroup.id)
            .where(
                GradebookColumn.course_id == course_id,
                GradebookGroup.category_scope == category_key,
                GradebookColumn.is_active.is_(True),
                GradebookGroup.is_active.is_(True),
            )
            .order_by(GradebookColumn.title)
        )
        existing = col_res.scalars().first()
        if existing is not None:
            return existing

        grp_res = await self.db.execute(
            select(GradebookGroup).where(
                GradebookGroup.course_id == course_id,
                GradebookGroup.category_scope == category_key,
                GradebookGroup.is_active.is_(True),
            )
        )
        groups_in_cat = grp_res.scalars().all()
        group = groups_in_cat[0] if groups_in_cat else None
        if group is None:
            group = GradebookGroup(
                id=uuid.uuid4(),
                course_id=course_id,
                group_name=CATEGORY_LABELS.get(category_key, category_key),
                category_scope=category_key,
                category_key=category_key,
                weight_percent=Decimal("100"),
                distribution_mode="EQUAL",
                drop_lowest_count=0,
                is_hurdle=category_key == "final",
                hurdle_min_score=Decimal("4.0") if category_key == "final" else None,
                is_active=True,
                version=1,
            )
            self.db.add(group)
            await self.db.flush()
        elif sum((Decimal(str(g.weight_percent or 0)) for g in groups_in_cat), Decimal("0")) == Decimal("0"):
            # Self-heal legacy auto-created 0%-weight manual group so recalculation can run.
            group.weight_percent = Decimal("100")
            await self.db.flush()

        column = GradebookColumn(
            id=uuid.uuid4(),
            course_id=course_id,
            group_id=group.id,
            item_type="MANUAL",
            title=f"{CATEGORY_LABELS.get(category_key, category_key)}",
            max_points=Decimal("10"),
            is_muted=False,
            is_active=True,
            version=1,
        )
        self.db.add(column)
        await self.db.flush()
        return column

    async def build_import_template(self, course_id: uuid.UUID) -> bytes:
        """Build an Excel template pre-filled with enrolled students' MSSV and full_name."""
        enroll_res = await self.db.execute(
            select(User.user_code, User.full_name, User.email)
            .join(CourseEnrollment, CourseEnrollment.user_id == User.id)
            .where(
                CourseEnrollment.course_id == course_id,
                CourseEnrollment.contextual_role == "STUDENT",
                CourseEnrollment.enrollment_status == "ACTIVE",
            )
            .order_by(User.user_code, User.full_name)
        )
        students = enroll_res.all()

        col_res = await self.db.execute(
            select(GradebookColumn.title)
            .where(
                GradebookColumn.course_id == course_id,
                GradebookColumn.is_active.is_(True),
            )
            .order_by(GradebookColumn.title)
        )
        column_titles = [row[0] for row in col_res.all()]
        if not column_titles:
            column_titles = ["Chuyên cần", "Bài tập", "Giữa kỳ", "Cuối kỳ"]

        wb = Workbook()
        ws = wb.active
        ws.title = "NhapDiem"
        ws.append(["Mã sinh viên", "Họ và tên", *column_titles])
        for user_code, full_name, email in students:
            ws.append([user_code or email, full_name, *["" for _ in column_titles]])

        buf = io.BytesIO()
        wb.save(buf)
        return buf.getvalue()
