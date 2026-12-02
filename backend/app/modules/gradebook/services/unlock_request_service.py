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

"""Gradebook unlock request and administrative decision workflows."""

from datetime import datetime, timedelta, timezone
import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.gradebook.models import GradebookUnlockRequest as UnlockRequestModel
from app.modules.gradebook.repository import GradebookRepository
from app.modules.gradebook.schemas import (
    GradebookUnlockDecisionRequest,
    GradebookUnlockRequestCreate,
    GradebookUnlockRequestResponse,
)
from app.modules.gradebook.services.publication_lock_service import GradebookPublicationLockService
from app.modules.system.models import User


class GradebookUnlockRequestService:
    """Manages instructor unlock requests and admin emergency unlock decisions."""

    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = GradebookRepository(db)
        self._pub = GradebookPublicationLockService(db)

    async def request_unlock(
        self, course_id: uuid.UUID, payload: GradebookUnlockRequestCreate, actor: User
    ) -> GradebookUnlockRequestResponse:
        await self._pub.authorize_instructor(course_id, actor)
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"gradebook-final-lock:{course_id}", 0)
        )))
        lock = await self.repo.get_course_lock(course_id, for_update=True)
        if not self._pub.effective_locked(lock):
            raise self._pub.error(409, "E-GB-NOT-LOCKED", "Chỉ có thể yêu cầu mở khóa khi sổ điểm đang khóa.")
        now = datetime.now(timezone.utc)
        expired_result = await self.db.execute(select(UnlockRequestModel).where(
            UnlockRequestModel.course_id == course_id,
            UnlockRequestModel.status == "PENDING",
            UnlockRequestModel.expires_at <= now,
        ).with_for_update())
        for expired in expired_result.scalars().all():
            expired.status = "EXPIRED"
            expired.decided_at = now
            expired.decision_reason = "Request expired before administrative decision."
            await self._pub.audit(
                actor_id=actor.id, course_id=course_id, action="GRADEBOOK_UNLOCK_EXPIRED",
                entity_name="GradebookUnlockRequest", entity_id=expired.id,
                old_values={"status": "PENDING"}, new_values={"status": "EXPIRED"},
                reason=expired.decision_reason,
            )
        pending_result = await self.db.execute(select(UnlockRequestModel).where(
            UnlockRequestModel.course_id == course_id,
            UnlockRequestModel.status == "PENDING",
            UnlockRequestModel.expires_at > now,
        ).with_for_update())
        if pending_result.scalar_one_or_none():
            await self.db.commit()
            raise self._pub.error(409, "E-GB-REQUEST-PENDING", "Môn học đã có yêu cầu mở khóa đang chờ xử lý.")
        request = UnlockRequestModel(
            course_id=course_id, requester_id=actor.id,
            reference_code=payload.reference_code.strip(), request_reason=payload.request_reason.strip(),
            status="PENDING", created_at=now, expires_at=now + timedelta(days=7),
        )
        self.db.add(request)
        await self.db.flush()
        await self._pub.audit(
            actor_id=actor.id, course_id=course_id, action="GRADEBOOK_UNLOCK_REQUESTED",
            entity_name="GradebookUnlockRequest", entity_id=request.id,
            new_values={"reference_code": request.reference_code, "expires_at": request.expires_at.isoformat()},
            reason=request.request_reason,
        )
        await self.db.commit()
        return GradebookUnlockRequestResponse.model_validate(request)

    async def emergency_unlock(self, course_id: uuid.UUID, actor: User, reason: str):
        if str(getattr(actor, "system_role", "")).upper() not in {"ADMIN", "SUPER_ADMIN"}:
            raise self._pub.error(403, "E-GB-ADMIN", "Chỉ quản trị viên được mở khóa khẩn cấp.")
        if len(reason.strip()) < 30:
            raise self._pub.error(422, "E-GB-REASON", "Lý do mở khóa phải có ít nhất 30 ký tự.")
        lock = await self.repo.get_course_lock(course_id, for_update=True)
        if lock is None:
            raise self._pub.error(404, "E-GB-LOCK-404", "Không tìm thấy trạng thái khóa của môn học.")
        now = datetime.now(timezone.utc)
        old = {"is_locked": bool(lock.is_locked), "lock_version": lock.lock_version}
        lock.is_locked = False
        lock.unlock_expires_at = now + timedelta(hours=24)
        lock.lock_version += 1
        await self._pub.audit(
            actor_id=actor.id, course_id=course_id,
            action="GRADEBOOK_EMERGENCY_UNLOCKED", entity_name="CourseGradebookLock",
            entity_id=course_id, old_values=old,
            new_values={"is_locked": False, "unlock_expires_at": lock.unlock_expires_at.isoformat()},
            reason=reason.strip(),
        )
        await self._pub.outbox("gradebook.emergency_unlocked", course_id, {
            "course_id": str(course_id), "expires_at": lock.unlock_expires_at.isoformat(),
        })
        await self.db.commit()
        return {
            "course_id": course_id, "is_locked": False, "unlock_expires_at": lock.unlock_expires_at,
            "lock_version": lock.lock_version, "reason": reason.strip(),
        }

    async def list_pending_unlocks(self, actor: User) -> list[GradebookUnlockRequestResponse]:
        if str(getattr(actor, "system_role", "")).upper() not in {"ADMIN", "SUPER_ADMIN"}:
            raise self._pub.error(403, "E-GB-ADMIN", "Chỉ quản trị viên được xem yêu cầu mở khóa.")
        now = datetime.now(timezone.utc)
        result = await self.db.execute(select(UnlockRequestModel).where(
            UnlockRequestModel.status == "PENDING", UnlockRequestModel.expires_at > now,
        ).order_by(UnlockRequestModel.created_at))
        return [GradebookUnlockRequestResponse.model_validate(item) for item in result.scalars().all()]

    async def decide_unlock(
        self, request_id: uuid.UUID, payload: GradebookUnlockDecisionRequest, actor: User
    ) -> GradebookUnlockRequestResponse:
        if str(getattr(actor, "system_role", "")).upper() not in {"ADMIN", "SUPER_ADMIN"}:
            raise self._pub.error(403, "E-GB-ADMIN", "Chỉ quản trị viên được duyệt yêu cầu mở khóa.")
        course_result = await self.db.execute(select(UnlockRequestModel.course_id).where(
            UnlockRequestModel.id == request_id,
        ))
        course_id = course_result.scalar_one_or_none()
        if course_id is None:
            raise self._pub.error(404, "E-GB-UNLOCK-404", "Không tìm thấy yêu cầu mở khóa.")
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"gradebook-final-lock:{course_id}", 0)
        )))
        result = await self.db.execute(select(UnlockRequestModel).where(
            UnlockRequestModel.id == request_id,
        ).with_for_update())
        request = result.scalar_one_or_none()
        if request is None:
            raise self._pub.error(404, "E-GB-UNLOCK-404", "Không tìm thấy yêu cầu mở khóa.")
        if request.status != "PENDING":
            raise self._pub.error(409, "E-GB-UNLOCK-STATE", "Yêu cầu này đã được xử lý.")
        now = datetime.now(timezone.utc)
        if request.expires_at is not None and request.expires_at <= now:
            request.status = "EXPIRED"
            request.decided_at = now
            request.decision_reason = "Request expired before administrative decision."
            await self._pub.audit(
                actor_id=actor.id, course_id=request.course_id, action="GRADEBOOK_UNLOCK_EXPIRED",
                entity_name="GradebookUnlockRequest", entity_id=request.id,
                old_values={"status": "PENDING"}, new_values={"status": "EXPIRED"},
                reason=request.decision_reason,
            )
            await self.db.commit()
            raise self._pub.error(409, "E-GB-UNLOCK-EXPIRED", "Yêu cầu đã hết hạn.")
        if request.requester_id == actor.id:
            raise self._pub.error(403, "E-GB-SELF-APPROVE", "Người gửi yêu cầu không được tự phê duyệt.")
        lock = await self.repo.get_course_lock(request.course_id, for_update=True)
        if lock is None:
            raise self._pub.error(409, "E-GB-LOCK-STATE", "Không tìm thấy trạng thái khóa của môn học.")
        request.approver_id = actor.id
        request.decision_reason = payload.decision_reason.strip()
        request.decided_at = now
        request.status = "APPROVED" if payload.decision == "APPROVE" else "REJECTED"
        if payload.decision == "APPROVE":
            lock.is_locked = False
            lock.unlock_expires_at = now + timedelta(hours=24)
            lock.lock_version += 1
        await self._pub.audit(
            actor_id=actor.id, course_id=request.course_id,
            action="GRADEBOOK_EMERGENCY_UNLOCKED" if payload.decision == "APPROVE" else "GRADEBOOK_UNLOCK_REJECTED",
            entity_name="GradebookUnlockRequest", entity_id=request.id,
            old_values={"status": "PENDING", "is_locked": True},
            new_values={
                "status": request.status, "is_locked": lock.is_locked,
                "unlock_expires_at": None if lock.unlock_expires_at is None else lock.unlock_expires_at.isoformat(),
            },
            reason=request.decision_reason,
        )
        await self._pub.outbox(
            "gradebook.emergency_unlocked" if payload.decision == "APPROVE" else "gradebook.unlock_rejected",
            request.id,
            {
                "course_id": str(request.course_id), "request_id": str(request.id),
                "expires_at": None if lock.unlock_expires_at is None else lock.unlock_expires_at.isoformat(),
            },
        )
        await self.db.commit()
        return GradebookUnlockRequestResponse.model_validate(request)
