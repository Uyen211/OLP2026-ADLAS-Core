# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Transactional Gradebook workflows for structure, scoring, and evidence."""

from datetime import datetime, timezone
from decimal import Decimal
import hashlib
import json
from typing import Dict, List, Optional, Sequence, Tuple
import uuid
from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.enums import ContextualRole
from app.modules.course.exceptions import CourseForbiddenException
from app.modules.course.public_api import CoursePublicService
from app.modules.gradebook.calculation import (
    CalculationResult,
    ColumnInput,
    GradeCalculationError,
    GroupInput,
    calculate_final_grade,
)
from app.modules.gradebook.models import (
    CourseFinalGrade,
    CourseGradebookCategory,
    CourseGradebookVersion,
    Grade,
    GradeAuditLog,
    GradeCalculationComponent,
    GradeCalculationRun,
    GradebookColumn,
    GradebookGroup,
)
from app.modules.gradebook.repository import GradebookRepository
from app.modules.gradebook.schemas import (
    CalculationBreakdownResponse,
    ColumnBreakdownItem,
    GradeCellUpdate,
    GradeCellUpdateResponse,
    GradeColumnCreate,
    GradeColumnResponse,
    GradeColumnUpdate,
    GradeGroupResponse,
    GradeHistoryItem,
    GradebookPageResponse,
    GradebookStructureResponse,
    GradebookStructureUpdate,
    GradeCategoryResponse,
    GroupBreakdownItem,
    GradeColumnCellResponse,
    RecalculateResponse,
    StudentGradeRow,
)
from app.modules.system.models import User

ZERO = Decimal("0")
HUNDRED = Decimal("100")


