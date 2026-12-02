# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

import logging
from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from app.core.database import get_db
from app.modules.analytics.student_dashboard_phase2 import (
    GradeDetailResponse,
    GradeSummaryItem,
    RadarSummary,
    _extract_criteria_entries,
    compute_bloom_breakdown,
    compute_radar_axes,
    load_criterion_mappings,
    load_owner_viva_qa,
)
from app.modules.assessment.public_api import read_dashboard_assignments
from app.modules.course.enums import ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.examination.public_api import read_dashboard_quizzes
from app.modules.gradebook.public_api import GradebookPublicService
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.learning.public_api import read_dashboard_progress
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/api/v1/courses", tags=["Student Dashboard"])
logger = logging.getLogger(__name__)


class Count(BaseModel):
    completed: int = 0
    total: int = 0


class Week(Count):
    id: UUID
    title: str


class Progress(BaseModel):
    materials: Count | None
    assignments: Count | None
    quizzes: Count | None
    weeks: list[Week] | None
    percent: int | None


class Task(BaseModel):
    id: UUID
    title: str
    kind: str
    state: str
    path: str | None = None
    opens_at: datetime | None = None
    due_at: datetime | None = None


class Dashboard(BaseModel):
    server_time: datetime
    progress: Progress
    todo: list[Task]
    unavailable_sources: list[str]
    grades: list[GradeSummaryItem] = []
    radar: RadarSummary | None = None


async def read_source(db, reader, course_id, student_id):
    try:
        async with db.begin_nested():
            return await reader(db, course_id, student_id)
    except SQLAlchemyError:
        logger.exception("Student dashboard source unavailable: %s", reader.__name__)
        return None


def build_dashboard(course_id, now, materials, assignments, quizzes):
    weeks = {}
    for week_id, title, material_id, completed in materials or ():
        week = weeks.setdefault(week_id, Week(id=week_id, title=title))
        if material_id is not None:
            week.total += 1
            week.completed += int(completed)
    material_count = (
        None
        if materials is None
        else Count(
            total=sum(w.total for w in weeks.values()),
            completed=sum(w.completed for w in weeks.values()),
        )
    )
    assignment_count = None if assignments is None else Count(total=len(assignments))
    quiz_count = None if quizzes is None else Count(total=len(quizzes))
    tasks = []
    for item_id, title, opens, due, cutoff, submission_id, viva_status in (
        assignments or ()
    ):
        if submission_id is not None:
            assignment_count.completed += 1
            if viva_status in {"READY", "IN_PROGRESS"}:
                tasks.append(
                    Task(
                        id=submission_id,
                        title=title,
                        kind="viva",
                        state="ready",
                        path=f"/viva/{submission_id}",
                    )
                )
            elif viva_status in {"PENDING_VIVA", "PREPARING"}:
                tasks.append(
                    Task(id=submission_id, title=title, kind="viva", state="pending")
                )
            continue
        if cutoff is not None and now > cutoff:
            continue
        upcoming = opens is not None and now < opens
        late = now > due
        tasks.append(
            Task(
                id=item_id,
                title=title,
                kind="assignment",
                state="upcoming" if upcoming else "late" if late else "ready",
                path=None
                if upcoming
                else f"/courses/{course_id}/assignments/{item_id}",
                opens_at=opens if upcoming else None,
                due_at=cutoff if late else due,
            )
        )

    for item_id, title, opens, closes, published, completed, active in quizzes or ():
        if completed:
            quiz_count.completed += 1
        if not published or now >= closes or (completed and not active):
            continue
        upcoming = now < opens
        tasks.append(
            Task(
                id=item_id,
                title=title,
                kind="quiz",
                state="upcoming" if upcoming else "resume" if active else "ready",
                path=None if upcoming else f"/courses/{course_id}/exams/{item_id}/take",
                opens_at=opens if upcoming else None,
                due_at=closes,
            )
        )

    tasks.sort(
        key=lambda task: (
            task.path is None,
            task.opens_at or task.due_at or datetime.max.replace(tzinfo=UTC),
            str(task.id),
        )
    )
    counts = {
        "materials": material_count,
        "assignments": assignment_count,
        "quizzes": quiz_count,
    }
    unavailable = [name for name, count in counts.items() if count is None]
    total = sum(count.total for count in counts.values() if count is not None)
    completed = sum(count.completed for count in counts.values() if count is not None)
    return Dashboard(
        server_time=now,
        todo=tasks,
        unavailable_sources=unavailable,
        progress=Progress(
            **counts,
            weeks=None if materials is None else list(weeks.values()),
            percent=round(completed * 100 / total)
            if total and not unavailable
            else None,
        ),
    )


