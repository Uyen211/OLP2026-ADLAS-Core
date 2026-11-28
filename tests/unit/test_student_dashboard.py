# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from app.modules.analytics import student_dashboard
from app.modules.course.enums import ContextualRole
from app.modules.course.exceptions import CourseForbiddenException
from fastapi import Response

NOW = datetime(2026, 11, 29, tzinfo=UTC)


def test_progress_and_actionable_tasks():
    course_id, week_id, submission_id = uuid4(), uuid4(), uuid4()
    deadline = NOW + timedelta(days=1)
    result = student_dashboard.build_dashboard(
        course_id,
        NOW,
        [(week_id, "Week 1", uuid4(), True), (week_id, "Week 1", uuid4(), False)],
        [
            (uuid4(), "Submitted", None, NOW, None, submission_id, "READY"),
            (uuid4(), "Late", None, NOW - timedelta(hours=1), deadline, None, None),
            (
                uuid4(),
                "Closed",
                None,
                NOW - timedelta(days=2),
                NOW - timedelta(days=1),
                None,
                None,
            ),
        ],
        [
            (uuid4(), "Completed", NOW, deadline, True, True, False),
            (
                uuid4(),
                "Upcoming",
                deadline,
                deadline + timedelta(days=1),
                True,
                False,
                False,
            ),
        ],
    )
    assert result.progress.percent == 43
    assert result.progress.attendance == 5
    assert result.progress.weeks[0].completed == 1
    assert [(task.title, task.state) for task in result.todo] == [
        ("Late", "late"),
        ("Submitted", "ready"),
        ("Upcoming", "upcoming"),
    ]
    assert result.todo[1].path == f"/viva/{submission_id}"
    assert result.todo[2].path is None


def test_partial_sources_keep_available_counts():
    result = student_dashboard.build_dashboard(uuid4(), NOW, [], None, [])
    assert result.progress.percent is None
    assert result.progress.attendance is None
    assert result.progress.quizzes.total == 0
    assert result.unavailable_sources == ["assignments"]


@pytest.mark.asyncio
async def test_dashboard_checks_student_membership_before_reading(monkeypatch):
    guard = AsyncMock(side_effect=CourseForbiddenException())
    source = AsyncMock()
    monkeypatch.setattr(
        student_dashboard.CoursePublicService, "assert_course_role", guard
    )
    monkeypatch.setattr(student_dashboard, "read_source", source)
    course_id, student_id = uuid4(), uuid4()

    with pytest.raises(CourseForbiddenException):
        await student_dashboard.get_student_dashboard(
            course_id,
            Response(),
            None,
            SimpleNamespace(user=SimpleNamespace(id=student_id)),
        )

    guard.assert_awaited_once_with(course_id, student_id, [ContextualRole.STUDENT])
    source.assert_not_awaited()
