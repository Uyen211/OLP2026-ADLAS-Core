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

"""Public service contract exposed by Examination Context for TV1 (Gradebook) and TV2 (AI Tutor)."""

from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta, timezone
from decimal import Decimal
from typing import Optional
import uuid
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.public_api import CoursePublicService
from app.modules.examination.enums import QuestionType, QuizStatus, SecurityMode, SubmissionStatus
from app.modules.examination.exceptions import ExamAiLockedException
from app.modules.examination.models import Question, Quiz, QuizAttemptQuestion, QuizSubmission
from app.modules.examination.repository import ExaminationRepository
from app.modules.examination.security_rules import GRACE_PERIOD_MINUTES


@dataclass(frozen=True)
class ActiveExamSessionDTO:
    """Read-only active exam session status used by Learning/AI Tutor to enforce E-13."""

    has_active_session: bool
    is_ai_locked: bool
    quiz_id: Optional[uuid.UUID] = None
    submission_id: Optional[uuid.UUID] = None
    expires_at: Optional[datetime] = None


class ExaminationPublicService:
    """Public cross-module interface without exposing examination.* ORM internals."""

    def __init__(
        self,
        db: AsyncSession,
        repo: Optional[ExaminationRepository] = None,
    ):
        self.db = db
        self.repo = repo or ExaminationRepository(db)

    async def get_active_controlled_session(
        self,
        course_id: uuid.UUID,
        user_id: uuid.UUID,
        now: Optional[datetime] = None,
    ) -> ActiveExamSessionDTO:
        """Return whether the student is currently in an active CONTROLLED / AI-locked exam."""
        current_time = now or datetime.now(timezone.utc)
        sub = await self.repo.get_active_ai_locked_submission_for_user(
            course_id=course_id,
            user_id=user_id,
            now=current_time,
        )
        if sub is None:
            return ActiveExamSessionDTO(has_active_session=False, is_ai_locked=False)

        quiz = await self.repo.get_quiz_by_id(sub.quiz_id)
        is_controlled_locked = bool(
            quiz is not None
            and quiz.is_ai_locked
            and quiz.security_mode in (
                SecurityMode.CONTROLLED.value,
                SecurityMode.REMOTE_PROCTORED.value,
            )
        )
        return ActiveExamSessionDTO(
            has_active_session=True,
            is_ai_locked=is_controlled_locked,
            quiz_id=sub.quiz_id,
            submission_id=sub.id,
            expires_at=sub.expires_at,
        )

    async def assert_ai_tutor_allowed(
        self,
        course_id: uuid.UUID,
        user_id: uuid.UUID,
        now: Optional[datetime] = None,
    ) -> None:
        """Raise ExamAiLockedException (E-13) if student has an active AI-locked exam session."""
        session_info = await self.get_active_controlled_session(course_id, user_id, now=now)
        if session_info.has_active_session and session_info.is_ai_locked:
            raise ExamAiLockedException()

    async def lock_tutor_actor(self, user_id):
        await self.repo.lock_tutor_actor(user_id)

    async def tutor_epoch(self, user_id):
        return await self.repo.tutor_epoch(user_id)

    async def tutor_locked(self, user_id):
        return await self.repo.has_active_socratic_lock(user_id, datetime.now(UTC))

    async def reject_tutor_access(self, user_id, operation, request_id):
        await self.repo.lock_tutor_actor(user_id)
        try:
            attempt = await self.repo.active_tutor_attempt(user_id, datetime.now(UTC))
            if await self.repo.was_tutor_access_recorded(user_id, operation, request_id):
                await self.db.commit()
            elif attempt is not None:
                await self.repo.record_tutor_access(user_id, operation, request_id, attempt)
                await self.db.commit()
            else:
                return
        except SQLAlchemyError:
            await self.db.rollback()
            raise ExamAiLockedException() from None
        error = ExamAiLockedException()
        error.detail["audit_recorded"] = True
        raise error

    async def assert_socratic_allowed(
        self,
        user_id: uuid.UUID,
        now: datetime | None = None,
    ) -> None:
        """Apply E-13 to this account regardless of the material's course."""
        if await self.repo.has_active_socratic_lock(user_id, now or datetime.now(UTC)):
            raise ExamAiLockedException()

    async def get_best_quiz_score(
        self,
        quiz_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> Optional[Decimal]:
        """Return the highest graded `final_score` for a student across all attempts (max_attempts)."""
        return await self.repo.get_best_score_for_user(quiz_id, user_id)


async def is_lo_referenced_by_examination(db: AsyncSession, lo_id: uuid.UUID) -> bool:
    """BR-LO-01 callback: block deletion of LOs referenced by active examination questions."""
    stmt = select(Question.id).where(Question.lo_id == lo_id, Question.is_active.is_(True)).limit(1)
    return (await db.execute(stmt)).scalar_one_or_none() is not None


def register_examination_hooks() -> None:
    """Register cross-module hooks with CoursePublicService."""
    CoursePublicService.register_lo_reference_checker(
        "examination",
        is_lo_referenced_by_examination,
    )


register_examination_hooks()


async def read_dashboard_quizzes(db: AsyncSession, course_id: uuid.UUID, student_id: uuid.UUID):
    attempts = select(QuizSubmission.id).where(
        QuizSubmission.quiz_id == Quiz.id, QuizSubmission.user_id == student_id,
    ).correlate(Quiz)
    completed = attempts.where(QuizSubmission.submitted_at.is_not(None)).exists()
    grace = timedelta(minutes=GRACE_PERIOD_MINUTES)
    expires = func.coalesce(QuizSubmission.expires_at, Quiz.available_until)
    active = attempts.where(
        QuizSubmission.status == SubmissionStatus.IN_PROGRESS.value,
        (expires > func.now())
        | ((func.coalesce(QuizSubmission.tutor_security_mode, Quiz.security_mode) != SecurityMode.PRACTICE.value)
           & (expires + grace >= func.now())),
    ).exists()
    result = await db.execute(
        select(
            Quiz.id, Quiz.title, Quiz.available_from, Quiz.available_until,
            Quiz.status == QuizStatus.PUBLISHED.value, completed, active,
        ).where(Quiz.course_id == course_id, Quiz.status.in_([QuizStatus.PUBLISHED.value, QuizStatus.CLOSED.value]))
    )
    return result.all()


async def read_heatmap_exam_signals(db: AsyncSession, course_id: uuid.UUID) -> dict:
    """Collect objective quiz answers by submission week and frozen learning objective."""
    from app.modules.examination.scoring import score_question_from_snapshot

    start_date = await CoursePublicService(db).get_course_start_date(course_id)
    if start_date is None:
        return {"cells": {}, "unmapped_lo_count": 0, "average_scores": {}}

    rows = (await db.execute(
        select(QuizAttemptQuestion, QuizSubmission)
        .join(QuizSubmission, QuizAttemptQuestion.submission_id == QuizSubmission.id)
        .join(Quiz, QuizSubmission.quiz_id == Quiz.id)
        .where(
            Quiz.course_id == course_id,
            Quiz.status.in_([QuizStatus.PUBLISHED.value, QuizStatus.CLOSED.value]),
            QuizSubmission.submitted_at.is_not(None),
        )
    )).all()
    cells = defaultdict(lambda: {
        "attempts": 0, "wrong": 0, "student_ids": set(),
        "struggling_student_ids": set(), "questions": {},
    })
    scores = defaultdict(dict)
    unmapped = set()
    for question, submission in rows:
        score = submission.final_score if submission.final_score is not None else submission.auto_score
        if score is not None:
            best = scores[submission.user_id]
            best[submission.quiz_id] = max(score, best.get(submission.quiz_id, score))

        if question.question_type not in (QuestionType.MULTIPLE_CHOICE.value, QuestionType.MULTI_SELECT.value):
            continue
        question_key = question.question_id or question.question_text
        if question.lo_id is None:
            unmapped.add(question_key)
            continue
        week = max(1, (submission.submitted_at.date() - start_date).days // 7 + 1)
        cell = cells[(week, question.lo_id)]
        answer = (submission.student_answers or {}).get(str(question.id))
        values = answer if isinstance(answer, list) else [answer]
        selected = [str(value).strip().upper() for value in values if value is not None]
        wrong = score_question_from_snapshot(
            question.question_type, question.options_snapshot, selected, 1,
        ) < 1
        cell["attempts"] += 1
        cell["wrong"] += int(wrong)
        cell["student_ids"].add(submission.user_id)
        if wrong:
            cell["struggling_student_ids"].add(submission.user_id)
        stats = cell["questions"].setdefault(question_key, {
            "question_text": question.question_text, "total": 0, "wrong": 0,
            "distractors": defaultdict(int),
        })
        stats["total"] += 1
        stats["wrong"] += int(wrong)
        for option in question.options_snapshot:
            key = str(option.get("key") or option.get("id") or "")
            if key and key in selected and not option.get("is_correct"):
                stats["distractors"][option.get("text") or key] += 1

    for cell in cells.values():
        ranked = sorted(
            cell.pop("questions").values(),
            key=lambda item: item["wrong"] / item["total"],
            reverse=True,
        )
        cell["top_questions"] = [
            {
                "question_text": item["question_text"],
                "source": "EXAM",
                "wrong_rate": round(item["wrong"] / item["total"] * 100, 2),
                "distractor_rates": {
                    option: round(count / item["total"] * 100, 2)
                    for option, count in item["distractors"].items()
                },
            }
            for item in ranked[:3] if item["wrong"]
        ]

    return {
        "cells": dict(cells),
        "unmapped_lo_count": len(unmapped),
        "average_scores": {
            user_id: sum(best.values()) / len(best) for user_id, best in scores.items()
        },
    }
