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

"""Role-scoped actionable work for the course-list dashboard."""

import uuid
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.assessment.models import (
    Assignment, AssignmentMilestone, AssignmentSubmission, GroupJoinRequest, StudentGroup, VivaMemberSession,
)
from app.modules.course.models import Course, CourseEnrollment
from app.modules.examination.models import Quiz, QuizSubmission
from app.modules.identity.dependencies import CurrentUser, get_current_user

router = APIRouter(prefix="/api/v1/dashboard", tags=["Dashboard"])


class DashboardTask(BaseModel):
    id: str
    course_id: uuid.UUID
    course_name: str
    kind: Literal["ASSIGNMENT", "VIVA", "SUBMISSION_REVIEW", "GROUP_REQUEST", "QUIZ"]
    title: str
    body: str
    due_at: datetime | None = None
    state: Literal["OVERDUE", "UPCOMING", "PENDING"]
    target_url: str


class DashboardTasksResponse(BaseModel):
    role: Literal["STUDENT", "INSTRUCTOR", "MIXED", "NONE"]
    generated_at: datetime
    items: list[DashboardTask]


@router.get("/tasks", response_model=DashboardTasksResponse)
async def get_dashboard_tasks(
    limit: int = Query(20, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    horizon = now + timedelta(days=14)
    enrollments = (await db.execute(
        select(CourseEnrollment, Course)
        .join(Course, Course.id == CourseEnrollment.course_id)
        .where(
            CourseEnrollment.user_id == current_user.user.id,
            CourseEnrollment.enrollment_status == "ACTIVE",
            Course.status == "PUBLISHED",
        )
    )).all()
    student_courses = {enrollment.course_id: course for enrollment, course in enrollments
                       if enrollment.contextual_role == "STUDENT"}
    instructor_courses = {enrollment.course_id: course for enrollment, course in enrollments
                          if enrollment.contextual_role in {"INSTRUCTOR", "TA"}}
    items: list[DashboardTask] = []

    if student_courses:
        assignments = (await db.scalars(select(Assignment).where(
            Assignment.course_id.in_(student_courses.keys()),
            Assignment.is_published.is_(True),
            Assignment.due_date <= horizon,
            (Assignment.until_date.is_(None)) | (Assignment.until_date >= now),
        ))).all()
        assignment_ids = [item.id for item in assignments]
        submissions = (await db.scalars(select(AssignmentSubmission).where(
            AssignmentSubmission.assignment_id.in_(assignment_ids),
        ).order_by(AssignmentSubmission.submitted_at.desc()))) if assignment_ids else []
        submissions_by_assignment: dict[uuid.UUID, list[AssignmentSubmission]] = {}
        for submission in submissions:
            submissions_by_assignment.setdefault(submission.assignment_id, []).append(submission)
        member_sessions = (await db.scalars(select(VivaMemberSession).join(
            AssignmentSubmission, AssignmentSubmission.id == VivaMemberSession.submission_id,
        ).where(
            VivaMemberSession.student_id == current_user.user.id,
            VivaMemberSession.status.in_(("READY", "IN_PROGRESS", "GENERATING")),
            AssignmentSubmission.assignment_id.in_(assignment_ids),
        ))).all() if assignment_ids else []
        session_by_submission = {item.submission_id: item for item in member_sessions}
        milestones = (await db.scalars(select(AssignmentMilestone).where(
            AssignmentMilestone.assignment_id.in_(assignment_ids),
            AssignmentMilestone.due_date <= horizon,
            (AssignmentMilestone.until_date.is_(None)) | (AssignmentMilestone.until_date >= now),
        ).order_by(AssignmentMilestone.sort_order))) .all() if assignment_ids else []
        milestone_by_assignment: dict[uuid.UUID, list[AssignmentMilestone]] = {}
        for milestone in milestones:
            milestone_by_assignment.setdefault(milestone.assignment_id, []).append(milestone)
        user_id = str(current_user.user.id)
        for assignment in assignments:
            course = student_courses[assignment.course_id]
            related = submissions_by_assignment.get(assignment.id, [])
            targets = milestone_by_assignment.get(assignment.id) or [None]
            for milestone in targets:
                milestone_id = milestone.id if milestone else None
                due = milestone.due_date if milestone else assignment.due_date
                until = milestone.until_date if milestone else assignment.until_date
                milestone_title = milestone.title if milestone else assignment.title
                scoped = [item for item in related if item.milestone_id == milestone_id]
                personal = [item for item in scoped if item.user_id == current_user.user.id or any(
                    str(snapshot.get("student_id")) == user_id
                    for snapshot in (item.group_beneficiary_snapshot or [])
                    if isinstance(snapshot, dict)
                )]
                for submission in personal:
                    session = session_by_submission.get(submission.id)
                    if session:
                        items.append(DashboardTask(
                            id=f"viva:{session.id}", course_id=course.id, course_name=course.name,
                            kind="VIVA", title="Hoàn thành vấn đáp cá nhân",
                            body=f"{assignment.title} · {milestone_title} · trạng thái {session.status.lower()}.",
                            due_at=session.deadline_at or until or due,
                            state="OVERDUE" if session.deadline_at and session.deadline_at < now else "PENDING",
                            target_url=f"/courses/{course.id}/assignments/{assignment.id}",
                        ))
                if not personal:
                    items.append(DashboardTask(
                        id=f"milestone:{milestone_id}" if milestone_id else f"assignment:{assignment.id}",
                        course_id=course.id, course_name=course.name, kind="ASSIGNMENT",
                        title=milestone_title,
                        body="Bạn hoặc nhóm chưa nộp mốc này.", due_at=due,
                        state="OVERDUE" if due < now else "UPCOMING",
                        target_url=f"/courses/{course.id}/assignments/{assignment.id}",
                    ))
        quizzes = (await db.scalars(select(Quiz).where(
            Quiz.course_id.in_(student_courses.keys()),
            Quiz.status == "PUBLISHED",
            Quiz.available_until >= now,
            Quiz.available_until <= horizon,
        ))).all()
        if quizzes:
            submitted_quiz_ids = set((await db.scalars(select(QuizSubmission.quiz_id).where(
                QuizSubmission.quiz_id.in_([q.id for q in quizzes]),
                QuizSubmission.user_id == current_user.user.id,
            ))).all())
            for quiz in quizzes:
                if quiz.id not in submitted_quiz_ids:
                    course = student_courses[quiz.course_id]
                    items.append(DashboardTask(
                        id=f"quiz:{quiz.id}", course_id=course.id, course_name=course.name,
                        kind="QUIZ", title=quiz.title,
                        body="Bài kiểm tra / thi trực tuyến sắp đến hạn.",
                        due_at=quiz.available_until, state="UPCOMING",
                        target_url=f"/courses/{course.id}/exams/{quiz.id}",
                    ))

    if instructor_courses:
        assignments = (await db.scalars(select(Assignment).where(
            Assignment.course_id.in_(instructor_courses.keys()),
            Assignment.is_published.is_(True),
        ))).all()
        assignment_map = {item.id: item for item in assignments}
        assignment_ids = list(assignment_map)
        if assignment_ids:
            submissions = (await db.scalars(select(AssignmentSubmission).where(
                AssignmentSubmission.assignment_id.in_(assignment_ids),
                AssignmentSubmission.status.notin_(("GRADED",)),
            ).order_by(AssignmentSubmission.submitted_at.desc()))).all()
            for submission in submissions:
                assignment = assignment_map[submission.assignment_id]
                course = instructor_courses[assignment.course_id]
                items.append(DashboardTask(
                    id=f"review:{submission.id}", course_id=course.id, course_name=course.name,
                    kind="SUBMISSION_REVIEW", title="Bài nộp cần xem",
                    body=f"{assignment.title} · phiên bản {submission.version}.",
                    due_at=submission.submitted_at, state="PENDING",
                    target_url=f"/courses/{course.id}/assignments/{assignment.id}/speedgrader",
                ))
            requests = (await db.execute(select(GroupJoinRequest, StudentGroup, Assignment).join(
                StudentGroup, StudentGroup.id == GroupJoinRequest.group_id,
            ).join(Assignment, Assignment.id == StudentGroup.assignment_id).where(
                Assignment.course_id.in_(instructor_courses.keys()),
                GroupJoinRequest.status == "PENDING",
            ).order_by(GroupJoinRequest.requested_at.desc()))).all()
            for request, group, assignment in requests:
                course = instructor_courses[assignment.course_id]
                items.append(DashboardTask(
                    id=f"group-request:{request.id}", course_id=course.id, course_name=course.name,
                    kind="GROUP_REQUEST", title="Yêu cầu tham gia nhóm chờ xử lý",
                    body=f"{group.group_name} · {assignment.title}.", due_at=request.requested_at,
                    state="PENDING", target_url=f"/courses/{course.id}/assignments/{assignment.id}/groups",
                ))

    roles = (bool(student_courses), bool(instructor_courses))
    role = "MIXED" if all(roles) else "STUDENT" if roles[0] else "INSTRUCTOR" if roles[1] else "NONE"
    state_rank = {"OVERDUE": 0, "PENDING": 1, "UPCOMING": 2}
    items.sort(key=lambda item: (state_rank[item.state], item.due_at or horizon, item.title.casefold()))
    return DashboardTasksResponse(role=role, generated_at=now, items=items[:limit])
