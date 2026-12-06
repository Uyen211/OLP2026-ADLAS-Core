# A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Analytics service for individual quiz performance, participation, and top missed questions."""

from decimal import Decimal
from typing import Dict, List
import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.course.models import CourseEnrollment, LearningObjective
from app.modules.examination.exceptions import ExaminationNotFoundException
from app.modules.examination.models import (
    QuizAttemptQuestion, QuizRegrade, QuizSubmission,
)
from app.modules.system.models import User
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

    enrolled_rows = (
        await db.execute(
            select(CourseEnrollment.user_id, User.full_name, User.email, User.user_code)
            .join(User, User.id == CourseEnrollment.user_id)
            .where(
                CourseEnrollment.course_id == quiz.course_id,
                CourseEnrollment.contextual_role == "STUDENT",
                CourseEnrollment.enrollment_status == "ACTIVE",
            )
            .order_by(User.full_name.asc())
        )
    ).all()
    enrolled_count = len(enrolled_rows)

    submissions = list(await repo.list_submitted_submissions_by_quiz(quiz.id))
    best_by_student: Dict[uuid.UUID, Decimal] = {}
    answers_by_sub: Dict[uuid.UUID, dict] = {}
    flagged_count = 0
    for sub in submissions:
        if bool(getattr(sub, "is_flagged", False)):
            flagged_count += 1
        answers_by_sub[sub.id] = dict(sub.student_answers or {})
        raw = sub.final_score if sub.final_score is not None else sub.auto_score
        if raw is None:
            continue
        score = Decimal(str(raw))
        prev = best_by_student.get(sub.user_id)
        if prev is None or score > prev:
            best_by_student[sub.user_id] = score

    attempted_ids = {sub.user_id for sub in submissions}
    attempted_students = len(attempted_ids)
    not_attempted_list = [
        {"user_id": str(r.user_id), "full_name": r.full_name, "email": r.email, "user_code": r.user_code or ""}
        for r in enrolled_rows if r.user_id not in attempted_ids
    ]
    not_attempted_students = len(not_attempted_list)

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

    lo_breakdown: List[Dict[str, object]] = []
    if submission_ids and q_rows:
        lo_ids = list({q.lo_id for q in q_rows if getattr(q, "lo_id", None) is not None})
        lo_map: Dict[uuid.UUID, tuple[str, str]] = {}
        if lo_ids:
            lo_rows = (await db.execute(
                select(LearningObjective.id, LearningObjective.code, LearningObjective.bloom_level)
                .where(LearningObjective.id.in_(lo_ids))
            )).all()
            for row in lo_rows:
                lo_map[row.id] = (row.code, row.bloom_level or "")
        lo_stats: Dict[tuple[str, str], Dict[str, int]] = {}
        for q in q_rows:
            lo_id = getattr(q, "lo_id", None)
            if not lo_id or lo_id not in lo_map:
                continue
            key = lo_map[lo_id]
            entry = lo_stats.setdefault(key, {"total": 0, "correct": 0})
            entry["total"] += 1
            sub_ans = answers_by_sub.get(q.submission_id, {})
            raw_ans = sub_ans.get(str(q.id)) if str(q.id) in sub_ans else sub_ans.get(str(q.question_id))
            if _is_question_correct(q, raw_ans):
                entry["correct"] += 1
        lo_breakdown = [
            {
                "lo_code": lo_code, "bloom_level": bloom,
                "total": st["total"], "correct": st["correct"],
                "accuracy_percent": round((st["correct"] / max(1, st["total"])) * 100.0, 1),
            }
            for (lo_code, bloom), st in sorted(lo_stats.items())
        ]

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
        flagged_count=flagged_count,
        not_attempted_list=not_attempted_list,
        lo_breakdown=lo_breakdown,
    )


async def enrich_quiz_summaries(
    db: AsyncSession, course_id: uuid.UUID, items: list, actor: User, is_instructor: bool,
) -> None:
    """Populate per-quiz participation/flagging stats (instructor) or attempt/score/regrade state (student)."""
    if not items:
        return
    quiz_ids = [item.id for item in items]
    sub_rows = (await db.execute(
        select(QuizSubmission).where(
            QuizSubmission.quiz_id.in_(quiz_ids),
            QuizSubmission.status.in_(("SUBMITTED", "GRADED", "TIMED_OUT")),
        ).order_by(QuizSubmission.submitted_at.desc())
    )).scalars().all()
    if is_instructor:
        total_students = int((await db.scalar(select(func.count(CourseEnrollment.id)).where(
            CourseEnrollment.course_id == course_id,
            CourseEnrollment.contextual_role == "STUDENT",
            CourseEnrollment.enrollment_status == "ACTIVE",
        ))) or 0)
        by_quiz: Dict[uuid.UUID, list[QuizSubmission]] = {}
        for s in sub_rows:
            by_quiz.setdefault(s.quiz_id, []).append(s)
        for item in items:
            q_subs = by_quiz.get(item.id, [])
            item.total_students = total_students
            item.attempted_students = len({s.user_id for s in q_subs})
            item.flagged_count = sum(1 for s in q_subs if bool(getattr(s, "is_flagged", False)))
            item.pending_essay_count = sum(1 for s in q_subs if item.has_essay and s.status != "GRADED")
        return

    my_subs_by_quiz: Dict[uuid.UUID, list[QuizSubmission]] = {}
    for s in sub_rows:
        if s.user_id == actor.id:
            my_subs_by_quiz.setdefault(s.quiz_id, []).append(s)
    my_sub_ids = [s.id for s_list in my_subs_by_quiz.values() for s in s_list]
    regrade_by_sub: Dict[uuid.UUID, str] = {}
    if my_sub_ids:
        r_rows = (await db.execute(
            select(QuizRegrade.submission_id, QuizRegrade.status)
            .where(QuizRegrade.submission_id.in_(my_sub_ids))
            .order_by(QuizRegrade.created_at.desc())
        )).all()
        for sid, st in r_rows:
            regrade_by_sub.setdefault(sid, str(st))
    for item in items:
        my_list = my_subs_by_quiz.get(item.id, [])
        item.used_attempts = len(my_list)
        if my_list:
            latest = my_list[0]
            item.latest_submission_id = latest.id
            item.regrade_status = regrade_by_sub.get(latest.id)
            can_see_score = (
                item.grades_published_at is not None
                or str(item.grade_release_policy) == "IMMEDIATE"
            )
            if can_see_score:
                raw = latest.final_score if latest.final_score is not None else latest.auto_score
                item.latest_score = float(raw) if raw is not None else None