@router.get("/{course_id}/analytics/student-dashboard", response_model=Dashboard)
async def get_student_dashboard(
    course_id: UUID,
    response: Response,
    db: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    student_id = user.user.id
    await CoursePublicService(db).assert_course_role(
        course_id, student_id, [ContextualRole.STUDENT]
    )
    response.headers["Cache-Control"] = "private, no-store"
    materials = await read_source(db, read_dashboard_progress, course_id, student_id)
    assignments = await read_source(
        db, read_dashboard_assignments, course_id, student_id
    )
    quizzes = await read_source(db, read_dashboard_quizzes, course_id, student_id)
    dashboard = build_dashboard(
        course_id, datetime.now(UTC), materials, assignments, quizzes
    )
    published_grades = await read_source(
        db,
        lambda s, c, u: GradebookPublicService(s).read_student_published_grades(c, u),
        course_id,
        student_id,
    )
    if published_grades is None:
        dashboard.unavailable_sources.append("grades")
        return dashboard

    criterion_ids = list(
        {
            str(entry["criterion_id"])
            for g in published_grades
            if not g.get("is_muted")
            for entry in _extract_criteria_entries(g.get("rubric_scores"))
            if entry.get("criterion_id")
        }
    )
    mappings = await read_source(
        db, lambda s, _c, _u: load_criterion_mappings(s, criterion_ids), course_id, student_id
    )
    dashboard.grades = [
        GradeSummaryItem(
            column_id=g["column_id"],
            title=g["title"],
            group_name=g["group_name"],
            item_type=g["item_type"],
            item_id=g["item_id"],
            max_points=float(g["max_points"]),
            is_muted=bool(g["is_muted"]),
            score=None if g["is_muted"] or g["score"] is None else float(g["score"]),
            graded_at=None if g["is_muted"] or g["graded_at"] is None else g["graded_at"].isoformat(),
            has_feedback=bool(not g["is_muted"] and g.get("feedback")),
            has_rubric=bool(not g["is_muted"] and _extract_criteria_entries(g.get("rubric_scores"))),
            has_viva=bool(not g["is_muted"] and g.get("submission_id")),
            has_bloom=bool(not g["is_muted"] and g["item_type"] == "EXAMINATION" and g.get("attempt_id")),
        )
        for g in published_grades
    ]
    dashboard.radar = compute_radar_axes(published_grades, mappings or {})
    return dashboard


@router.get(
    "/{course_id}/analytics/grade-columns/{column_id}/detail",
    response_model=GradeDetailResponse,
)
async def get_student_grade_column_detail(
    course_id: UUID,
    column_id: UUID,
    response: Response,
    db: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    student_id = user.user.id
    await CoursePublicService(db).assert_course_role(
        course_id, student_id, [ContextualRole.STUDENT]
    )
    response.headers["Cache-Control"] = "private, no-store"
    published_grades = await GradebookPublicService(db).read_student_published_grades(
        course_id, student_id
    )
    target = next((g for g in published_grades if g["column_id"] == column_id), None)
    if target is None or target.get("is_muted"):
        raise HTTPException(
            status_code=403,
            detail={
                "code": "E-DASH-01",
                "message": "Bài tập này hiện đang trong quá trình chấm điểm và đối soát. Điểm số chính thức sẽ hiển thị sau khi Giảng viên công bố.",
            },
        )
    viva_qa = await load_owner_viva_qa(db, target.get("submission_id"), student_id)
    bloom_status = "NOT_APPLICABLE"
    bloom_groups = []
    if target.get("item_type") == "EXAMINATION":
        attempt_id = target.get("attempt_id")
        if attempt_id is None:
            bloom_status = "UNAVAILABLE"
        else:
            from app.modules.examination.models import (
                QuizAttemptQuestion,
                QuizSubmission,
            )
            from sqlalchemy import select as sa_select

            sub = (
                await db.execute(
                    sa_select(QuizSubmission).where(
                        QuizSubmission.id == attempt_id,
                        QuizSubmission.user_id == student_id,
                    )
                )
            ).scalar_one_or_none()
            q_rows = (
                await db.execute(
                    sa_select(
                        QuizAttemptQuestion.id,
                        QuizAttemptQuestion.bloom_level,
                        QuizAttemptQuestion.default_points,
                    ).where(QuizAttemptQuestion.submission_id == attempt_id)
                )
            ).all()
            if sub is None or not q_rows:
                bloom_status = "UNAVAILABLE"
            else:
                manual_scores = sub.manual_scores or {}
                student_answers = sub.student_answers or {}
                question_payloads = []
                for q_id, bloom_lvl, default_pts in q_rows:
                    qid_str = str(q_id)
                    earned = manual_scores.get(qid_str)
                    if earned is None and isinstance(student_answers.get(qid_str), dict):
                        earned = student_answers[qid_str].get("points_awarded")
                    question_payloads.append(
                        {
                            "bloom_level": bloom_lvl,
                            "earned_points": earned,
                            "max_points": default_pts,
                        }
                    )
                bloom_status, bloom_groups = compute_bloom_breakdown(
                    question_payloads,
                    None if target.get("score") is None else float(target["score"]),
                )
    return GradeDetailResponse(
        column_id=target["column_id"],
        title=target["title"],
        score=None if target.get("score") is None else float(target["score"]),
        max_points=float(target["max_points"]),
        feedback=target.get("feedback"),
        audio_url=None,
        rubric_items=_extract_criteria_entries(target.get("rubric_scores")),
        viva_qa=viva_qa,
        bloom_status=bloom_status,
        bloom_groups=bloom_groups,
    )
