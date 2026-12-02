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

"""Async SQLAlchemy repository restricted strictly to examination.* tables and system.outbox_events."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional, Sequence
import uuid
from sqlalchemy import delete, func, or_, select, text, update
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.examination.enums import RegradeStatus, SubmissionStatus
from app.modules.examination.models import (
    Question,
    QuestionBank,
    QuestionFolder,
    Quiz,
    QuizAttemptQuestion,
    QuizQuestion,
    QuizRegrade,
    QuizSubmission,
)
from app.modules.system.models import OutboxEvent, User


class RegradeRepositoryMixin:
    db: AsyncSession

    # ------------------------------------------------------------------
    async def create_regrade(self, regrade: QuizRegrade) -> QuizRegrade:
        self.db.add(regrade)
        await self.db.flush()
        return regrade

    async def get_regrade_by_id(self, regrade_id: uuid.UUID) -> Optional[QuizRegrade]:
        stmt = select(QuizRegrade).where(QuizRegrade.id == regrade_id)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_regrade_by_submission_and_question(
        self,
        submission_id: uuid.UUID,
        attempt_question_id: Optional[uuid.UUID],
    ) -> Optional[QuizRegrade]:
        stmt = select(QuizRegrade).where(QuizRegrade.submission_id == submission_id)
        if attempt_question_id is None:
            stmt = stmt.where(QuizRegrade.attempt_question_id.is_(None))
        else:
            stmt = stmt.where(QuizRegrade.attempt_question_id == attempt_question_id)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_regrades_by_submission(
        self,
        submission_id: uuid.UUID,
    ) -> List[QuizRegrade]:
        stmt = (
            select(QuizRegrade)
            .where(QuizRegrade.submission_id == submission_id)
            .order_by(QuizRegrade.created_at.desc())
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def list_regrades_by_quiz(
        self,
        quiz_id: uuid.UUID,
        status_filter: Optional[str] = None,
    ) -> List[QuizRegrade]:
        stmt = (
            select(QuizRegrade)
            .join(QuizSubmission, QuizSubmission.id == QuizRegrade.submission_id)
            .where(QuizSubmission.quiz_id == quiz_id)
        )
        if status_filter:
            stmt = stmt.where(QuizRegrade.status == status_filter.upper())
        stmt = stmt.order_by(QuizRegrade.created_at.desc())
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def list_pending_regrades_for_quiz_question(
        self,
        quiz_id: uuid.UUID,
        quiz_question_id: Optional[uuid.UUID] = None,
        question_id: Optional[uuid.UUID] = None,
    ) -> List[QuizRegrade]:
        """List all PENDING regrade requests targeting the same question in a quiz."""
        stmt = (
            select(QuizRegrade)
            .join(QuizSubmission, QuizSubmission.id == QuizRegrade.submission_id)
            .join(
                QuizAttemptQuestion,
                QuizAttemptQuestion.id == QuizRegrade.attempt_question_id,
            )
            .where(
                QuizSubmission.quiz_id == quiz_id,
                QuizRegrade.status == RegradeStatus.PENDING.value,
            )
        )
        if quiz_question_id is not None:
            stmt = stmt.where(QuizAttemptQuestion.quiz_question_id == quiz_question_id)
        elif question_id is not None:
            stmt = stmt.where(QuizAttemptQuestion.question_id == question_id)
        else:
            return []

        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    # ------------------------------------------------------------------
    # Transactional Outbox Events
    # ------------------------------------------------------------------
