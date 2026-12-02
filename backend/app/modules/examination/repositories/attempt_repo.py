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
from app.modules.examination.repositories.tutor_lock_repo import TutorLockRepoMixin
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


class AttemptRepositoryMixin(TutorLockRepoMixin):
    db: AsyncSession

    async def append_attempt_activity(
        self,
        submission_id: uuid.UUID,
        event_type: str,
        actor_id: Optional[uuid.UUID] = None,
        reason: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> None:
        """Append a serialized, per-attempt event to the database timeline."""
        await self.db.execute(
            text("SELECT pg_advisory_xact_lock(hashtextextended(:attempt_key, 0))"),
            {"attempt_key": str(submission_id)},
        )
        result = await self.db.execute(
            text("""
                INSERT INTO examination.attempt_activity_events
                    (quiz_submission_id, sequence_no, event_type, actor_id, reason, metadata)
                SELECT :submission_id, COALESCE(MAX(sequence_no), 0) + 1,
                       :event_type, :actor_id, :reason, CAST(:metadata AS jsonb)
                FROM examination.attempt_activity_events
                WHERE quiz_submission_id = :submission_id
                RETURNING sequence_no
            """),
            {
                "submission_id": submission_id,
                "event_type": event_type,
                "actor_id": actor_id,
                "reason": reason,
                "metadata": __import__("json").dumps(metadata or {}),
            },
        )
        result.scalar_one()

    async def list_attempt_activity(self, submission_id: uuid.UUID) -> List[Dict[str, Any]]:
        result = await self.db.execute(
            text("""
                SELECT sequence_no, event_type, actor_id, occurred_at, reason, metadata
                FROM examination.attempt_activity_events
                WHERE quiz_submission_id = :submission_id
                ORDER BY sequence_no
            """),
            {"submission_id": submission_id},
        )
        return [dict(row) for row in result.mappings().all()]

    # ------------------------------------------------------------------
    # Question Folders (TV3 Feature)
    # ------------------------------------------------------------------

    async def create_submission(self, submission: QuizSubmission) -> QuizSubmission:
        self.db.add(submission)
        await self.db.flush()
        return submission

    async def get_submission_by_id(
        self,
        submission_id: uuid.UUID,
    ) -> Optional[QuizSubmission]:
        stmt = select(QuizSubmission).where(QuizSubmission.id == submission_id)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_in_progress_submission(
        self,
        quiz_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> Optional[QuizSubmission]:
        stmt = (
            select(QuizSubmission)
            .where(
                QuizSubmission.quiz_id == quiz_id,
                QuizSubmission.user_id == user_id,
                QuizSubmission.status == SubmissionStatus.IN_PROGRESS.value,
            )
            .order_by(QuizSubmission.attempt_number.desc())
            .limit(1)
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_submission_by_id_for_update(
        self,
        submission_id: uuid.UUID,
    ) -> Optional[QuizSubmission]:
        """Serialize finalization/review transitions on one attempt row."""
        result = await self.db.execute(
            select(QuizSubmission)
            .where(QuizSubmission.id == submission_id)
            .with_for_update()
        )
        return result.scalar_one_or_none()

    async def lock_quiz_attempt_slot(self, quiz_id: uuid.UUID, user_id: uuid.UUID) -> None:
        """Serialize attempt number allocation for one student and one quiz."""
        lock_key = f"{quiz_id}:{user_id}"
        await self.db.execute(
            select(func.pg_advisory_xact_lock(func.hashtextextended(lock_key, 0)))
        )

    async def list_submissions_for_user(
        self,
        quiz_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> List[QuizSubmission]:
        stmt = (
            select(QuizSubmission)
            .where(
                QuizSubmission.quiz_id == quiz_id,
                QuizSubmission.user_id == user_id,
            )
            .order_by(QuizSubmission.attempt_number.asc())
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def count_user_attempts(
        self,
        quiz_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> int:
        stmt = select(func.count(QuizSubmission.id)).where(
            QuizSubmission.quiz_id == quiz_id,
            QuizSubmission.user_id == user_id,
        )
        result = await self.db.execute(stmt)
        return int(result.scalar() or 0)

    async def list_submitted_submissions_by_quiz(
        self,
        quiz_id: uuid.UUID,
    ) -> List[QuizSubmission]:
        """List all non-in-progress submissions for a quiz (used by ENTIRE_CLASS re-scoring)."""
        stmt = (
            select(QuizSubmission)
            .where(
                QuizSubmission.quiz_id == quiz_id,
                QuizSubmission.status != SubmissionStatus.IN_PROGRESS.value,
            )
            .order_by(QuizSubmission.submitted_at.asc())
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def get_best_score_for_user(
        self,
        quiz_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> Optional[Decimal]:
        """Return highest final_score across all graded attempts of a user in a quiz."""
        stmt = select(func.max(QuizSubmission.final_score)).where(
            QuizSubmission.quiz_id == quiz_id,
            QuizSubmission.user_id == user_id,
            QuizSubmission.final_score.is_not(None),
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def apply_autosave_if_newer(
        self,
        submission_id: uuid.UUID,
        incoming_seq_num: int,
        student_answers: Dict[str, Any],
        flagged_questions: Optional[List[str]] = None,
        tab_blur_delta: int = 0,
        fullscreen_exit_delta: int = 0,
        violation_event: Optional[Dict[str, Any]] = None,
    ) -> bool:
        """
        Atomically persist autosave payload only when `incoming_seq_num > seq_num`.
        Returns True if the row was updated, False if the packet was stale.
        """
        strikes_delta = max(0, tab_blur_delta) + max(0, fullscreen_exit_delta)
        if violation_event and strikes_delta == 0:
            strikes_delta = 1

        values: Dict[str, Any] = {
            "seq_num": incoming_seq_num,
            "student_answers": student_answers,
            "tab_blur_count": QuizSubmission.tab_blur_count + max(0, tab_blur_delta),
            "fullscreen_exit_count": (
                QuizSubmission.fullscreen_exit_count + max(0, fullscreen_exit_delta)
            ),
            "strike_count": QuizSubmission.strike_count + strikes_delta,
        }
        if flagged_questions is not None:
            values["flagged_questions"] = flagged_questions
        if violation_event is not None:
            values["violation_logs"] = QuizSubmission.violation_logs.concat([violation_event])
            values["violation_logs_json"] = QuizSubmission.violation_logs_json.concat([violation_event])

        stmt = (
            update(QuizSubmission)
            .where(
                QuizSubmission.id == submission_id,
                QuizSubmission.status == SubmissionStatus.IN_PROGRESS.value,
                QuizSubmission.seq_num < incoming_seq_num,
                or_(
                    QuizSubmission.expires_at.is_(None),
                    QuizSubmission.expires_at >= func.now() - timedelta(minutes=5),
                ),
            )
            .values(**values)
            .returning(QuizSubmission.id)
        )
        result = await self.db.execute(stmt)
        updated = result.scalar_one_or_none() is not None
        await self.db.flush()
        return updated

    # ------------------------------------------------------------------
    # Quiz Attempt Questions (Tier-2 Per-student Snapshot)
    # ------------------------------------------------------------------
    async def bulk_create_attempt_questions(
        self,
        attempt_questions: Sequence[QuizAttemptQuestion],
    ) -> List[QuizAttemptQuestion]:
        items = list(attempt_questions)
        self.db.add_all(items)
        await self.db.flush()
        return items

    async def list_attempt_questions(
        self,
        submission_id: uuid.UUID,
    ) -> List[QuizAttemptQuestion]:
        stmt = (
            select(QuizAttemptQuestion)
            .where(QuizAttemptQuestion.submission_id == submission_id)
            .order_by(QuizAttemptQuestion.question_order.asc())
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def get_attempt_question_by_id(
        self,
        attempt_question_id: uuid.UUID,
    ) -> Optional[QuizAttemptQuestion]:
        stmt = select(QuizAttemptQuestion).where(
            QuizAttemptQuestion.id == attempt_question_id
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_attempt_questions_for_quiz_question(
        self,
        quiz_id: uuid.UUID,
        quiz_question_id: Optional[uuid.UUID] = None,
        question_id: Optional[uuid.UUID] = None,
    ) -> List[QuizAttemptQuestion]:
        """Fetch all student attempt snapshots matching a quiz question for ENTIRE_CLASS regrade."""
        stmt = (
            select(QuizAttemptQuestion)
            .join(QuizSubmission, QuizSubmission.id == QuizAttemptQuestion.submission_id)
            .where(QuizSubmission.quiz_id == quiz_id)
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
    # Quiz Regrades (48h Workflow)

    async def list_quiz_submissions_with_users(
        self,
        quiz_id: uuid.UUID,
        flagged_only: bool = False,
    ) -> List[Any]:
        """Query quiz submissions joined with User for instructor Alert Timeline review (T2-P-M4-04)."""
        stmt = (
            select(QuizSubmission, User)
            .join(User, User.id == QuizSubmission.user_id)
            .where(QuizSubmission.quiz_id == quiz_id)
        )
        if flagged_only:
            stmt = stmt.where(QuizSubmission.is_flagged.is_(True))
        stmt = stmt.order_by(QuizSubmission.started_at.desc())
        res = await self.db.execute(stmt)
        return list(res.all())
