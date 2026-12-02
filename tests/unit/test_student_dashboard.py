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

from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from app.modules.analytics import student_dashboard
from app.modules.analytics.student_dashboard_phase2 import (
    compute_bloom_breakdown,
    compute_radar_axes,
)
from app.modules.course.enums import ContextualRole
from app.modules.course.exceptions import CourseForbiddenException
from fastapi import HTTPException, Response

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


def test_radar_excludes_muted_and_unmapped_and_deduplicates():
    c1, c2, c3, c4 = str(uuid4()), str(uuid4()), str(uuid4()), str(uuid4())
    mappings = {
        (c1, 1): "PRACTICE",
        (c2, 1): "KNOWLEDGE",
        (c3, 1): "VERIFICATION",
        # c4 intentionally unmapped
    }
    grades = [
        {
            "is_muted": False,
            "rubric_scores": [
                {"criterion_id": c1, "version": 1, "evidence_id": "ev-1", "score": 7, "max_points": 10},
                # Duplicate evidence_id from Viva should not be double-counted
                {"criterion_id": c1, "version": 1, "evidence_id": "ev-1", "score": 7, "max_points": 10},
                {"criterion_id": c2, "version": 1, "score": 0, "max_points": 5},
                {"criterion_id": c4, "version": 1, "score": 5, "max_points": 5},
            ],
        },
        {
            "is_muted": False,
            "rubric_scores": [
                {"criterion_id": c1, "version": 1, "evidence_id": "ev-2", "score": 9, "max_points": 10},
            ],
        },
        {
            # Muted column must never enter numerator, denominator, or evidence count
            "is_muted": True,
            "rubric_scores": [
                {"criterion_id": c3, "version": 1, "score": 10, "max_points": 10},
            ],
        },
    ]
    radar = compute_radar_axes(grades, mappings)
    by_key = {ax.key: ax for ax in radar.axes}
    assert by_key["PRACTICE"].score == 80.0
    assert by_key["PRACTICE"].evidence_count == 2
    assert by_key["KNOWLEDGE"].score == 0.0
    assert by_key["KNOWLEDGE"].evidence_count == 1
    assert by_key["VERIFICATION"].score is None
    assert by_key["VERIFICATION"].evidence_count == 0
    assert by_key["PROBLEM_SOLVING"].score is None


def test_bloom_breakdown_rules():
    status, groups = compute_bloom_breakdown(
        [
            {"bloom_level": "UNDERSTAND", "earned_points": 2.0, "max_points": 2.0},
            {"bloom_level": "UNDERSTAND", "earned_points": 1.0, "max_points": 2.0},
            {"bloom_level": "APPLY", "earned_points": 3.0, "max_points": 4.0},
        ],
        6.0,
    )
    assert status == "AVAILABLE"
    by_lvl = {g.bloom_level: g for g in groups}
    assert by_lvl["UNDERSTAND"].earned_points == 3.0
    assert by_lvl["UNDERSTAND"].max_points == 4.0
    assert by_lvl["UNDERSTAND"].question_count == 2
    assert by_lvl["APPLY"].earned_points == 3.0

    # Missing bloom_level on legacy attempt -> UNAVAILABLE
    status_legacy, _ = compute_bloom_breakdown(
        [{"bloom_level": None, "earned_points": 2.0, "max_points": 2.0}], 2.0
    )
    assert status_legacy == "UNAVAILABLE"

    # Manual total override mismatch -> UNAVAILABLE
    status_mismatch, _ = compute_bloom_breakdown(
        [{"bloom_level": "APPLY", "earned_points": 2.0, "max_points": 2.0}], 5.0
    )
    assert status_mismatch == "UNAVAILABLE"


@pytest.mark.asyncio
async def test_detail_blocks_muted_and_re_muted_columns(monkeypatch):
    course_id, column_id, student_id = uuid4(), uuid4(), uuid4()
    monkeypatch.setattr(
        student_dashboard.CoursePublicService, "assert_course_role", AsyncMock()
    )

    class _FakeGB:
        def __init__(self, _db):
            pass

        async def read_student_published_grades(self, _c, _s):
            return [{"column_id": column_id, "is_muted": True}]

    monkeypatch.setattr(student_dashboard, "GradebookPublicService", _FakeGB)
    with pytest.raises(HTTPException) as exc:
        await student_dashboard.get_student_grade_column_detail(
            course_id,
            column_id,
            Response(),
            None,
            SimpleNamespace(user=SimpleNamespace(id=student_id)),
        )
    assert exc.value.status_code == 403
