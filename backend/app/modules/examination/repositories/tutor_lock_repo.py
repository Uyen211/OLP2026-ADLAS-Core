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

"""Tutor / Socratic exam lock repository mixin for ExaminationRepository."""

from datetime import datetime, timedelta, timezone
from hashlib import sha256

from sqlalchemy import func, select, text, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.examination.enums import SecurityMode, SubmissionStatus
from app.modules.examination.models import Quiz, QuizSubmission
from app.modules.examination.security_rules import GRACE_PERIOD_MINUTES


class TutorLockRepoMixin:
    """Advisory lock, epoch tracking, and AI-lock audit helpers during controlled exams."""

    db: AsyncSession

    async def lock_tutor_actor(self, user_id):
        key = int.from_bytes(sha256(b"socratic-user:" + user_id.bytes).digest()[:8], "big", signed=True)
        await self.db.execute(select(func.pg_advisory_xact_lock(key)))

    def tutor_attempts(self, user_id):
        return select(QuizSubmission.id).join(Quiz).where(
            QuizSubmission.user_id == user_id,
            func.coalesce(QuizSubmission.tutor_security_mode, Quiz.security_mode).in_(
                (SecurityMode.CONTROLLED.value, SecurityMode.REMOTE_PROCTORED.value)
            ),
        )

    async def tutor_epoch(self, user_id):
        result = await self.db.execute(
            text("SELECT epoch FROM examination.tutor_epochs WHERE user_id=:user_id"),
            {"user_id": user_id},
        )
        return result.scalar_one_or_none() or 0

    async def advance_tutor_epoch(self, user_id):
        await self.db.execute(
            text(
                """
                INSERT INTO examination.tutor_epochs(user_id, epoch) VALUES (:user_id, 1)
                ON CONFLICT (user_id) DO UPDATE SET epoch=examination.tutor_epochs.epoch + 1
                """
            ),
            {"user_id": user_id},
        )

    async def active_tutor_attempt(self, user_id, now):
        stmt = (
            self.tutor_attempts(user_id)
            .where(
                QuizSubmission.status == SubmissionStatus.IN_PROGRESS.value,
                func.coalesce(QuizSubmission.expires_at, Quiz.available_until)
                >= now - timedelta(minutes=GRACE_PERIOD_MINUTES),
            )
            .order_by(QuizSubmission.started_at.desc(), QuizSubmission.id.desc())
            .limit(1)
        )
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def has_active_socratic_lock(self, user_id, now):
        return await self.active_tutor_attempt(user_id, now) is not None

    async def was_tutor_access_recorded(self, user_id, operation, request_id):
        result = await self.db.execute(
            text(
                """
                SELECT EXISTS(SELECT 1 FROM examination.tutor_access_audit
                WHERE actor_id=:actor AND operation=:operation AND request_id=:request)
                """
            ),
            dict(actor=user_id, operation=operation, request=request_id),
        )
        return result.scalar_one()

    async def record_tutor_access(self, user_id, operation, request_id, attempt):
        result = await self.db.execute(
            text(
                """
                INSERT INTO examination.tutor_access_audit(actor_id, operation, request_id, submission_id)
                VALUES (:actor, :operation, :request, :attempt)
                ON CONFLICT DO NOTHING RETURNING submission_id
                """
            ),
            dict(actor=user_id, operation=operation, request=request_id, attempt=attempt),
        )
        if result.scalar_one_or_none():
            event = {
                "type": "AI_TUTOR_BLOCKED",
                "operation": operation,
                "request_id": str(request_id),
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
            await self.db.execute(
                update(QuizSubmission)
                .where(QuizSubmission.id == attempt)
                .values(violation_logs=QuizSubmission.violation_logs.concat([event]))
            )
