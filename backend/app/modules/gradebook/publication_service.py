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

"""Facade for publication, lock, and unlock request workflows."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.gradebook.models import GradebookUnlockRequest as UnlockRequestModel
from app.modules.gradebook.schemas import (
    ColumnPostRequest,
    ColumnPublicationResponse,
    GradebookLockRequest,
    GradebookLockResponse,
    GradebookPublicationStatusResponse,
    GradebookUnlockDecisionRequest,
    GradebookUnlockRequestCreate,
    GradebookUnlockRequestResponse,
    StudentGradebookResponse,
)
from app.modules.gradebook.services.publication_lock_service import GradebookPublicationLockService
from app.modules.gradebook.services.unlock_request_service import GradebookUnlockRequestService
from app.modules.system.models import User

__all__ = ["GradebookPublicationService", "UnlockRequestModel"]


class GradebookPublicationService:
    """Backward-compatible facade delegating publication & unlock operations."""

    def __init__(self, db: AsyncSession):
        self.db = db
        self._lock_svc = GradebookPublicationLockService(db)
        self._unlock_svc = GradebookUnlockRequestService(db)

    async def publication_status(self, course_id: uuid.UUID, actor: User) -> GradebookPublicationStatusResponse:
        return await self._lock_svc.publication_status(course_id, actor)

    async def student_gradebook(self, course_id: uuid.UUID, actor: User) -> StudentGradebookResponse:
        return await self._lock_svc.student_gradebook(course_id, actor)

    async def set_column_muted(
        self, course_id: uuid.UUID, column_id: uuid.UUID,
        payload: ColumnPostRequest, actor: User, *, muted: bool,
    ) -> ColumnPublicationResponse:
        return await self._lock_svc.set_column_muted(course_id, column_id, payload, actor, muted=muted)

    async def lock_gradebook(
        self, course_id: uuid.UUID, payload: GradebookLockRequest, actor: User
    ) -> GradebookLockResponse:
        return await self._lock_svc.lock_gradebook(course_id, payload, actor)

    async def request_unlock(
        self, course_id: uuid.UUID, payload: GradebookUnlockRequestCreate, actor: User
    ) -> GradebookUnlockRequestResponse:
        return await self._unlock_svc.request_unlock(course_id, payload, actor)

    async def emergency_unlock(self, course_id: uuid.UUID, actor: User, reason: str):
        return await self._unlock_svc.emergency_unlock(course_id, actor, reason)

    async def list_pending_unlocks(self, actor: User) -> list[GradebookUnlockRequestResponse]:
        return await self._unlock_svc.list_pending_unlocks(actor)

    async def decide_unlock(
        self, request_id: uuid.UUID, payload: GradebookUnlockDecisionRequest, actor: User
    ) -> GradebookUnlockRequestResponse:
        return await self._unlock_svc.decide_unlock(request_id, payload, actor)
