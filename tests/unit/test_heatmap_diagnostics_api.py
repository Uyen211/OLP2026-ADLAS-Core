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

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy.exc import SQLAlchemyError

from app.core.database import get_db
from app.modules.analytics.heatmap_router import router as heatmap_router
from app.modules.analytics.heatmap_schemas import CellStatus

from app.modules.analytics.heatmap_service import classify_cell_status, compute_struggle_rates
from app.modules.course.enums import BloomLevel, ContextualRole
from app.modules.course.exceptions import CourseForbiddenException
from app.modules.course.public_api import LODTO, StudentEnrollmentDTO
from app.modules.identity.dependencies import get_current_user

app = FastAPI()
app.include_router(heatmap_router)


def _make_db_mock():
    db = MagicMock()
    nested_cm = MagicMock()
    nested_cm.__aenter__ = AsyncMock(return_value=None)
    nested_cm.__aexit__ = AsyncMock(return_value=False)
    db.begin_nested.return_value = nested_cm
    db.commit = AsyncMock()
    db.execute = AsyncMock()
    return db


@pytest.mark.parametrize(("rate", "expected"), [
    (None, CellStatus.NO_DATA),
    (19.99, CellStatus.MASTERED),
    (20, CellStatus.CAUTION),
    (40, CellStatus.CAUTION),
    (40.01, CellStatus.BLIND_SPOT),
])
def test_struggle_rate_thresholds(rate, expected):
    assert classify_cell_status(rate) == expected


@pytest.mark.parametrize(("counts", "rates"), [
    ((4, 3, 6, 1), (45.83, 39.87)),
    ((0, 0, 1, 1), (100.0, 40.0)),
    ((1, 0, 0, 0), (0.0, 15.0)),
    ((0, 0, 0, 0), (None, None)),
])
def test_bayesian_struggle_rates(counts, rates):
    assert compute_struggle_rates(*counts) == rates


@pytest.mark.asyncio
async def test_student_forbidden_heatmap_and_at_risk():
    course_id = uuid4()
    student_user = SimpleNamespace(id=uuid4(), role="STUDENT", is_admin=False)
    db = _make_db_mock()

    app.dependency_overrides[get_current_user] = lambda: student_user
    app.dependency_overrides[get_db] = lambda: db
    try:
        with patch("app.modules.analytics.heatmap_service.CoursePublicService") as mock_course_cls:
            mock_course = mock_course_cls.return_value
            mock_course.assert_course_role = AsyncMock(side_effect=CourseForbiddenException())

            async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
                res_heatmap = await client.get(f"/api/v1/analytics/instructor/courses/{course_id}/heatmap")
                res_risk = await client.get(f"/api/v1/analytics/instructor/courses/{course_id}/at-risk")
                reminder = await client.post(
                    f"/api/v1/analytics/instructor/courses/{course_id}/at-risk/{uuid4()}/reminders",
                    json={"message": "Please review your coursework."},
                )
            assert reminder.status_code == 403
            assert res_heatmap.status_code == 403
            assert res_risk.status_code == 403
            mock_course.assert_course_role.assert_awaited_with(
                course_id, student_user.id, [ContextualRole.INSTRUCTOR],
            )
    finally:
        app.dependency_overrides.clear()
