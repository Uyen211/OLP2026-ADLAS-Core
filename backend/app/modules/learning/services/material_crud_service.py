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

"""CRUD mixin for LearningMaterialService."""

from typing import Optional
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.enums import ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.learning.exceptions import (
    LearningMaterialNotFoundException,
    LearningModuleNotFoundException,
    SocraticConflict,
)
from app.modules.learning.models import LearningMaterial
from app.modules.learning.repository import LearningRepository
from app.modules.learning.schemas import MaterialCreate, MaterialResponse, MaterialUpdate


class LearningMaterialCrudMixin:
    """CRUD operations for digital learning resources inside modules."""

    db: AsyncSession
    repo: LearningRepository
    course_service: CoursePublicService

    @staticmethod
    def _to_material_response(mat: LearningMaterial, lo_code: Optional[str]) -> MaterialResponse:
        return MaterialResponse(
            id=mat.id,
            module_id=mat.module_id,
            lo_id=mat.lo_id,
            lo_code=lo_code,
            title=mat.title,
            material_type=mat.material_type,
            file_url=mat.file_url,
            is_mandatory=mat.is_mandatory,
            est_duration_minutes=mat.est_duration_minutes or 30,
            is_published=mat.is_published,
            created_at=mat.created_at,
        )

    async def create_material(
        self,
        course_id: uuid.UUID,
        module_id: uuid.UUID,
        payload: MaterialCreate,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> MaterialResponse:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        mod = await self.repo.get_module(module_id)
        if not mod or mod.course_id != course_id:
            raise LearningModuleNotFoundException()

        lo_code = None
        if payload.lo_id:
            los = await self.course_service.get_learning_objectives(course_id)
            matching_lo = next((lo for lo in los if lo.id == payload.lo_id), None)
            if not matching_lo:
                raise LearningMaterialNotFoundException("Chuẩn đầu ra không tồn tại trong môn học.")
            lo_code = matching_lo.code

        mat = LearningMaterial(
            module_id=module_id,
            lo_id=payload.lo_id,
            title=payload.title.strip(),
            material_type=payload.material_type.value,
            file_url=payload.file_url,
            is_mandatory=payload.is_mandatory,
            est_duration_minutes=payload.est_duration_minutes,
            is_published=payload.is_published,
        )
        mat = await self.repo.create_material(mat)
        return self._to_material_response(mat, lo_code)

    async def get_material_detail(
        self,
        course_id: uuid.UUID,
        material_id: uuid.UUID,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> MaterialResponse:
        role = await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR, ContextualRole.STUDENT],
            is_admin=is_admin,
        )
        mat = await self.repo.get_material(material_id)
        if not mat:
            raise LearningMaterialNotFoundException()
        mod = await self.repo.get_module(mat.module_id)
        if not mod or mod.course_id != course_id:
            raise LearningMaterialNotFoundException()

        is_student = role == ContextualRole.STUDENT and not is_admin
        if is_student and (not mat.is_published or not mod.is_published):
            raise LearningMaterialNotFoundException()

        lo_code = None
        if mat.lo_id:
            los = await self.course_service.get_learning_objectives(course_id)
            matching_lo = next((lo for lo in los if lo.id == mat.lo_id), None)
            if matching_lo:
                lo_code = matching_lo.code
        return self._to_material_response(mat, lo_code)

    async def update_material(
        self,
        course_id: uuid.UUID,
        material_id: uuid.UUID,
        payload: MaterialUpdate,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> MaterialResponse:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        mat = await self.repo.get_material(material_id, for_update=True)
        if not mat:
            raise LearningMaterialNotFoundException()
        mod = await self.repo.get_module(mat.module_id)
        if not mod or mod.course_id != course_id:
            raise LearningMaterialNotFoundException()

        fields_set = payload.model_fields_set
        changes_content = (
            ("file_url" in fields_set and payload.file_url != mat.file_url)
            or (payload.material_type is not None and payload.material_type.value != mat.material_type)
        )
        if changes_content and await self.repo.has_active_socratic_exercises(material_id):
            raise SocraticConflict("Hãy lưu trữ câu hỏi vận dụng đang hoạt động trước khi thay tệp hoặc loại học liệu.")

        if payload.title is not None:
            mat.title = payload.title.strip()
        if payload.material_type is not None:
            mat.material_type = payload.material_type.value
        if "lo_id" in fields_set:
            if payload.lo_id is not None:
                los = await self.course_service.get_learning_objectives(course_id)
                if not any(lo.id == payload.lo_id for lo in los):
                    raise LearningMaterialNotFoundException("Chuẩn đầu ra không tồn tại trong môn học.")
            mat.lo_id = payload.lo_id
        if "file_url" in fields_set:
            mat.file_url = payload.file_url
        if changes_content:
            mat.sections_cache = None
        if payload.is_mandatory is not None:
            mat.is_mandatory = payload.is_mandatory
        if payload.est_duration_minutes is not None:
            mat.est_duration_minutes = payload.est_duration_minutes
        if payload.is_published is not None:
            mat.is_published = payload.is_published

        await self.repo.update_material(mat)
        return await self.get_material_detail(course_id, mat.id, user_id, is_admin=is_admin)

    async def delete_material(
        self,
        course_id: uuid.UUID,
        material_id: uuid.UUID,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> None:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        mat = await self.repo.get_material(material_id, for_update=True)
        if not mat:
            raise LearningMaterialNotFoundException()
        mod = await self.repo.get_module(mat.module_id)
        if not mod or mod.course_id != course_id:
            raise LearningMaterialNotFoundException()

        if await self.repo.has_socratic_evidence([mat.id]):
            raise SocraticConflict(
                "Học liệu đã có bài vận dụng được nộp. Hãy ẩn học liệu để giữ bằng chứng học tập."
            )
        await self.repo.delete_material(mat)

    async def toggle_publish(
        self,
        course_id: uuid.UUID,
        material_id: uuid.UUID,
        is_published: bool,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> MaterialResponse:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        mat = await self.repo.get_material(material_id)
        if not mat:
            raise LearningMaterialNotFoundException()
        mod = await self.repo.get_module(mat.module_id)
        if not mod or mod.course_id != course_id:
            raise LearningMaterialNotFoundException()

        mat.is_published = is_published
        await self.repo.update_material(mat)
        return await self.get_material_detail(course_id, mat.id, user_id, is_admin=is_admin)