class GradebookService:
    def __init__(self, db: AsyncSession, repo: Optional[GradebookRepository] = None):
        self.db = db
        self.repo = repo or GradebookRepository(db)
        self.course_public = CoursePublicService(db)

    @staticmethod
    def _error(status_code: int, code: str, message: str) -> HTTPException:
        return HTTPException(status_code=status_code, detail={"code": code, "message": message})

    async def _assert_instructor(self, course_id: uuid.UUID, actor: User) -> None:
        try:
            await self.course_public.assert_course_role(
                course_id,
                actor.id,
                {ContextualRole.INSTRUCTOR, ContextualRole.TA},
                is_admin=getattr(actor, "system_role", "USER") == "ADMIN",
            )
        except CourseForbiddenException as exc:
            raise self._error(403, "E-GB-403", "Bạn không có quyền cấu hình sổ điểm môn học này.") from exc

    async def _mark_course_provisional(self, course_id: uuid.UUID) -> None:
        finals = await self.repo.list_final_grades(course_id)
        for final in finals:
            final.is_provisional = True

    async def _course_info(self, course_id: uuid.UUID):
        info = await self.course_public.get_course_info(course_id)
        if info is None:
            raise self._error(404, "E-GB-404", "Không tìm thấy môn học.")
        return info

    async def _lock_structure(self, course_id: uuid.UUID) -> CourseGradebookVersion:
        key = f"gradebook-structure:{course_id}"
        await self.db.execute(select(func.pg_advisory_xact_lock(func.hashtextextended(key, 0))))
        version = await self.repo.get_structure_version(course_id)
        if version is None:
            version = CourseGradebookVersion(course_id=course_id, structure_version=1)
            self.db.add(version)
            await self.db.flush()
        return version

    async def _assert_unlocked(self, course_id: uuid.UUID) -> None:
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"gradebook-final-lock:{course_id}", 0)
        )))
        lock = await self.repo.get_course_lock(course_id, for_update=True)
        if lock and (lock.is_locked or (lock.unlock_expires_at is not None and lock.unlock_expires_at <= datetime.now(timezone.utc))):
            raise self._error(409, "E-GB-LOCKED", "Sổ điểm đã khóa; không thể chỉnh sửa cấu trúc hoặc điểm.")

    @staticmethod
    def _group_response(group: GradebookGroup, columns: Sequence[GradebookColumn]) -> GradeGroupResponse:
        active_columns = [column for column in columns if column.is_active]
        allocated = sum(
            (Decimal(str(column.weight_within_group or 0)) for column in active_columns),
            ZERO,
        )
        return GradeGroupResponse(
            id=group.id,
            group_name=group.group_name,
            category_scope=group.category_scope,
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

    async def get_structure(self, course_id: uuid.UUID, actor: User) -> GradebookStructureResponse:
        await self._course_info(course_id)
        await self._assert_instructor(course_id, actor)
        groups = await self.repo.list_groups(course_id)
        categories = await self.repo.list_categories(course_id)
        columns = await self.repo.list_columns(course_id)
        version = await self.repo.get_structure_version_for_update(course_id)
        structure_version = version.structure_version if version else 1
        active_weight = sum((Decimal(str(category.weight_percent)) for category in categories if category.is_active), ZERO)
        return GradebookStructureResponse(
            course_id=course_id,
            structure_version=structure_version,
            total_weight=active_weight,
            is_ready=self._categories_ready(categories, groups, columns),
            categories=[GradeCategoryResponse.model_validate(category) for category in categories],
            groups=[self._group_response(group, [c for c in columns if c.group_id == group.id]) for group in groups],
        )

    @staticmethod
    def _categories_ready(
        categories: Sequence[CourseGradebookCategory],
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
    ) -> bool:
        active_categories = [category for category in categories if category.is_active]
        if len(active_categories) != 4 or sum((Decimal(str(category.weight_percent)) for category in active_categories), ZERO) != HUNDRED:
            return False
        if not GradebookService._subweights_ready(groups, columns):
            return False
        for category in active_categories:
            category_groups = [group for group in groups if group.is_active and group.category_scope == category.category_key]
            if category.weight_percent > ZERO and not category_groups:
                return False
            if category_groups and sum((Decimal(str(group.weight_percent)) for group in category_groups), ZERO) != HUNDRED:
                return False
        return True

    @staticmethod
    def _subweights_ready(groups: Sequence[GradebookGroup], columns: Sequence[GradebookColumn]) -> bool:
        for group in groups:
            if not group.is_active:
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

    async def update_structure(
        self,
        course_id: uuid.UUID,
        payload: GradebookStructureUpdate,
        actor: User,
    ) -> GradebookStructureResponse:
        await self._course_info(course_id)
        await self._assert_instructor(course_id, actor)
        await self._assert_unlocked(course_id)
        version = await self._lock_structure(course_id)
        if payload.expected_version != version.structure_version:
            raise self._error(409, "E-GB-VERSION", "Cấu trúc sổ điểm đã được người khác cập nhật. Hãy tải lại trước khi lưu.")
        groups = await self.repo.list_groups(course_id)
        categories = await self.repo.list_categories(course_id)
        old_structure = [
            {
                "id": str(group.id), "group_name": group.group_name,
                "category_scope": group.category_scope, "weight_percent": group.weight_percent,
                "distribution_mode": group.distribution_mode,
                "drop_lowest_count": group.drop_lowest_count,
                "is_hurdle": group.is_hurdle,
                "hurdle_min_score": None if group.hurdle_min_score is None else str(group.hurdle_min_score),
                "is_active": group.is_active, "version": group.version,
            }
            for group in groups
        ]
        old_categories = [
            {"category_key": category.category_key, "display_order": category.display_order,
             "weight_percent": str(category.weight_percent), "is_active": category.is_active,
             "version": category.version}
            for category in categories
        ]
        category_by_key = {category.category_key: category for category in categories}
        category_keys = [item.category_key for item in payload.categories]
        if set(category_keys) != {"assignments", "attendance", "final", "midterm"} or len(category_keys) != 4:
            raise self._error(422, "E-GB-CATEGORY", "Cần cấu hình đúng bốn category assignments, attendance, final, midterm.")
        expected_order = {"assignments": 1, "attendance": 2, "final": 3, "midterm": 4}
        if any(item.display_order != expected_order[item.category_key] for item in payload.categories):
            raise self._error(422, "E-GB-CATEGORY-ORDER", "Thứ tự category phải là assignments, attendance, final, midterm.")
        if any(not item.is_active for item in payload.categories):
            raise self._error(422, "E-GB-CATEGORY-ACTIVE", "Bốn category luôn được giữ trên sổ điểm; dùng trọng số 0% nếu môn không tính category đó.")
        category_total = sum((item.weight_percent for item in payload.categories), ZERO)
        if category_total > HUNDRED:
            raise self._error(422, "E-GB-CATEGORY-WEIGHT", "Tổng trọng số bốn category không được vượt quá 100%.")
        for item in payload.categories:
            category = category_by_key.get(item.category_key)
            if category is None:
                category = CourseGradebookCategory(
                    course_id=course_id, category_key=item.category_key, display_order=item.display_order,
                    weight_percent=item.weight_percent, is_active=item.is_active, version=1,
                )
                self.db.add(category)
            else:
                if item.version != category.version:
                    raise self._error(409, "E-GB-CATEGORY-VERSION", "Trọng số category đã thay đổi. Hãy tải lại trước khi lưu.")
                category.display_order = item.display_order
                category.weight_percent = item.weight_percent
                category.is_active = item.is_active
                category.version += 1
        group_by_id = {group.id: group for group in groups}
        supplied_ids = {item.id for item in payload.groups if item.id is not None}
        if supplied_ids - set(group_by_id):
            raise self._error(404, "E-GB-GROUP", "Một nhóm điểm không thuộc môn học này.")
        category_group_totals: Dict[str, Decimal] = {}
        for item in payload.groups:
            if item.is_active:
                category_group_totals[item.category_scope] = category_group_totals.get(item.category_scope, ZERO) + item.weight_percent
        if any(total > HUNDRED for total in category_group_totals.values()):
            raise self._error(422, "E-GB-01", "Tổng trọng số group trong một category không được vượt quá 100%.")

        seen_ids = set()
        for item in payload.groups:
            name = item.group_name.strip()
            if not name:
                raise self._error(422, "E-GB-GROUP-NAME", "Tên nhóm điểm không được để trống.")
            if item.distribution_mode == "CUSTOM" and item.drop_lowest_count:
                raise self._error(422, "E-GB-MODE", "Không thể kết hợp CUSTOM với bỏ điểm thấp nhất.")
            if item.id is None:
                group = GradebookGroup(
                    course_id=course_id,
                    group_name=name,
                    category_scope=item.category_scope,
                    category_key=item.category_scope,
                    weight_percent=item.weight_percent,
                    distribution_mode=item.distribution_mode,
                    drop_lowest_count=item.drop_lowest_count,
                    is_hurdle=item.is_hurdle,
                    hurdle_min_score=item.hurdle_min_score,
                    is_active=item.is_active,
                    version=1,
                )
                self.db.add(group)
            else:
                if item.id in seen_ids:
                    raise self._error(422, "E-GB-GROUP-DUPLICATE", "Nhóm điểm bị lặp trong yêu cầu.")
                seen_ids.add(item.id)
                group = group_by_id[item.id]
                if item.version != group.version:
                    raise self._error(409, "E-GB-VERSION", "Một nhóm điểm đã thay đổi. Hãy tải lại trước khi lưu.")
                group.group_name = name
                group.category_scope = item.category_scope
                group.category_key = item.category_scope
                group.weight_percent = item.weight_percent
                group.distribution_mode = item.distribution_mode
                group.drop_lowest_count = item.drop_lowest_count
                group.is_hurdle = item.is_hurdle
                group.hurdle_min_score = item.hurdle_min_score
                group.is_active = item.is_active
                group.version += 1

        for old_group in groups:
            if old_group.id not in supplied_ids:
                old_group.is_active = False
                old_group.version += 1

        await self.db.flush()
        new_structure = [
            {
                "id": str(group.id), "group_name": group.group_name,
                "category_scope": group.category_scope, "weight_percent": group.weight_percent,
                "distribution_mode": group.distribution_mode,
                "drop_lowest_count": group.drop_lowest_count,
                "is_hurdle": group.is_hurdle,
                "hurdle_min_score": None if group.hurdle_min_score is None else str(group.hurdle_min_score),
                "is_active": group.is_active, "version": group.version,
            }
            for group in await self.repo.list_groups(course_id)
        ]
        version.structure_version += 1
        await self.repo.add_audit(
            actor_id=actor.id,
            course_id=course_id,
            action_type="STRUCTURE_UPDATED",
            entity_name="GradebookStructure",
            entity_id=course_id,
            old_values={"structure_version": version.structure_version - 1, "categories": old_categories, "groups": old_structure},
            new_values={
                "structure_version": version.structure_version,
                "active_category_weight": category_total,
                "categories": [
                    {"category_key": item.category_key, "weight_percent": str(item.weight_percent), "is_active": item.is_active}
                    for item in payload.categories
                ],
                "groups": new_structure,
            },
            reason=None,
        )
        await self.repo.enqueue_outbox_event(
            "gradebook.structure.updated",
            "CourseGradebook",
            course_id,
            {"course_id": str(course_id), "structure_version": version.structure_version, "total_weight": str(category_total)},
        )
        await self._mark_course_provisional(course_id)
        await self.db.flush()
        await self.db.commit()
        return await self.get_structure(course_id, actor)

    async def create_column(
        self,
        course_id: uuid.UUID,
        group_id: uuid.UUID,
        payload: GradeColumnCreate,
        actor: User,
    ) -> GradeColumnResponse:
        await self._course_info(course_id)
        await self._assert_instructor(course_id, actor)
        await self._assert_unlocked(course_id)
        version = await self._lock_structure(course_id)
        group = await self.repo.get_group(group_id)
        if group is None or group.course_id != course_id or not group.is_active:
            raise self._error(404, "E-GB-GROUP", "Không tìm thấy nhóm điểm đang hoạt động trong môn học.")
        if group.distribution_mode == "CUSTOM":
            if payload.weight_within_group is None or payload.multiplier is not None:
                raise self._error(422, "E-GB-CUSTOM", "Nhóm CUSTOM yêu cầu tỷ lệ phần trăm cho cột mới.")
            existing = [c for c in await self.repo.list_columns(course_id) if c.group_id == group.id and c.is_active]
            allocated = sum((Decimal(str(c.weight_within_group or 0)) for c in existing), ZERO)
            if allocated + payload.weight_within_group > HUNDRED:
                raise self._error(422, "E-GB-08", "Tổng tỷ lệ cột con không được vượt quá 100%.")
        elif group.distribution_mode == "MULTIPLIER":
            if payload.multiplier is None or payload.weight_within_group is not None:
                raise self._error(422, "E-GB-MULTIPLIER", "Nhóm MULTIPLIER yêu cầu hệ số dương cho cột mới.")
        elif payload.weight_within_group is not None or payload.multiplier is not None:
            raise self._error(422, "E-GB-EQUAL", "Nhóm EQUAL không nhận tỷ lệ hoặc hệ số riêng từng cột.")

        column = GradebookColumn(
            course_id=course_id,
            group_id=group.id,
            item_type=payload.item_type.upper(),
            item_id=payload.item_id,
            title=payload.title.strip(),
            max_points=payload.max_points,
            weight_within_group=payload.weight_within_group,
            multiplier=payload.multiplier,
            is_muted=True,
            is_active=True,
            version=1,
        )
        self.db.add(column)
        await self.db.flush()
        group.version += 1
        version.structure_version += 1
        await self.repo.add_audit(
            actor_id=actor.id,
            course_id=course_id,
            column_id=column.id,
            action_type="COLUMN_CREATED",
            entity_name="GradebookColumn",
            entity_id=column.id,
            new_values={"title": column.title, "group_id": str(group.id), "max_points": str(column.max_points)},
            reason=None,
        )
        await self.repo.enqueue_outbox_event(
            "gradebook.column.created", "GradebookColumn", column.id,
            {"course_id": str(course_id), "group_id": str(group.id), "column_id": str(column.id)},
        )
        await self._mark_course_provisional(course_id)
        await self.db.flush()
        await self.db.commit()
        return GradeColumnResponse.model_validate(column)

    async def update_column(
        self,
        course_id: uuid.UUID,
        column_id: uuid.UUID,
        payload: GradeColumnUpdate,
        actor: User,
    ) -> GradeColumnResponse:
        await self._course_info(course_id)
        await self._assert_instructor(course_id, actor)
        await self._assert_unlocked(course_id)
        version = await self._lock_structure(course_id)
        column = await self.repo.get_column(column_id, for_update=True)
        if column is None or column.course_id != course_id:
            raise self._error(404, "E-GB-COLUMN", "Không tìm thấy cột điểm trong môn học.")
        if column.version != payload.expected_version:
            raise self._error(409, "E-GB-VERSION", "Cột điểm đã được cập nhật. Hãy tải lại trước khi lưu.")
        group = await self.repo.get_group(column.group_id)
        changes = payload.model_dump(exclude={"expected_version"}, exclude_unset=True)
        if "is_muted" in changes:
            raise self._error(422, "E-GB-PUBLISH", "Dùng endpoint công bố/ẩn điểm để đổi trạng thái cột.")
        if changes.get("title") is not None:
            changes["title"] = changes["title"].strip()
        for key, value in changes.items():
            setattr(column, key, value)
        if group.distribution_mode == "CUSTOM" and column.is_active:
            active = [c for c in await self.repo.list_columns(course_id) if c.group_id == group.id and c.is_active]
            total = sum((Decimal(str(c.weight_within_group or 0)) for c in active), ZERO)
            if total > HUNDRED:
                raise self._error(422, "E-GB-08", "Tổng tỷ lệ cột con không được vượt quá 100%.")
        if group.distribution_mode == "MULTIPLIER" and column.is_active and column.multiplier is None:
            raise self._error(422, "E-GB-MULTIPLIER", "Cột đang hoạt động trong nhóm MULTIPLIER cần hệ số dương.")
        column.version += 1
        group.version += 1
        version.structure_version += 1
        await self.repo.add_audit(
            actor_id=actor.id,
            course_id=course_id,
            column_id=column.id,
            action_type="COLUMN_UPDATED",
            entity_name="GradebookColumn",
            entity_id=column.id,
            old_values={"version": payload.expected_version},
            new_values={key: str(value) if isinstance(value, Decimal) else value for key, value in changes.items()},
            reason=None,
        )
        await self.repo.enqueue_outbox_event(
            "gradebook.column.updated", "GradebookColumn", column.id,
            {"course_id": str(course_id), "column_id": str(column.id), "structure_version": version.structure_version},
        )
        await self._mark_course_provisional(course_id)
        await self.db.flush()
        await self.db.commit()
        return GradeColumnResponse.model_validate(column)

    async def _load_calculation_inputs(
        self, course_id: uuid.UUID, user_id: uuid.UUID
    ) -> Tuple[List[GradebookGroup], List[GradebookColumn], Dict[uuid.UUID, Grade]]:
        groups = [g for g in await self.repo.list_groups(course_id) if g.is_active]
        group_ids = {g.id for g in groups}
        columns = [
            c for c in await self.repo.list_columns(course_id)
            if c.is_active and c.group_id in group_ids
        ]
        grades = await self.db.execute(
            select(Grade).where(
                Grade.user_id == user_id,
                Grade.column_id.in_([c.id for c in columns]) if columns else False,
            )
        )
        grade_by_column = {grade.column_id: grade for grade in grades.scalars().all()}
        return groups, columns, grade_by_column

    @staticmethod
    def _as_calc_inputs(
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
        grades: Dict[uuid.UUID, Grade],
    ) -> List[GroupInput]:
        inputs: List[GroupInput] = []
        for group in groups:
            group_columns = [c for c in columns if c.group_id == group.id]
            inputs.append(
                GroupInput(
                    group_id=str(group.id),
                    category_scope=group.category_scope,
                    weight_percent=Decimal(str(group.weight_percent)),
                    distribution_mode=group.distribution_mode,
                    columns=[
                        ColumnInput(
                            column_id=str(column.id),
                            max_points=Decimal(str(column.max_points)),
                            score=None if grades.get(column.id) is None else (
                                None if grades[column.id].official_score is None else Decimal(str(grades[column.id].official_score))
                            ),
                            weight_within_group=None if column.weight_within_group is None else Decimal(str(column.weight_within_group)),
                            multiplier=None if column.multiplier is None else Decimal(str(column.multiplier)),
                        )
                        for column in group_columns
                    ],
                    drop_lowest_count=group.drop_lowest_count,
                    is_hurdle=group.is_hurdle,
                    hurdle_min_score=Decimal(str(group.hurdle_min_score if group.hurdle_min_score is not None else 4)),
                )
            )
        return inputs

    @staticmethod
    def _ensure_ready(
        categories: Sequence[CourseGradebookCategory],
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
    ) -> None:
        if not GradebookService._categories_ready(categories, groups, columns):
            raise GradebookService._error(409, "E-GB-100", "Cần đủ 100% category và group trong từng category trước khi tính điểm.")
        if not GradebookService._subweights_ready(groups, columns):
            raise GradebookService._error(409, "E-GB-08", "Cần hoàn tất phân bổ tỷ lệ/hệ số của các cột trước khi tính điểm.")

    @staticmethod
    def _group_breakdown(
        categories: Sequence[CourseGradebookCategory],
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
        grades: Dict[uuid.UUID, Grade],
        result: CalculationResult,
    ) -> List[GroupBreakdownItem]:
        by_id = {item.group_id: item for item in result.groups}
        column_by_id = {str(column.id): column for column in columns}
        category_weights = {category.category_key: Decimal(str(category.weight_percent)) for category in categories}
        return [
            GroupBreakdownItem(
                group_id=group.id,
                group_name=group.group_name,
                category_scope=group.category_scope,
                score_10=by_id[str(group.id)].score_10,
                weight_percent=Decimal(str(group.weight_percent)),
                category_weight_percent=category_weights.get(group.category_scope, ZERO),
                missing_count=by_id[str(group.id)].missing_count,
                dropped_column_ids=list(by_id[str(group.id)].dropped_column_ids),
                hurdle_failed=by_id[str(group.id)].hurdle_failed,
                contribution_to_total=by_id[str(group.id)].contribution_to_total,
                columns=[
                    ColumnBreakdownItem(
                        column_id=uuid.UUID(column.column_id),
                        title=column_by_id[column.column_id].title,
                        item_type=column_by_id[column.column_id].item_type,
                        item_id=column_by_id[column.column_id].item_id,
                        grade_id=grades.get(uuid.UUID(column.column_id)).id if grades.get(uuid.UUID(column.column_id)) else None,
                        grade_version=grades.get(uuid.UUID(column.column_id)).version if grades.get(uuid.UUID(column.column_id)) else 0,
                        source_type=grades.get(uuid.UUID(column.column_id)).source_type if grades.get(uuid.UUID(column.column_id)) else "MISSING",
                        source_ref=grades.get(uuid.UUID(column.column_id)).source_ref if grades.get(uuid.UUID(column.column_id)) else None,
                        submission_id=getattr(grades.get(uuid.UUID(column.column_id)), "submission_id", None) if grades.get(uuid.UUID(column.column_id)) else None,
                        graded_by=grades.get(uuid.UUID(column.column_id)).graded_by if grades.get(uuid.UUID(column.column_id)) else None,
                        graded_at=grades.get(uuid.UUID(column.column_id)).graded_at if grades.get(uuid.UUID(column.column_id)) else None,
                        instructor_feedback=grades.get(uuid.UUID(column.column_id)).instructor_feedback if grades.get(uuid.UUID(column.column_id)) else None,
                        override_reason=grades.get(uuid.UUID(column.column_id)).override_reason if grades.get(uuid.UUID(column.column_id)) else None,
                        late_penalty_applied=Decimal(str(grades.get(uuid.UUID(column.column_id)).late_penalty_applied or 0)) if grades.get(uuid.UUID(column.column_id)) else ZERO,
                        raw_score=column.raw_score,
                        max_points=column.max_points,
                        normalized_score_10=column.normalized_score_10,
                        peer_factor=column.peer_factor,
                        effective_weight_percent=column.effective_weight_percent,
                        contribution_to_group=column.contribution_to_group,
                        contribution_to_total=(column.contribution_to_group * Decimal(str(group.weight_percent)) / HUNDRED
                                               * category_weights.get(group.category_scope, ZERO) / HUNDRED),
                        is_missing=column.is_missing,
                        is_dropped=column.is_dropped,
                    )
                    for column in by_id[str(group.id)].columns
                ],
            )
            for group in groups
        ]

    async def _record_calculation_run(
        self,
        *,
        course_id: uuid.UUID,
        user_id: uuid.UUID,
        categories: Sequence[CourseGradebookCategory],
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
        grades: Dict[uuid.UUID, Grade],
        result: CalculationResult,
        structure_version: int,
        calculation_version: int,
        triggered_by: str,
        calculated_at: datetime,
    ) -> GradeCalculationRun:
        digest = self._input_digest(categories, groups, columns, grades, structure_version)
        hurdle_status = (
            "FAILED" if result.hurdle_failed
            else "PASSED" if any(group.is_hurdle for group in groups)
            else "NOT_APPLICABLE"
        )
        run = GradeCalculationRun(
            course_id=course_id,
            user_id=user_id,
            structure_version=structure_version,
            calculation_version=calculation_version,
            input_digest_sha256=digest,
            process_score_10=result.process_score_10,
            final_score_10=result.final_score_10,
            total_score_10=result.total_score_10,
            system_total_score_10=result.total_score_10,
            official_total_score_10=None,
            assignments_score_10=result.category_scores_10.get("assignments"),
            attendance_score_10=result.category_scores_10.get("attendance"),
            midterm_score_10=result.category_scores_10.get("midterm"),
            final_category_score_10=result.category_scores_10.get("final"),
            letter_grade=result.letter_grade,
            gpa_4=result.gpa_4,
            hurdle_status=hurdle_status,
            is_provisional=result.is_provisional,
            missing_count=result.missing_columns_count,
            category_breakdown=[
                {"category_key": category.category_key, "display_order": category.display_order,
                 "weight_percent": str(category.weight_percent),
                 "score_10": str(result.category_scores_10.get(category.category_key))
                 if result.category_scores_10.get(category.category_key) is not None else None,
                 "contribution_to_total": str(result.category_contributions.get(category.category_key, ZERO))}
                for category in categories
            ],
            triggered_by=triggered_by,
            calculated_at=calculated_at,
        )
        self.db.add(run)
        await self.db.flush()
        group_results = {item.group_id: item for item in result.groups}
        column_by_id = {str(item.id): item for item in columns}
        for group in groups:
            group_result = group_results[str(group.id)]
            self.db.add(GradeCalculationComponent(
                run_id=run.id,
                group_id=group.id,
                source_level="GROUP",
                source_type="GRADEBOOK_GROUP",
                source_id=group.id,
                group_title=group.group_name,
                normalized_score_10=group_result.score_10,
                group_weight=group.weight_percent,
                contribution_to_total=group_result.contribution_to_total,
                is_hurdle_source=group.is_hurdle,
                explanation_json={
                    "category_scope": group.category_scope,
                    "distribution_mode": group.distribution_mode,
                    "rounding_rule": "ROUND_HALF_UP_1DP",
                    "dropped_column_ids": list(group_result.dropped_column_ids),
                },
            ))
            for column_result in group_result.columns:
                source_column = column_by_id.get(column_result.column_id)
                if source_column is None:
                    continue
                contribution_to_total = column_result.contribution_to_group * Decimal(str(group.weight_percent)) / HUNDRED
                source_grade = grades.get(source_column.id)
                self.db.add(GradeCalculationComponent(
                    run_id=run.id,
                    group_id=group.id,
                    column_id=source_column.id,
                    source_level="COLUMN",
                    source_type=source_grade.source_type if source_grade else "MISSING",
                    source_id=source_grade.source_ref if source_grade and source_grade.source_ref else source_column.item_id,
                    group_title=group.group_name,
                    column_title=source_column.title,
                    raw_score=column_result.raw_score,
                    max_points=column_result.max_points,
                    normalized_score_10=column_result.normalized_score_10,
                    component_weight=column_result.effective_weight_percent,
                    group_weight=group.weight_percent,
                    peer_factor=column_result.peer_factor,
                    late_penalty=source_grade.late_penalty_applied if source_grade else None,
                    contribution_to_group=column_result.contribution_to_group,
                    contribution_to_total=contribution_to_total,
                    is_missing=column_result.is_missing,
                    is_dropped=column_result.is_dropped,
                    is_hurdle_source=group.is_hurdle,
                    explanation_json={
                        "category_scope": group.category_scope,
                        "distribution_mode": group.distribution_mode,
                        "rounding_rule": "ROUND_HALF_UP_1DP",
                        "grade_id": str(source_grade.id) if source_grade else None,
                        "grade_version": source_grade.version if source_grade else None,
                        "item_type": source_column.item_type,
                        "item_id": str(source_column.item_id) if source_column.item_id else None,
                        "source_ref": str(source_grade.source_ref) if source_grade and source_grade.source_ref else None,
                        "graded_by": str(source_grade.graded_by) if source_grade and source_grade.graded_by else None,
                        "graded_at": source_grade.graded_at.isoformat() if source_grade and source_grade.graded_at else None,
                        "feedback": source_grade.instructor_feedback if source_grade else None,
                        "override_reason": source_grade.override_reason if source_grade else None,
                        "late_penalty_applied": str(source_grade.late_penalty_applied or 0) if source_grade else "0",
                    },
                ))
        return run

    @classmethod
    def _input_digest(
        cls,
        categories: Sequence[CourseGradebookCategory],
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
        grades: Dict[uuid.UUID, Grade],
        structure_version: int,
    ) -> str:
        inputs = cls._as_calc_inputs(groups, columns, grades)
        snapshot = {
            "structure_version": structure_version,
            "categories": [
                {"key": category.category_key, "weight_percent": category.weight_percent, "active": category.is_active}
                for category in categories
            ],
            "groups": [
                {
                    "group_id": group.group_id,
                    "scope": group.category_scope,
                    "weight_percent": group.weight_percent,
                    "distribution_mode": group.distribution_mode,
                    "drop_lowest_count": group.drop_lowest_count,
                    "is_hurdle": group.is_hurdle,
                    "hurdle_min_score": group.hurdle_min_score,
                    "columns": [
                        {
                            "column_id": column.column_id,
                            "max_points": column.max_points,
                            "score": column.score,
                            "weight_within_group": column.weight_within_group,
                            "multiplier": column.multiplier,
                            "peer_factor": column.peer_factor,
                        }
                        for column in group.columns
                    ],
                }
                for group in inputs
            ],
        }
        return hashlib.sha256(
            json.dumps(snapshot, sort_keys=True, separators=(",", ":"), default=str).encode("utf-8")
        ).hexdigest()

    async def _calculate_one(
        self,
        course_id: uuid.UUID,
        user_id: uuid.UUID,
        categories: Sequence[CourseGradebookCategory],
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
        grades: Dict[uuid.UUID, Grade],
    ) -> CalculationResult:
        inputs = self._as_calc_inputs(groups, columns, grades)
        self._ensure_ready(categories, groups, columns)
        try:
            category_weights = {category.category_key: Decimal(str(category.weight_percent)) for category in categories}
            return calculate_final_grade(inputs, category_weights=category_weights)
        except GradeCalculationError as exc:
            raise self._error(422, "E-GB-CALC", str(exc)) from exc

    async def get_breakdown(
        self, course_id: uuid.UUID, user_id: uuid.UUID, actor: User
    ) -> CalculationBreakdownResponse:
        await self._course_info(course_id)
        await self._assert_instructor(course_id, actor)
        students = await self.course_public.list_active_students(course_id)
        if user_id not in {student.user_id for student in students}:
            raise self._error(404, "E-GB-STUDENT", "Không tìm thấy sinh viên đang học môn này.")
        groups, columns, grades = await self._load_calculation_inputs(course_id, user_id)
        categories = await self.repo.list_categories(course_id)
        result = await self._calculate_one(course_id, user_id, categories, groups, columns, grades)
        version = await self.repo.get_structure_version(course_id)
        structure_version = version.structure_version if version else 1
        current_digest = self._input_digest(categories, groups, columns, grades, structure_version)
        persisted = await self.db.execute(
            select(GradeCalculationRun)
            .where(GradeCalculationRun.course_id == course_id, GradeCalculationRun.user_id == user_id)
            .order_by(GradeCalculationRun.calculation_version.desc())
            .limit(1)
        )
        latest_run = persisted.scalar_one_or_none()
        return CalculationBreakdownResponse(
            course_id=course_id,
            user_id=user_id,
            process_score_10=result.process_score_10,
            final_score_10=result.final_score_10,
            total_score_10=result.total_score_10,
            letter_grade=result.letter_grade,
            gpa_4=result.gpa_4,
            hurdle_failed=result.hurdle_failed,
            exam_banned=result.exam_banned,
            is_provisional=result.is_provisional,
            missing_columns_count=result.missing_columns_count,
            calculation_run_id=None if latest_run is None else latest_run.id,
            input_digest_sha256=None if latest_run is None else latest_run.input_digest_sha256,
            current_input_digest_sha256=current_digest,
            calculation_is_current=latest_run is not None and latest_run.input_digest_sha256 == current_digest,
            categories=[
                {"category_key": category.category_key, "display_order": category.display_order,
                 "weight_percent": Decimal(str(category.weight_percent)),
                 "score_10": result.category_scores_10.get(category.category_key),
                 "contribution_to_total": result.category_contributions.get(category.category_key, ZERO)}
                for category in categories
            ],
            groups=self._group_breakdown(categories, groups, columns, grades, result),
        )

    async def recalculate(self, course_id: uuid.UUID, actor: User) -> RecalculateResponse:
        await self._course_info(course_id)
        await self._assert_instructor(course_id, actor)
        await self._assert_unlocked(course_id)
        categories = await self.repo.list_categories(course_id)
        groups = [g for g in await self.repo.list_groups(course_id) if g.is_active]
        columns_all = await self.repo.list_columns(course_id)
        columns = [c for c in columns_all if c.is_active and c.group_id in {g.id for g in groups}]
        self._ensure_ready(categories, groups, columns)
        students = await self.course_public.list_active_students(course_id)
        all_grades = await self.repo.list_grades(course_id)
        grade_map: Dict[Tuple[uuid.UUID, uuid.UUID], Grade] = {
            (grade.user_id, grade.column_id): grade for grade in all_grades
        }
        now = datetime.now(timezone.utc)
        version = await self.repo.get_structure_version_for_update(course_id)
        structure_version = version.structure_version if version else 1
        provisional = 0
        for student in students:
            cells = {column.id: grade_map[(student.user_id, column.id)] for column in columns if (student.user_id, column.id) in grade_map}
            result = await self._calculate_one(course_id, student.user_id, categories, groups, columns, cells)
            if result.is_provisional:
                provisional += 1
            final = await self.db.get(CourseFinalGrade, (course_id, student.user_id))
            if final is None:
                final = CourseFinalGrade(course_id=course_id, user_id=student.user_id, calculation_version=0)
                self.db.add(final)
            final.process_score_10 = result.process_score_10
            final.final_score_10 = result.final_score_10
            final.category_scores = {
                key: None if value is None else str(value)
                for key, value in result.category_scores_10.items()
            }
            final.total_score_10 = result.total_score_10
            final.system_total_score_10 = result.total_score_10
            final.official_total_score_10 = None
            final.status = "PROVISIONAL" if result.is_provisional else "PROPOSED"
            final.assignments_score_10 = result.category_scores_10.get("assignments")
            final.attendance_score_10 = result.category_scores_10.get("attendance")
            final.midterm_score_10 = result.category_scores_10.get("midterm")
            final.final_category_score_10 = result.category_scores_10.get("final")
            final.total_decision_status = "PROVISIONAL" if result.is_provisional else "READY_FOR_REVIEW"
            final.gpa_4 = result.gpa_4
            final.letter_grade = result.letter_grade
            final.hurdle_status = (
                "FAILED" if result.hurdle_failed
                else "PASSED" if any(g.is_hurdle for g in groups)
                else "NOT_APPLICABLE"
            )
            final.is_provisional = result.is_provisional
            final.calculation_version = (final.calculation_version or 0) + 1
            final.calculated_at = now
            await self._record_calculation_run(
                course_id=course_id,
                user_id=student.user_id,
                categories=categories,
                groups=groups,
                columns=columns,
                grades=cells,
                result=result,
                structure_version=structure_version,
                calculation_version=final.calculation_version,
                triggered_by="RECALCULATE",
                calculated_at=now,
            )

        await self.repo.add_audit(
            actor_id=actor.id,
            course_id=course_id,
            action_type="COURSE_RECALCULATED",
            entity_name="CourseFinalGrade",
            entity_id=course_id,
            old_values=None,
            new_values={"students_calculated": len(students), "structure_version": structure_version},
            reason=None,
        )
        await self.repo.enqueue_outbox_event(
            "gradebook.course.calculated", "CourseFinalGrade", course_id,
            {"course_id": str(course_id), "students_calculated": len(students), "structure_version": structure_version, "calculated_at": now.isoformat()},
        )
        await self.db.flush()
        await self.db.commit()
        return RecalculateResponse(
            course_id=course_id,
            students_calculated=len(students),
            is_provisional_count=provisional,
            structure_version=structure_version,
            calculated_at=now,
        )

    async def get_gradebook(self, course_id: uuid.UUID, actor: User) -> GradebookPageResponse:
        info = await self._course_info(course_id)
        await self._assert_instructor(course_id, actor)
        structure = await self.get_structure(course_id, actor)
        groups = [g for g in await self.repo.list_groups(course_id) if g.is_active]
        columns_all = await self.repo.list_columns(course_id)
        columns = [c for c in columns_all if c.is_active and c.group_id in {g.id for g in groups}]
        grades = await self.repo.list_grades(course_id)
        grade_map = {(grade.user_id, grade.column_id): grade for grade in grades}
        finals = await self.repo.list_final_grades(course_id)
        final_map = {item.user_id: item for item in finals}
        enrollments = await self.course_public.list_active_students(course_id)
        rows: List[StudentGradeRow] = []
        for student in enrollments:
            cells = {
                str(column.id): GradeColumnCellResponse(
                    grade_id=grade_map[(student.user_id, column.id)].id,
                    official_score=None if grade_map[(student.user_id, column.id)].official_score is None else Decimal(str(grade_map[(student.user_id, column.id)].official_score)),
                    proposed_ai_score=None if grade_map[(student.user_id, column.id)].proposed_ai_score is None else Decimal(str(grade_map[(student.user_id, column.id)].proposed_ai_score)),
                    is_overridden=grade_map[(student.user_id, column.id)].is_overridden,
                    version=grade_map[(student.user_id, column.id)].version,
                )
                for column in columns
                if (student.user_id, column.id) in grade_map
            }
            final = final_map.get(student.user_id)
            missing_count = sum(
                1 for column in columns
                if (student.user_id, column.id) not in grade_map
                or grade_map[(student.user_id, column.id)].official_score is None
            )
            rows.append(
                StudentGradeRow(
                    user_id=student.user_id,
                    user_code=student.user_code,
                    full_name=student.full_name,
                    email=student.email,
                    cells=cells,
                    category_scores={
                        category.category_key: (
                            None if final is None or final.category_scores.get(category.category_key) is None
                            else Decimal(str(final.category_scores[category.category_key]))
                        )
                        for category in structure.categories
                    },
                    process_score_10=None if final is None else final.process_score_10,
                    final_score_10=None if final is None else final.final_score_10,
                    total_score_10=None if final is None else final.total_score_10,
                    gpa_4=None if final is None else final.gpa_4,
                    letter_grade=None if final is None else final.letter_grade,
                    hurdle_status="NOT_APPLICABLE" if final is None else final.hurdle_status,
                    is_provisional=True if final is None else final.is_provisional,
                    missing_columns_count=missing_count,
                )
            )
        calculated_at = max((item.calculated_at for item in finals), default=None)
        return GradebookPageResponse(
            course_id=course_id,
            course_name=info.name,
            structure_version=structure.structure_version,
            total_weight=structure.total_weight,
            is_ready=structure.is_ready,
            categories=structure.categories,
            groups=[group for group in structure.groups if group.is_active],
            students=rows,
            calculated_at=calculated_at,
        )

    async def update_cell(
        self, course_id: uuid.UUID, payload: GradeCellUpdate, actor: User
    ) -> GradeCellUpdateResponse:
        await self._course_info(course_id)
        await self._assert_instructor(course_id, actor)
        await self._assert_unlocked(course_id)
        column = await self.repo.get_column(payload.column_id, for_update=True)
        if column is None or column.course_id != course_id or not column.is_active:
            raise self._error(404, "E-GB-COLUMN", "Không tìm thấy cột điểm đang hoạt động.")
        students = await self.course_public.list_active_students(course_id)
        if payload.user_id not in {student.user_id for student in students}:
            raise self._error(404, "E-GB-STUDENT", "Không tìm thấy sinh viên đang học môn này.")
        if payload.official_score is not None and payload.official_score > Decimal(str(column.max_points)):
            raise self._error(422, "E-CALC-02", "Điểm phải nằm trong thang 0 đến điểm tối đa của cột.")
        grade = await self.repo.get_grade(column.id, payload.user_id, for_update=True)
        current_version = grade.version if grade else 0
        if payload.expected_version != current_version:
            raise self._error(409, "E-GB-VERSION", "Ô điểm đã được cập nhật. Tải lại giá trị mới nhất trước khi lưu.")
        lock = await self.repo.get_course_lock(course_id, for_update=True)
        if lock and (lock.is_locked or (lock.unlock_expires_at is not None and lock.unlock_expires_at <= datetime.now(timezone.utc))):
            raise self._error(409, "E-GB-LOCKED", "Sổ điểm đã khóa; không thể chỉnh sửa điểm.")

        old_score = None if grade is None or grade.official_score is None else Decimal(str(grade.official_score))
        if grade is None:
            grade = Grade(column_id=column.id, user_id=payload.user_id, version=0)
            self.db.add(grade)
        grade.official_score = payload.official_score
        grade.graded_by = actor.id
        grade.graded_at = datetime.now(timezone.utc)
        grade.source_type = "MANUAL"
        grade.source_ref = None
        grade.version = current_version + 1
        grade.is_overridden = grade.proposed_ai_score is not None or old_score != payload.official_score
        grade.override_reason = payload.reason
        await self.db.flush()
        await self.repo.add_audit(
            actor_id=actor.id,
            course_id=course_id,
            student_id=payload.user_id,
            column_id=column.id,
            grade_id=grade.id,
            action_type="SCORE_CLEARED" if payload.official_score is None else "SCORE_UPDATED",
            entity_name="Grade",
            entity_id=grade.id,
            old_score=old_score,
            new_score=payload.official_score,
            old_values={"version": current_version},
            new_values={"version": grade.version, "is_overridden": grade.is_overridden},
            reason=payload.reason,
            correlation_id=payload.correlation_id,
        )
        await self.repo.enqueue_outbox_event(
            "gradebook.grade.updated", "Grade", grade.id,
            {"course_id": str(course_id), "column_id": str(column.id), "user_id": str(payload.user_id), "official_score": None if payload.official_score is None else str(payload.official_score), "version": grade.version},
        )
        groups, columns, grades = await self._load_calculation_inputs(course_id, payload.user_id)
        categories = await self.repo.list_categories(course_id)
        if self._categories_ready(categories, groups, columns):
            result = await self._calculate_one(course_id, payload.user_id, categories, groups, columns, grades)
            final = await self.db.get(CourseFinalGrade, (course_id, payload.user_id))
            if final is None:
                final = CourseFinalGrade(course_id=course_id, user_id=payload.user_id, calculation_version=0)
                self.db.add(final)
            final.process_score_10 = result.process_score_10
            final.final_score_10 = result.final_score_10
            final.category_scores = {
                key: None if value is None else str(value)
                for key, value in result.category_scores_10.items()
            }
            final.total_score_10 = result.total_score_10
            final.system_total_score_10 = result.total_score_10
            final.official_total_score_10 = None
            final.status = "PROVISIONAL" if result.is_provisional else "PROPOSED"
            final.assignments_score_10 = result.category_scores_10.get("assignments")
            final.attendance_score_10 = result.category_scores_10.get("attendance")
            final.midterm_score_10 = result.category_scores_10.get("midterm")
            final.final_category_score_10 = result.category_scores_10.get("final")
            final.total_decision_status = "PROVISIONAL" if result.is_provisional else "READY_FOR_REVIEW"
            final.gpa_4 = result.gpa_4
            final.letter_grade = result.letter_grade
            final.hurdle_status = (
                "FAILED" if result.hurdle_failed
                else "PASSED" if any(group.is_hurdle for group in groups)
                else "NOT_APPLICABLE"
            )
            final.is_provisional = result.is_provisional
            final.calculation_version = (final.calculation_version or 0) + 1
            calculated_at = datetime.now(timezone.utc)
            final.calculated_at = calculated_at
            version = await self.repo.get_structure_version(course_id)
            await self._record_calculation_run(
                course_id=course_id,
                user_id=payload.user_id,
                categories=categories,
                groups=groups,
                columns=columns,
                grades=grades,
                result=result,
                structure_version=version.structure_version if version else 1,
                calculation_version=final.calculation_version,
                triggered_by="GRADE_UPDATED",
                calculated_at=calculated_at,
            )
        await self.db.flush()
        await self.db.commit()
        final = await self.db.get(CourseFinalGrade, (course_id, payload.user_id))
        return GradeCellUpdateResponse(
            grade_id=grade.id,
            column_id=column.id,
            user_id=payload.user_id,
            official_score=payload.official_score,
            version=grade.version,
            total_score_10=None if final is None else final.total_score_10,
        )

    async def get_history(
        self, course_id: uuid.UUID, user_id: uuid.UUID, column_id: uuid.UUID, actor: User
    ) -> List[GradeHistoryItem]:
        await self._course_info(course_id)
        await self._assert_instructor(course_id, actor)
        column = await self.repo.get_column(column_id)
        if column is None or column.course_id != course_id:
            raise self._error(404, "E-GB-COLUMN", "Không tìm thấy cột điểm trong môn học.")
        result = await self.db.execute(
            select(GradeAuditLog)
            .where(GradeAuditLog.course_id == course_id, GradeAuditLog.student_id == user_id, GradeAuditLog.column_id == column_id)
            .order_by(GradeAuditLog.created_at.desc())
        )
        return [
            GradeHistoryItem(
                id=item.id,
                action_type=item.action_type,
                old_score=item.old_score,
                new_score=item.new_score,
                reason=item.reason,
                actor_id=item.actor_id,
                created_at=item.created_at,
            )
            for item in result.scalars().all()
        ]
