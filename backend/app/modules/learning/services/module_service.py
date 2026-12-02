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

"""Learning module orchestration service."""

from datetime import datetime, timezone
from typing import Dict, List, Optional
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.enums import ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.learning.exceptions import (
    LearningModuleNotFoundException,
    ModuleCircularDependencyException,
    ModuleLockedException,
    SocraticConflict,
)
from app.modules.learning.models import LearningModule
from app.modules.learning.repository import LearningRepository
from app.modules.learning.schemas import (
    MaterialResponse,
    ModuleCreate,
    ModuleResponse,
    ModuleUpdate,
)


class LearningModuleService:
    """Orchestrates course modules, ordering, and permissions."""

    def __init__(self, db: AsyncSession, repo: Optional[LearningRepository] = None):
        self.db = db
        self.repo = repo or LearningRepository(db)
        self.course_service = CoursePublicService(db)

    async def _assert_no_circular_dependency(
        self,
        course_id: uuid.UUID,
        module_id: Optional[uuid.UUID],
        prerequisite_id: Optional[uuid.UUID],
    ) -> None:
        if not prerequisite_id:
            return
        if module_id and prerequisite_id == module_id:
            raise ModuleCircularDependencyException("Bài học không thể tự làm điều kiện tiên quyết cho chính nó.")

        all_modules = await self.repo.list_modules(course_id, is_published_only=False)
        prereq_graph: Dict[uuid.UUID, Optional[uuid.UUID]] = {
            m.id: m.prerequisite_module_id for m in all_modules
        }
        if prerequisite_id not in prereq_graph:
            raise LearningModuleNotFoundException("Bài học tiên quyết không tồn tại trong môn học này.")
        if module_id:
            prereq_graph[module_id] = prerequisite_id

        visited = set()
        curr = prerequisite_id
        while curr:
            if curr in visited or (module_id and curr == module_id):
                raise ModuleCircularDependencyException("Phát hiện điều kiện tiên quyết vòng tròn giữa các bài học.")
            visited.add(curr)
            curr = prereq_graph.get(curr)

    async def _resolve_student_lock(
        self,
        module: LearningModule,
        user_id: uuid.UUID,
        mod_map: Dict[uuid.UUID, str],
    ) -> tuple[bool, Optional[str]]:
        now = datetime.now(timezone.utc)
        if module.unlock_at and module.unlock_at > now:
            unlock_str = module.unlock_at.strftime("%d/%m/%Y %H:%M")
            return True, f"Bài học mở khóa vào lúc {unlock_str}."

        if module.prerequisite_module_id:
            is_completed = await self.repo.is_module_completed_by_user(
                module.prerequisite_module_id,
                user_id,
            )
            if not is_completed:
                prereq_title = mod_map.get(module.prerequisite_module_id, "bài học trước")
                return True, f"Cần hoàn thành '{prereq_title}' để mở khóa bài học này."

        return False, None

    @staticmethod
    def _to_material_responses(materials: list, lo_map: Dict[uuid.UUID, str]) -> List[MaterialResponse]:
        return [
            MaterialResponse(
                id=mat.id,
                module_id=mat.module_id,
                lo_id=mat.lo_id,
                lo_code=lo_map.get(mat.lo_id) if mat.lo_id else None,
                title=mat.title,
                material_type=mat.material_type,
                file_url=mat.file_url,
                is_mandatory=mat.is_mandatory,
                est_duration_minutes=mat.est_duration_minutes or 30,
                is_published=mat.is_published,
                created_at=mat.created_at,
            )
            for mat in materials
        ]

    async def list_modules(
        self,
        course_id: uuid.UUID,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> List[ModuleResponse]:
        role = await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR, ContextualRole.STUDENT],
            is_admin=is_admin,
        )
        is_student = role == ContextualRole.STUDENT and not is_admin
        modules = await self.repo.list_modules(course_id, is_published_only=is_student)

        los = await self.course_service.get_learning_objectives(course_id)
        lo_map: Dict[uuid.UUID, str] = {lo.id: lo.code for lo in los}
        mod_map: Dict[uuid.UUID, str] = {m.id: m.title for m in modules}

        responses: List[ModuleResponse] = []
        for mod in modules:
            is_locked = False
            lock_reason = None
            if is_student:
                is_locked, lock_reason = await self._resolve_student_lock(mod, user_id, mod_map)

            materials = mod.materials or []
            if is_student:
                materials = [] if is_locked else [mat for mat in materials if mat.is_published]

            responses.append(
                ModuleResponse(
                    id=mod.id,
                    course_id=mod.course_id,
                    title=mod.title,
                    order_index=mod.order_index,
                    unlock_at=mod.unlock_at,
                    prerequisite_module_id=mod.prerequisite_module_id,
                    prerequisite_title=mod_map.get(mod.prerequisite_module_id) if mod.prerequisite_module_id else None,
                    is_published=mod.is_published,
                    is_locked=is_locked,
                    lock_reason=lock_reason,
                    created_at=mod.created_at,
                    materials=self._to_material_responses(materials, lo_map),
                )
            )
        return responses

    async def get_module_detail(
        self,
        course_id: uuid.UUID,
        module_id: uuid.UUID,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> ModuleResponse:
        role = await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR, ContextualRole.STUDENT],
            is_admin=is_admin,
        )
        mod = await self.repo.get_module(module_id)
        if not mod or mod.course_id != course_id:
            raise LearningModuleNotFoundException()

        is_student = role == ContextualRole.STUDENT and not is_admin
        if is_student and not mod.is_published:
            raise LearningModuleNotFoundException()

        prereq_title = None
        if mod.prerequisite_module_id:
            prereq = await self.repo.get_module(mod.prerequisite_module_id, include_materials=False)
            if prereq:
                prereq_title = prereq.title

        is_locked = False
        lock_reason = None
        if is_student:
            mod_map = {mod.id: mod.title}
            if mod.prerequisite_module_id and prereq_title:
                mod_map[mod.prerequisite_module_id] = prereq_title
            is_locked, lock_reason = await self._resolve_student_lock(mod, user_id, mod_map)
            if is_locked:
                raise ModuleLockedException(lock_reason or "Bài học đang tạm khóa.")

        los = await self.course_service.get_learning_objectives(course_id)
        lo_map: Dict[uuid.UUID, str] = {lo.id: lo.code for lo in los}

        materials = mod.materials or []
        if is_student:
            materials = [mat for mat in materials if mat.is_published]

        return ModuleResponse(
            id=mod.id,
            course_id=mod.course_id,
            title=mod.title,
            order_index=mod.order_index,
            unlock_at=mod.unlock_at,
            prerequisite_module_id=mod.prerequisite_module_id,
            prerequisite_title=prereq_title,
            is_published=mod.is_published,
            is_locked=is_locked,
            lock_reason=lock_reason,
            created_at=mod.created_at,
            materials=self._to_material_responses(materials, lo_map),
        )

    async def create_module(
        self,
        course_id: uuid.UUID,
        payload: ModuleCreate,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> ModuleResponse:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        if payload.prerequisite_module_id:
            await self._assert_no_circular_dependency(course_id, None, payload.prerequisite_module_id)

        order_idx = payload.order_index
        if order_idx is None:
            order_idx = await self.repo.get_max_order_index(course_id) + 1

        mod = LearningModule(
            course_id=course_id,
            title=payload.title.strip(),
            order_index=order_idx,
            unlock_at=payload.unlock_at,
            prerequisite_module_id=payload.prerequisite_module_id,
            is_published=payload.is_published,
        )
        mod = await self.repo.create_module(mod)
        return await self.get_module_detail(course_id, mod.id, user_id, is_admin=is_admin)

    async def update_module(
        self,
        course_id: uuid.UUID,
        module_id: uuid.UUID,
        payload: ModuleUpdate,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> ModuleResponse:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        mod = await self.repo.get_module(module_id)
        if not mod or mod.course_id != course_id:
            raise LearningModuleNotFoundException()

        fields_set = payload.model_fields_set
        if "prerequisite_module_id" in fields_set:
            if payload.prerequisite_module_id is not None:
                await self._assert_no_circular_dependency(course_id, mod.id, payload.prerequisite_module_id)
            mod.prerequisite_module_id = payload.prerequisite_module_id

        if payload.title is not None:
            mod.title = payload.title.strip()
        if payload.order_index is not None:
            mod.order_index = payload.order_index
        if "unlock_at" in fields_set:
            mod.unlock_at = payload.unlock_at
        if payload.is_published is not None:
            mod.is_published = payload.is_published

        await self.repo.update_module(mod)
        return await self.get_module_detail(course_id, mod.id, user_id, is_admin=is_admin)

    async def delete_module(
        self,
        course_id: uuid.UUID,
        module_id: uuid.UUID,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> None:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        mod = await self.repo.get_module(module_id, for_update=True)
        if not mod or mod.course_id != course_id:
            raise LearningModuleNotFoundException()

        material_ids = await self.repo.lock_module_materials(mod.id)
        if await self.repo.has_socratic_evidence(material_ids):
            raise SocraticConflict(
                "Bài học đã có bài vận dụng được nộp. Hãy ẩn bài học để giữ bằng chứng học tập."
            )
        await self.repo.delete_module(mod)

    async def toggle_publish(
        self,
        course_id: uuid.UUID,
        module_id: uuid.UUID,
        is_published: bool,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> ModuleResponse:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        mod = await self.repo.get_module(module_id)
        if not mod or mod.course_id != course_id:
            raise LearningModuleNotFoundException()

        mod.is_published = is_published
        await self.repo.update_module(mod)
        return await self.get_module_detail(course_id, mod.id, user_id, is_admin=is_admin)

    async def reorder_modules(
        self,
        course_id: uuid.UUID,
        ordered_ids: List[uuid.UUID],
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> List[ModuleResponse]:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        await self.repo.reorder_modules(course_id, ordered_ids)
        return await self.list_modules(course_id, user_id, is_admin=is_admin)
