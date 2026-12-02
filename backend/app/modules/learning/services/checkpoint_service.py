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

"""Core CRUD and submission mixin for LearningCheckpointService."""

from typing import List, Optional
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.enums import ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.learning.exceptions import (
    CheckpointNotFoundException,
    CheckpointSpacingException,
    LearningMaterialNotFoundException,
)
from app.modules.learning.models import LearningMaterial, MaterialCheckpoint
from app.modules.learning.repository import LearningRepository
from app.modules.learning.schemas import (
    CheckpointCreate,
    CheckpointInstructorResponse,
    CheckpointStudentResponse,
    CheckpointSubmitRequest,
    CheckpointSubmitResponse,
    CheckpointUpdate,
)


class LearningCheckpointCoreMixin:
    """CRUD and submission evaluation for interactive checkpoints."""

    db: AsyncSession
    repo: LearningRepository
    course_service: CoursePublicService

    async def _get_material_in_course(self, course_id: uuid.UUID, material_id: uuid.UUID) -> LearningMaterial:
        mat = await self.repo.get_material(material_id)
        if not mat:
            raise LearningMaterialNotFoundException()
        mod = await self.repo.get_module(mat.module_id, include_materials=False)
        if not mod or mod.course_id != course_id:
            raise LearningMaterialNotFoundException()
        return mat

    async def _assert_video_spacing(
        self,
        material_id: uuid.UUID,
        stop_time_seconds: Optional[int],
        exclude_checkpoint_id: Optional[uuid.UUID] = None,
    ) -> None:
        if stop_time_seconds is None:
            return
        for chk in await self.repo.list_checkpoints(material_id):
            if exclude_checkpoint_id and chk.id == exclude_checkpoint_id:
                continue
            if chk.stop_time_seconds is not None and abs(chk.stop_time_seconds - stop_time_seconds) < 5:
                raise CheckpointSpacingException()

    async def list_checkpoints(
        self,
        course_id: uuid.UUID,
        material_id: uuid.UUID,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> List[CheckpointInstructorResponse] | List[CheckpointStudentResponse]:
        role = await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR, ContextualRole.STUDENT],
            is_admin=is_admin,
        )
        await self._get_material_in_course(course_id, material_id)
        checkpoints = await self.repo.list_checkpoints(material_id)

        if role == ContextualRole.INSTRUCTOR or is_admin:
            return [CheckpointInstructorResponse.model_validate(c) for c in checkpoints]

        attempt_map = await self.repo.get_student_attempts_for_checkpoints([c.id for c in checkpoints], user_id)
        results: List[CheckpointStudentResponse] = []
        for c in checkpoints:
            item = CheckpointStudentResponse.model_validate(c)
            item.is_passed = bool(attempt_map.get(c.id, False))
            results.append(item)
        return results

    async def create_checkpoint(
        self,
        course_id: uuid.UUID,
        material_id: uuid.UUID,
        payload: CheckpointCreate,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> CheckpointInstructorResponse:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        await self._get_material_in_course(course_id, material_id)
        await self._assert_video_spacing(material_id, payload.stop_time_seconds)

        chk = MaterialCheckpoint(
            material_id=material_id,
            lo_id=payload.lo_id,
            stop_time_seconds=payload.stop_time_seconds,
            section_index=payload.section_index,
            question_text=payload.question_text,
            question_type=payload.question_type,
            options=payload.options,
            correct_option=payload.correct_option.strip().upper(),
            expected_concept=payload.expected_concept or payload.question_text[:200],
            bloom_level=payload.bloom_level.value if payload.bloom_level else None,
            source_citation=payload.source_citation,
            is_blocking=payload.is_blocking,
            time_limit_seconds=payload.time_limit_seconds,
            rewind_seconds=payload.rewind_seconds,
        )
        created = await self.repo.create_checkpoint(chk)
        return CheckpointInstructorResponse.model_validate(created)

    async def update_checkpoint(
        self,
        course_id: uuid.UUID,
        checkpoint_id: uuid.UUID,
        payload: CheckpointUpdate,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> CheckpointInstructorResponse:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        chk = await self.repo.get_checkpoint(checkpoint_id)
        if not chk:
            raise CheckpointNotFoundException()
        await self._get_material_in_course(course_id, chk.material_id)

        fields = payload.model_fields_set
        if "stop_time_seconds" in fields:
            await self._assert_video_spacing(
                chk.material_id, payload.stop_time_seconds, exclude_checkpoint_id=chk.id
            )
            chk.stop_time_seconds = payload.stop_time_seconds
        if "section_index" in fields:
            chk.section_index = payload.section_index
        if "question_text" in fields and payload.question_text is not None:
            chk.question_text = payload.question_text
        if "options" in fields and payload.options is not None:
            chk.options = payload.options
        if "correct_option" in fields and payload.correct_option is not None:
            chk.correct_option = payload.correct_option.strip().upper()
        if "expected_concept" in fields:
            chk.expected_concept = payload.expected_concept
        if "is_blocking" in fields and payload.is_blocking is not None:
            chk.is_blocking = payload.is_blocking
        if "time_limit_seconds" in fields and payload.time_limit_seconds is not None:
            chk.time_limit_seconds = payload.time_limit_seconds
        if "rewind_seconds" in fields and payload.rewind_seconds is not None:
            chk.rewind_seconds = payload.rewind_seconds
        if "lo_id" in fields:
            chk.lo_id = payload.lo_id
        if "bloom_level" in fields:
            chk.bloom_level = payload.bloom_level.value if payload.bloom_level else None
        if "source_citation" in fields:
            chk.source_citation = payload.source_citation

        updated = await self.repo.update_checkpoint(chk)
        return CheckpointInstructorResponse.model_validate(updated)

    async def delete_checkpoint(
        self,
        course_id: uuid.UUID,
        checkpoint_id: uuid.UUID,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> None:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        chk = await self.repo.get_checkpoint(checkpoint_id)
        if not chk:
            raise CheckpointNotFoundException()
        await self._get_material_in_course(course_id, chk.material_id)
        await self.repo.delete_checkpoint(chk)

    async def submit_checkpoint(
        self,
        course_id: uuid.UUID,
        checkpoint_id: uuid.UUID,
        payload: CheckpointSubmitRequest,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> CheckpointSubmitResponse:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR, ContextualRole.STUDENT],
            is_admin=is_admin,
        )
        chk = await self.repo.get_checkpoint(checkpoint_id)
        if not chk:
            raise CheckpointNotFoundException()
        await self._get_material_in_course(course_id, chk.material_id)

        selected = payload.selected_option.strip().upper()
        expected = (chk.correct_option or "").strip().upper()
        is_correct = bool(expected and selected == expected)
        attempt = await self.repo.upsert_checkpoint_attempt(
            user_id=user_id,
            checkpoint_id=chk.id,
            selected_option=selected,
            is_correct=is_correct,
        )
        msg = (
            "Chính xác! Bạn đã vượt qua mốc kiểm tra này."
            if is_correct
            else f"Chưa chính xác! Hệ thống sẽ lùi lại {chk.rewind_seconds} giây để bạn ôn lại kiến thức."
        )
        return CheckpointSubmitResponse(
            checkpoint_id=chk.id,
            is_correct=is_correct,
            is_passed=attempt.is_correct,
            rewind_seconds=0 if is_correct else chk.rewind_seconds,
            message=msg,
        )