@pytest.mark.asyncio
async def test_instructor_heatmap_no_raw_transcript_or_pii_leakage():
    course_id = uuid4()
    lo_id = uuid4()
    instructor_user = SimpleNamespace(id=uuid4(), role="TEACHER", is_admin=False)
    student_id = uuid4()
    db = _make_db_mock()

    lo = LODTO(
        id=lo_id,
        course_id=course_id,
        code="LO-01",
        description="Hieu cau truc du lieu",
        bloom_level=BloomLevel.UNDERSTAND,
        order_index=1,
    )
    student = StudentEnrollmentDTO(
        user_id=student_id,
        user_code="220001",
        full_name="Nguyen Van An",
        email="an@example.edu",
    )

    learn_payload = {
        "cells": {
            (1, lo_id): {
                "checkpoint_count": 2,
                "checkpoint_wrong": 1,
                "checkpoint_student_ids": {student_id},
                "checkpoint_struggling_student_ids": {student_id},
                "confidence_count": 1,
                "confidence_wrong": 0,
                "confidence_student_ids": {student_id},
                "distinct_students": 1,
                "struggling_students": 1,
                "student_ids": {student_id},
                "struggling_student_ids": {student_id},
                "avg_attempts_to_pass": 3.0,
                "socratic_stuck_count": 1,
                "socratic_total_count": 1,
                "top_questions": [
                    {
                        "question_text": "Do phuc tap cua tim kiem nhi phan la bao nhieu?",
                        "source": "CHECKPOINT",
                        "wrong_rate": 100.0,
                        "distractor_rates": {"A": 100.0},
                    }
                ],
            }
        },
        "unmapped_lo_count": 2,
    }
    exam_payload = {
        "cells": {
            (1, lo_id): {"attempts": 3, "wrong": 0, "student_ids": {student_id}},
            (2, lo_id): {
                "attempts": 2, "wrong": 2, "student_ids": {student_id},
                "struggling_student_ids": {student_id},
            },
        },
        "unmapped_lo_count": 0,
    }

    app.dependency_overrides[get_current_user] = lambda: instructor_user
    app.dependency_overrides[get_db] = lambda: db
    try:
        with (
            patch("app.modules.analytics.heatmap_service.CoursePublicService") as mock_course_cls,
            patch(
                "app.modules.analytics.heatmap_service.read_heatmap_learning_signals",
                new=AsyncMock(return_value=learn_payload),
            ),
            patch(
                "app.modules.analytics.heatmap_service.read_heatmap_exam_signals",
                new=AsyncMock(return_value=exam_payload),
            ) as exam_reader,
        ):
            mock_course = mock_course_cls.return_value
            mock_course.assert_course_role = AsyncMock(return_value=None)
            mock_course.get_learning_objectives = AsyncMock(return_value=[lo])
            mock_course.list_active_students = AsyncMock(return_value=[student])

            async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
                res = await client.get(
                    f"/api/v1/analytics/instructor/courses/{course_id}/heatmap/cells/1/{lo_id}"
                )
                base = f"/api/v1/analytics/instructor/courses/{course_id}/heatmap"
                matrix = (await client.get(base)).json()
                socratic = (await client.get(f"{base}?source=SOCRATIC")).json()
                assessment = (await client.get(f"{base}?source=ASSESSMENT")).json()
                learning = (await client.get(f"{base}?source=LEARNING")).json()
                exam_reader.side_effect = SQLAlchemyError("fixture source unavailable")
                degraded = (await client.get(base)).json()
            assert matrix["weeks"] == [1, 2]
            assert [cell["raw_rate"] for cell in matrix["cells"]] == [40.0, 100.0]
            assert [cell["adjusted_rate"] for cell in matrix["cells"]] == [28.0, 40.0]
            assert [cell["raw_rate"] for cell in assessment["cells"]] == [40.0, 100.0]
            assert [cell["raw_rate"] for cell in learning["cells"]] == [100.0, None]
            assert degraded["unavailable_sources"] == ["examination"]
            assert [cell["adjusted_rate"] for cell in degraded["cells"]] == [40.0]
            assert [cell["raw_rate"] for cell in socratic["cells"]] == [0.0, None]
            assert matrix["teaching_plans"][0]["top_questions"][0]["distractor_rates"] == {"A": 100.0}
            assert res.status_code == 200
            body_text = res.text
            assert "Nguyen Van An" not in body_text
            assert "220001" not in body_text
            assert str(student_id) not in body_text
            data = res.json()
            assert data["avg_attempts_to_pass"] == 3.0
            assert data["is_low_coverage"] is False
            assert data["raw_rate"] == 40.0
            assert data["adjusted_rate"] == 28.0
            assert len(data["top_misconceptions"]) == 1
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_instructor_can_send_reminder_only_to_a_listed_student():
    course_id, instructor_id, student_id = uuid4(), uuid4(), uuid4()
    db = _make_db_mock()
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=instructor_id)
    app.dependency_overrides[get_db] = lambda: db
    try:
        with patch(
            "app.modules.analytics.heatmap_service.HeatmapQueryService.get_at_risk_students",
            new=AsyncMock(return_value=SimpleNamespace(students=[SimpleNamespace(student_id=student_id)])),
        ) as read_risk:
            async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
                base = f"/api/v1/analytics/instructor/courses/{course_id}/at-risk"
                result = await client.post(f"{base}/{student_id}/reminders", json={"message": "  Study plan  "})
                missing = await client.post(f"{base}/{uuid4()}/reminders", json={"message": "Study plan"})
            assert result.status_code == 204
            assert missing.status_code == 404
            read_risk.assert_awaited_with(course_id, instructor_id)
            db.commit.assert_awaited_once()
            notification = db.add.call_args.args[0]
            assert notification.recipient_id == student_id
            assert notification.course_id == course_id
            assert notification.body == "Study plan"
    finally:
        app.dependency_overrides.clear()
