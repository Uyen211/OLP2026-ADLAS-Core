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

"""Gradebook structure configuration service (categories, groups, columns)."""

from decimal import Decimal
from typing import Dict
import uuid

from app.modules.gradebook.models import (
    CourseGradebookCategory,
    GradebookColumn,
    GradebookGroup,
)
from app.modules.gradebook.schemas import (
    GradeCategoryResponse,
    GradeColumnCreate,
    GradeColumnResponse,
    GradeColumnUpdate,
    GradebookStructureResponse,
    GradebookStructureUpdate,
)
from app.modules.gradebook.services.base_helper import HUNDRED, ZERO, GradebookBaseHelper
from app.modules.system.models import User


class GradebookStructureService(GradebookBaseHelper):
    """Manages gradebook categories, groups, and columns."""

    async def get_structure(self, course_id: uuid.UUID, actor: User) -> GradebookStructureResponse:
        await self.course_info(course_id)
        await self.assert_instructor(course_id, actor)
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
            is_ready=self.categories_ready(categories, groups, columns),
            categories=[GradeCategoryResponse.model_validate(category) for category in categories],
            groups=[self.group_response(group, [c for c in columns if c.group_id == group.id]) for group in groups],
        )

    @staticmethod
    def _serialize_groups(groups) -> list[dict]:
        return [
            {
                "id": str(group.id),
                "group_name": group.group_name,
                "category_scope": group.category_key,
                "weight_percent": str(group.weight_percent),
                "distribution_mode": group.distribution_mode,
                "drop_lowest_count": group.drop_lowest_count,
                "is_hurdle": group.is_hurdle,
                "hurdle_min_score": None if group.hurdle_min_score is None else str(group.hurdle_min_score),
                "is_active": group.is_active,
                "version": group.version,
            }
            for group in groups
        ]

    async def update_structure(
        self, course_id: uuid.UUID, payload: GradebookStructureUpdate, actor: User
    ) -> GradebookStructureResponse:
        await self.course_info(course_id)
        await self.assert_instructor(course_id, actor)
        await self.assert_unlocked(course_id)
        version = await self.lock_structure(course_id)
        if payload.expected_version != version.structure_version:
            raise self.error(409, "E-GB-VERSION", "Cấu trúc sổ điểm đã được người khác cập nhật. Hãy tải lại trước khi lưu.")
        groups = await self.repo.list_groups(course_id)
        categories = await self.repo.list_categories(course_id)
        old_structure = self._serialize_groups(groups)
        old_categories = [
            {
                "category_key": category.category_key,
                "display_order": category.display_order,
                "weight_percent": str(category.weight_percent),
                "is_active": category.is_active,
                "version": category.version,
            }
            for category in categories
        ]
        category_by_key = {category.category_key: category for category in categories}
        category_keys = [item.category_key for item in payload.categories]
        if set(category_keys) != {"assignments", "attendance", "final", "midterm"} or len(category_keys) != 4:
            raise self.error(422, "E-GB-CATEGORY", "Cần cấu hình đúng bốn category assignments, attendance, final, midterm.")
        expected_order = {"assignments": 1, "attendance": 2, "midterm": 3, "final": 4}
        if any(item.display_order != expected_order[item.category_key] for item in payload.categories):
            raise self.error(422, "E-GB-CATEGORY-ORDER", "Thứ tự category phải là assignments, attendance, midterm, final.")
        if any(not item.is_active for item in payload.categories):
            raise self.error(422, "E-GB-CATEGORY-ACTIVE", "Bốn category luôn được giữ trên sổ điểm; dùng trọng số 0% nếu môn không tính category đó.")
        category_total = sum((item.weight_percent for item in payload.categories), ZERO)
        if category_total > HUNDRED:
            raise self.error(422, "E-GB-CATEGORY-WEIGHT", "Tổng trọng số bốn category không được vượt quá 100%.")
        for item in payload.categories:
            category = category_by_key.get(item.category_key)
            if category is None:
                self.db.add(CourseGradebookCategory(
                    course_id=course_id, category_key=item.category_key, display_order=item.display_order,
                    weight_percent=item.weight_percent, is_active=item.is_active, version=1,
                ))
            else:
                if item.version != category.version:
                    raise self.error(409, "E-GB-CATEGORY-VERSION", "Trọng số category đã thay đổi. Hãy tải lại trước khi lưu.")
                category.display_order = item.display_order
                category.weight_percent = item.weight_percent
                category.is_active = item.is_active
                category.version += 1

        group_by_id = {group.id: group for group in groups}
        supplied_ids = {item.id for item in payload.groups if item.id is not None}
        if supplied_ids - set(group_by_id):
            raise self.error(404, "E-GB-GROUP", "Một nhóm điểm không thuộc môn học này.")
        category_group_totals: Dict[str, Decimal] = {}
        for item in payload.groups:
            if item.is_active:
                category_group_totals[item.category_scope] = category_group_totals.get(item.category_scope, ZERO) + item.weight_percent
        if any(total > HUNDRED for total in category_group_totals.values()):
            raise self.error(422, "E-GB-01", "Tổng trọng số group trong một category không được vượt quá 100%.")

        seen_ids = set()
        for item in payload.groups:
            name = item.group_name.strip()
            if not name:
                raise self.error(422, "E-GB-GROUP-NAME", "Tên nhóm điểm không được để trống.")
            if item.distribution_mode == "CUSTOM" and item.drop_lowest_count:
                raise self.error(422, "E-GB-MODE", "Không thể kết hợp CUSTOM với bỏ điểm thấp nhất.")
            if item.id is None:
                self.db.add(GradebookGroup(
                    course_id=course_id, group_name=name, category_scope=item.category_scope,
                    category_key=item.category_scope, weight_percent=item.weight_percent,
                    distribution_mode=item.distribution_mode, drop_lowest_count=item.drop_lowest_count,
                    is_hurdle=item.is_hurdle, hurdle_min_score=item.hurdle_min_score,
                    is_active=item.is_active, version=1,
                ))
            else:
                if item.id in seen_ids:
                    raise self.error(422, "E-GB-GROUP-DUPLICATE", "Nhóm điểm bị lặp trong yêu cầu.")
                seen_ids.add(item.id)
                group = group_by_id[item.id]
                if item.version != group.version:
                    raise self.error(409, "E-GB-VERSION", "Một nhóm điểm đã thay đổi. Hãy tải lại trước khi lưu.")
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
        new_structure = self._serialize_groups(await self.repo.list_groups(course_id))
        version.structure_version += 1
        await self.repo.add_audit(
            actor_id=actor.id, course_id=course_id, action_type="STRUCTURE_UPDATED",
            entity_name="GradebookStructure", entity_id=course_id,
            old_values={"structure_version": version.structure_version - 1, "categories": old_categories, "groups": old_structure},
            new_values={
                "structure_version": version.structure_version, "active_category_weight": str(category_total),
                "categories": [{"category_key": i.category_key, "weight_percent": str(i.weight_percent), "is_active": i.is_active} for i in payload.categories],
                "groups": new_structure,
            },
            reason=None,
        )
        await self.repo.enqueue_outbox_event(
            "gradebook.structure.updated", "CourseGradebook", course_id,
            {"course_id": str(course_id), "structure_version": version.structure_version, "total_weight": str(category_total)},
        )
        await self.mark_course_provisional(course_id)
        await self.db.flush()
        await self.db.commit()
        return await self.get_structure(course_id, actor)

    async def create_column(
        self, course_id: uuid.UUID, group_id: uuid.UUID, payload: GradeColumnCreate, actor: User
    ) -> GradeColumnResponse:
        await self.course_info(course_id)
        await self.assert_instructor(course_id, actor)
        await self.assert_unlocked(course_id)
        version = await self.lock_structure(course_id)
        group = await self.repo.get_group(group_id)
        if group is None or group.course_id != course_id or not group.is_active:
            raise self.error(404, "E-GB-GROUP", "Không tìm thấy nhóm điểm đang hoạt động trong môn học.")
        if group.distribution_mode == "CUSTOM":
            if payload.weight_within_group is None or payload.multiplier is not None:
                raise self.error(422, "E-GB-CUSTOM", "Nhóm CUSTOM yêu cầu tỷ lệ phần trăm cho cột mới.")
            existing = [c for c in await self.repo.list_columns(course_id) if c.group_id == group.id and c.is_active]
            allocated = sum((Decimal(str(c.weight_within_group or 0)) for c in existing), ZERO)
            if allocated + payload.weight_within_group > HUNDRED:
                raise self.error(422, "E-GB-08", "Tổng tỷ lệ cột con không được vượt quá 100%.")
        elif group.distribution_mode == "MULTIPLIER":
            if payload.multiplier is None or payload.weight_within_group is not None:
                raise self.error(422, "E-GB-MULTIPLIER", "Nhóm MULTIPLIER yêu cầu hệ số dương cho cột mới.")
        elif payload.weight_within_group is not None or payload.multiplier is not None:
            raise self.error(422, "E-GB-EQUAL", "Nhóm EQUAL không nhận tỷ lệ hoặc hệ số riêng từng cột.")

        column = GradebookColumn(
            course_id=course_id, group_id=group.id, item_type=payload.item_type.upper(),
            item_id=payload.item_id, title=payload.title.strip(), max_points=payload.max_points,
            weight_within_group=payload.weight_within_group, multiplier=payload.multiplier,
            is_muted=False, is_active=True, version=1,
        )
        self.db.add(column)
        await self.db.flush()
        group.version += 1
        version.structure_version += 1
        await self.repo.add_audit(
            actor_id=actor.id, course_id=course_id, column_id=column.id, action_type="COLUMN_CREATED",
            entity_name="GradebookColumn", entity_id=column.id,
            new_values={"title": column.title, "group_id": str(group.id), "max_points": str(column.max_points)},
            reason=None,
        )
        await self.repo.enqueue_outbox_event(
            "gradebook.column.created", "GradebookColumn", column.id,
            {"course_id": str(course_id), "group_id": str(group.id), "column_id": str(column.id)},
        )
        await self.mark_course_provisional(course_id)
        await self.db.flush()
        await self.db.commit()
        return GradeColumnResponse.model_validate(column)

    async def update_column(
        self, course_id: uuid.UUID, column_id: uuid.UUID, payload: GradeColumnUpdate, actor: User
    ) -> GradeColumnResponse:
        await self.course_info(course_id)
        await self.assert_instructor(course_id, actor)
        await self.assert_unlocked(course_id)
        version = await self.lock_structure(course_id)
        column = await self.repo.get_column(column_id, for_update=True)
        if column is None or column.course_id != course_id:
            raise self.error(404, "E-GB-COLUMN", "Không tìm thấy cột điểm trong môn học.")
        if column.version != payload.expected_version:
            raise self.error(409, "E-GB-VERSION", "Cột điểm đã được cập nhật. Hãy tải lại trước khi lưu.")
        group = await self.repo.get_group(column.group_id)
        changes = payload.model_dump(exclude={"expected_version"}, exclude_unset=True)
        if "is_muted" in changes:
            raise self.error(422, "E-GB-PUBLISH", "Dùng endpoint công bố/ẩn điểm để đổi trạng thái cột.")
        if changes.get("title") is not None:
            changes["title"] = changes["title"].strip()
        for key, value in changes.items():
            setattr(column, key, value)
        if group.distribution_mode == "CUSTOM" and column.is_active:
            active = [c for c in await self.repo.list_columns(course_id) if c.group_id == group.id and c.is_active]
            if sum((Decimal(str(c.weight_within_group or 0)) for c in active), ZERO) > HUNDRED:
                raise self.error(422, "E-GB-08", "Tổng tỷ lệ cột con không được vượt quá 100%.")
        if group.distribution_mode == "MULTIPLIER" and column.is_active and column.multiplier is None:
            raise self.error(422, "E-GB-MULTIPLIER", "Cột đang hoạt động trong nhóm MULTIPLIER cần hệ số dương.")
        column.version += 1
        group.version += 1
        version.structure_version += 1
        await self.repo.add_audit(
            actor_id=actor.id, course_id=course_id, column_id=column.id, action_type="COLUMN_UPDATED",
            entity_name="GradebookColumn", entity_id=column.id,
            old_values={"version": payload.expected_version},
            new_values={key: str(value) if isinstance(value, Decimal) else value for key, value in changes.items()},
            reason=None,
        )
        await self.repo.enqueue_outbox_event(
            "gradebook.column.updated", "GradebookColumn", column.id,
            {"course_id": str(course_id), "column_id": str(column.id), "structure_version": version.structure_version},
        )
        await self.mark_course_provisional(course_id)
        await self.db.flush()
        await self.db.commit()
        return GradeColumnResponse.model_validate(column)
