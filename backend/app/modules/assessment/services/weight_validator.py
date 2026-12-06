# A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Gradebook group remaining weight validation for assignments and milestones."""

from decimal import Decimal
from typing import Iterable, Optional
import uuid
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.assessment.models import Assignment, AssignmentMilestone
from app.modules.gradebook.models import GradebookColumn, GradebookGroup

_CATEGORY_TO_SCOPE = {
    "ASSIGNMENT": "assignments",
    "HOMEWORK": "assignments",
    "MIDTERM": "midterm",
    "FINAL": "final",
}


def category_to_scope(category: Optional[str]) -> Optional[str]:
    if not category:
        return None
    upper = category.upper()
    if upper == "PRACTICE":
        return None
    return _CATEGORY_TO_SCOPE.get(upper, "assignments")


async def validate_grade_group_weights(
    db: AsyncSession,
    course_id: uuid.UUID,
    allocations: Iterable[tuple[Optional[str], Decimal]],
    *,
    exclude_ids: set[uuid.UUID] | None = None,
) -> None:
    """Ensure allocated weights per gradebook group do not exceed 100%."""
    by_scope: dict[str, Decimal] = {}
    for category, weight in allocations:
        scope = category_to_scope(category)
        if scope is None or weight is None or weight <= 0:
            continue
        by_scope[scope] = by_scope.get(scope, Decimal("0")) + Decimal(str(weight))

    if not by_scope:
        return

    excluded = exclude_ids or set()
    for scope, requested_weight in by_scope.items():
        group = await db.scalar(
            select(GradebookGroup)
            .where(
                GradebookGroup.course_id == course_id,
                GradebookGroup.category_scope == scope,
                GradebookGroup.is_active.is_(True),
            )
            .order_by(GradebookGroup.id.asc())
            .limit(1)
        )
        if group is None:
            if requested_weight > Decimal("100"):
                raise HTTPException(
                    status_code=422,
                    detail={
                        "code": "E-ASN-05",
                        "message": f"Tổng trọng số trong cùng nhóm điểm không được vượt quá 100% (đang nhập {requested_weight}%).",
                    },
                )
            continue

        cols = (
            await db.execute(
                select(GradebookColumn).where(
                    GradebookColumn.group_id == group.id,
                    GradebookColumn.is_active.is_(True),
                    GradebookColumn.weight_within_group.is_not(None),
                )
            )
        ).scalars().all()
        used = sum(
            (
                Decimal(str(c.weight_within_group))
                for c in cols
                if not (c.item_type == "ASSIGNMENT" and c.item_id in excluded)
            ),
            Decimal("0"),
        )
        if used + requested_weight > Decimal("100"):
            remaining = max(Decimal("0"), Decimal("100") - used)
            raise HTTPException(
                status_code=422,
                detail={
                    "code": "E-ASN-05",
                    "message": (
                        f"Nhóm điểm '{group.group_name}' chỉ còn trống {remaining:g}% "
                        f"(đã dùng {used:g}%), không thể phân bổ thêm {requested_weight:g}%."
                    ),
                },
            )


async def resolve_or_create_gradebook_group(
    db: AsyncSession, course_id: uuid.UUID, category_raw: Optional[str], has_weight: bool
) -> GradebookGroup:
    expected_scope = {
        "ASSIGNMENT": "assignments",
        "HOMEWORK": "assignments",
        "MIDTERM": "midterm",
        "FINAL": "final",
    }.get((category_raw or "").upper(), "assignments")
    group = await db.scalar(
        select(GradebookGroup)
        .where(
            GradebookGroup.course_id == course_id,
            GradebookGroup.category_scope == expected_scope,
            GradebookGroup.is_active.is_(True),
        )
        .order_by(GradebookGroup.id.asc())
        .limit(1)
    )
    if not isinstance(group, GradebookGroup):
        labels = {"assignments": "Bài tập", "midterm": "Giữa kỳ", "final": "Cuối kỳ"}
        group = GradebookGroup(
            course_id=course_id,
            group_name=labels.get(expected_scope, "Bài tập"),
            category_scope=expected_scope,
            category_key=expected_scope,
            weight_percent=Decimal("100"),
            distribution_mode="CUSTOM" if has_weight else "EQUAL",
            is_active=True,
            version=1,
        )
        db.add(group)
        await db.flush()
    return group


async def sync_assignment_gradebook_columns(db: AsyncSession, assignment: Assignment) -> None:
    from app.modules.gradebook.public_api import GradebookPublicService
    public_gb = GradebookPublicService(db)
    ms_rows = list((await db.execute(
        select(AssignmentMilestone)
        .where(AssignmentMilestone.assignment_id == assignment.id)
        .order_by(AssignmentMilestone.sort_order.asc())
    )).scalars().all())

    if (assignment.submission_schedule_mode or "SINGLE").upper() == "MILESTONES":
        await public_gb.deactivate_source_columns(
            course_id=assignment.course_id, item_type="ASSIGNMENT", item_ids=[assignment.id]
        )
        ungraded_ids = [
            ms.id for ms in ms_rows if not ms.is_graded or (ms.grade_category or "").upper() == "PRACTICE"
        ]
        await public_gb.deactivate_source_columns(
            course_id=assignment.course_id, item_type="ASSIGNMENT", item_ids=ungraded_ids
        )
        for ms in ms_rows:
            if not ms.is_graded or (ms.grade_category or "").upper() == "PRACTICE":
                continue
            grp = await resolve_or_create_gradebook_group(db, assignment.course_id, ms.grade_category, ms.weight_percent is not None)
            w = Decimal(str(ms.weight_percent)) if ms.weight_percent is not None and ms.weight_percent > 0 else None
            await public_gb.register_source_column(
                course_id=assignment.course_id,
                group_id=grp.id,
                item_type="ASSIGNMENT",
                item_id=ms.id,
                title=f"{assignment.title} — {ms.title}",
                max_points=Decimal(str(assignment.max_points or 10)),
                weight_within_group=w,
            )
        return

    await public_gb.deactivate_source_columns(
        course_id=assignment.course_id, item_type="ASSIGNMENT", item_ids=[ms.id for ms in ms_rows]
    )
    if not (assignment.is_graded and assignment.grade_category != "PRACTICE"):
        await public_gb.deactivate_source_columns(
            course_id=assignment.course_id, item_type="ASSIGNMENT", item_ids=[assignment.id]
        )
        return
    if not assignment.grade_group_id:
        group = await resolve_or_create_gradebook_group(db, assignment.course_id, assignment.grade_category, assignment.weight_percent is not None)
        assignment.grade_group_id = group.id
    group = await db.get(GradebookGroup, assignment.grade_group_id)
    if group is None or group.course_id != assignment.course_id:
        raise HTTPException(status_code=422, detail="Nhóm điểm đã chọn không hợp lệ cho lớp học phần này.")
    weight = Decimal(str(assignment.weight_percent)) if assignment.weight_percent is not None else None
    await public_gb.register_source_column(
        course_id=assignment.course_id,
        group_id=assignment.grade_group_id,
        item_type="ASSIGNMENT",
        item_id=assignment.id,
        title=assignment.title,
        max_points=Decimal(str(assignment.max_points)),
        weight_within_group=weight,
    )
