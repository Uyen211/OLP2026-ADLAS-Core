# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

import logging
from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from app.core.database import get_db
from app.modules.assessment.public_api import read_dashboard_assignments
from app.modules.course.enums import ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.examination.public_api import read_dashboard_quizzes
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.learning.public_api import read_dashboard_progress
from fastapi import APIRouter, Depends, Response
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
    attendance: float | None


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
            attendance=round(material_count.completed * 10 / material_count.total, 1)
            if material_count and material_count.total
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
    return build_dashboard(
        course_id, datetime.now(UTC), materials, assignments, quizzes
    )
