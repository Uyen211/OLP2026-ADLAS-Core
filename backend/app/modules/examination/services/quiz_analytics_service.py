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

"""Analytics service for individual quiz performance, participation, and top missed questions."""

from decimal import Decimal
from typing import Dict, List
import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.course.models import CourseEnrollment
from app.modules.examination.exceptions import ExaminationNotFoundException
from app.modules.examination.models import QuizAttemptQuestion, QuizSubmission
from app.modules.examination.schemas.quiz import (
    QuizAnalyticsResponse,
    QuizQuestionStatItem,
    QuizScoreBucket,
)


def _is_question_correct(q: QuizAttemptQuestion, raw_answer: object) -> bool:
    if isinstance(raw_answer, dict) and raw_answer.get("is_correct") is not None:
        return bool(raw_answer.get("is_correct"))
    correct_keys = {
        str(opt.get("key") or opt.get("id") or "").strip()
        for opt in (q.options_snapshot or [])
        if isinstance(opt, dict) and bool(opt.get("is_correct"))
    }
    if not correct_keys:
        return False
    selected: List[str] = []
    if isinstance(raw_answer, dict):
        vals = raw_answer.get("selected_keys") or raw_answer.get("selected_option_ids") or []
        if isinstance(vals, list):
            selected = [str(v).strip() for v in vals]
    elif isinstance(raw_answer, list):
        selected = [str(v).strip() for v in raw_answer]
    elif isinstance(raw_answer, str) and raw_answer.strip():
        selected = [raw_answer.strip()]
    return set(selected) == correct_keys


async def compute_quiz_analytics(
    db: AsyncSession,
    repo,
    quiz_id: uuid.UUID,
    actor,
    assert_instructor_fn,
) -> QuizAnalyticsResponse:
    """Compute participation, score distribution, and top missed questions for a quiz."""
    quiz = await repo.get_quiz_by_id(quiz_id)
    if quiz is None:
        raise ExaminationNotFoundException("Khong tim thay ky thi.")

    await assert_instructor_fn(quiz.course_id, actor)

    enrolled_count = int(
        (
            await db.scalar(
                select(func.count(CourseEnrollment.id)).where(
                    CourseEnrollment.course_id == quiz.course_id,
                    CourseEnrollment.contextual_role == "STUDENT",
                    CourseEnrollment.enrollment_status == "ACTIVE",
                )
            )
        )
        or 0
    )

    submissions = list(await repo.list_submitted_submissions_by_quiz(quiz.id))
    best_by_student: Dict[uuid.UUID, Decimal] = {}
    answers_by_sub: Dict[uuid.UUID, dict] = {}
    for sub in submissions:
        answers_by_sub[sub.id] = dict(sub.student_answers or {})
        raw = sub.final_score if sub.final_score is not None else sub.auto_score
        if raw is None:
            continue
        score = Decimal(str(raw))
        prev = best_by_student.get(sub.user_id)
        if prev is None or score > prev:
            best_by_student[sub.user_id] = score

    attempted_students = len({sub.user_id for sub in submissions})
    not_attempted_students = max(0, enrolled_count - attempted_students)

    scores = list(best_by_student.values())
    avg_score = round(float(sum(scores) / len(scores)), 2) if scores else None
    max_score = round(float(max(scores)), 2) if scores else None
    min_score = round(float(min(scores)), 2) if scores else None

    buckets = [
        ("0 - 4.0", 0.0, 4.0),
        ("4.0 - 5.5", 4.0, 5.5),
        ("5.5 - 7.0", 5.5, 7.0),
        ("7.0 - 8.5", 7.0, 8.5),
        ("8.5 - 10", 8.5, 10.01),
    ]
    distribution = [
        QuizScoreBucket(label=label, count=sum(1 for s in scores if lo <= float(s) < hi))
        for label, lo, hi in buckets
    ]

    top_missed: List[QuizQuestionStatItem] = []
    submission_ids = list(answers_by_sub.keys())
    if submission_ids:
        q_rows = (
            await db.execute(
                select(QuizAttemptQuestion).where(QuizAttemptQuestion.submission_id.in_(submission_ids))
            )
        ).scalars().all()
        stats: Dict[str, Dict[str, object]] = {}
        for q in q_rows:
            key = str(q.question_id or q.question_text)
            entry = stats.setdefault(
                key,
                {
                    "question_text": q.question_text,
                    "question_type": q.question_type,
                    "total": 0,
                    "wrong": 0,
                },
            )
            entry["total"] = int(entry["total"]) + 1
            sub_ans = answers_by_sub.get(q.submission_id, {})
            raw_ans = sub_ans.get(str(q.id)) if str(q.id) in sub_ans else sub_ans.get(str(q.question_id))
            if not _is_question_correct(q, raw_ans):
                entry["wrong"] = int(entry["wrong"]) + 1

        ranked = sorted(
            stats.values(),
            key=lambda e: (int(e["wrong"]) / max(1, int(e["total"])), int(e["wrong"])),
            reverse=True,
        )[:10]
        for item in ranked:
            total = int(item["total"])
            wrong = int(item["wrong"])
            if wrong <= 0:
                continue
            top_missed.append(
                QuizQuestionStatItem(
                    question_text=str(item["question_text"]),
                    question_type=str(item["question_type"]),
                    total_attempts=total,
                    wrong_count=wrong,
                    wrong_rate_percent=round((wrong / max(1, total)) * 100.0, 1),
                )
            )

    return QuizAnalyticsResponse(
        quiz_id=quiz.id,
        quiz_title=quiz.title,
        total_students=enrolled_count,
        attempted_students=attempted_students,
        not_attempted_students=not_attempted_students,
        total_submissions=len(submissions),
        average_score=avg_score,
        highest_score=max_score,
        lowest_score=min_score,
        score_distribution=distribution,
        top_missed_questions=top_missed,
    )
