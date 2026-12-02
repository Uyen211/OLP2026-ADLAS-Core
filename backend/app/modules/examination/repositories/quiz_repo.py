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


class QuizRepositoryMixin:
    db: AsyncSession

    # ------------------------------------------------------------------
    async def create_quiz(self, quiz: Quiz) -> Quiz:
        self.db.add(quiz)
        await self.db.flush()
        return quiz

    async def get_quiz_by_id(self, quiz_id: uuid.UUID) -> Optional[Quiz]:
        stmt = select(Quiz).where(Quiz.id == quiz_id)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_quizzes_by_course(
        self,
        course_id: uuid.UUID,
        status_filter: Optional[str] = None,
    ) -> List[Quiz]:
        stmt = select(Quiz).where(Quiz.course_id == course_id)
        if status_filter:
            stmt = stmt.where(Quiz.status == status_filter.upper())
        stmt = stmt.order_by(Quiz.created_at.desc())
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def get_active_ai_locked_submission_for_user(
        self,
        course_id: uuid.UUID,
        user_id: uuid.UUID,
        now: Optional[datetime] = None,
    ) -> Optional[QuizSubmission]:
        """Return an active IN_PROGRESS submission belonging to an AI-locked quiz (E-13)."""
        current_time = now or datetime.now(timezone.utc)
        stmt = (
            select(QuizSubmission)
            .join(Quiz, Quiz.id == QuizSubmission.quiz_id)
            .where(
                Quiz.course_id == course_id,
                Quiz.is_ai_locked.is_(True),
                QuizSubmission.user_id == user_id,
                QuizSubmission.status == SubmissionStatus.IN_PROGRESS.value,
                QuizSubmission.expires_at > current_time,
            )
            .order_by(QuizSubmission.started_at.desc())
            .limit(1)
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    # ------------------------------------------------------------------
    # Quiz Questions (Tier-1 Frozen Snapshot)
    # ------------------------------------------------------------------
    async def bulk_create_quiz_questions(
        self,
        quiz_questions: Sequence[QuizQuestion],
    ) -> List[QuizQuestion]:
        items = list(quiz_questions)
        self.db.add_all(items)
        await self.db.flush()
        return items

    async def list_quiz_questions(self, quiz_id: uuid.UUID) -> List[QuizQuestion]:
        stmt = (
            select(QuizQuestion)
            .where(QuizQuestion.quiz_id == quiz_id)
            .order_by(QuizQuestion.question_order.asc())
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def count_quiz_questions(self, quiz_id: uuid.UUID) -> int:
        stmt = select(func.count(QuizQuestion.id)).where(QuizQuestion.quiz_id == quiz_id)
        result = await self.db.execute(stmt)
        return int(result.scalar() or 0)

    async def replace_quiz_questions(
        self,
        quiz_id: uuid.UUID,
        quiz_questions: Sequence[QuizQuestion],
    ) -> List[QuizQuestion]:
        await self.db.execute(delete(QuizQuestion).where(QuizQuestion.quiz_id == quiz_id))
        await self.db.flush()
        return await self.bulk_create_quiz_questions(quiz_questions)

    async def get_quiz_question_by_quiz_and_question_id(
        self,
        quiz_id: uuid.UUID,
        question_id: uuid.UUID,
    ) -> Optional[QuizQuestion]:
        stmt = select(QuizQuestion).where(
            QuizQuestion.quiz_id == quiz_id,
            QuizQuestion.question_id == question_id,
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_quiz_question_by_id(
        self,
        quiz_question_id: uuid.UUID,
    ) -> Optional[QuizQuestion]:
        stmt = select(QuizQuestion).where(QuizQuestion.id == quiz_question_id)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    # ------------------------------------------------------------------
    # Quiz Submissions (Attempts & Autosave)
    # ------------------------------------------------------------------

    async def enqueue_outbox_event(
        self,
        event_type: str,
        aggregate_type: str,
        aggregate_id: uuid.UUID,
        payload: Dict[str, Any],
    ) -> OutboxEvent:
        """Persist an OutboxEvent in system.outbox_events within the active transaction."""
        event = OutboxEvent(
            event_type=event_type,
            aggregate_type=aggregate_type,
            aggregate_id=aggregate_id,
            payload=payload,
            status="PENDING",
        )
        self.db.add(event)
        await self.db.flush()
        return event
