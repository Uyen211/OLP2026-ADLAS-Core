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
import uuid
from unittest.mock import AsyncMock

import pytest

from app.modules.system.notification_dispatcher import _notification_specs


@pytest.mark.asyncio
async def test_catalog_builds_due_notice_without_copying_private_payload():
    student_id, course_id, assignment_id, event_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    event = SimpleNamespace(
        id=event_id, event_type="assessment.assignment_due_soon",
        payload={
            "course_id": str(course_id), "assignment_id": str(assignment_id),
            "title": "Báo cáo nhóm", "recipient_ids": [str(student_id)],
            "private_feedback": "do not disclose",
        },
    )
    specs = await _notification_specs(AsyncMock(), event)
    assert len(specs) == 1
    spec = specs[0]
    assert spec["recipient_id"] == student_id
    assert spec["title"] == "Sắp đến hạn nộp"
    assert spec["target_url"] == f"/courses/{course_id}/assignments/{assignment_id}"
    assert "do not disclose" not in spec["body"]
    assert spec["payload"] == {"event_id": str(event_id)}


@pytest.mark.asyncio
async def test_unknown_outbox_event_does_not_become_user_notification():
    event = SimpleNamespace(id=uuid.uuid4(), event_type="internal.secret.event", payload={"recipient_ids": [str(uuid.uuid4())], "text": "secret"})
    assert await _notification_specs(AsyncMock(), event) == []


@pytest.mark.asyncio
async def test_grade_notice_never_exposes_score_and_muted_column_is_silent():
    student_id, course_id, column_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    event = SimpleNamespace(
        id=uuid.uuid4(), event_type="gradebook.grade.updated",
        payload={"course_id": str(course_id), "user_id": str(student_id), "column_id": str(column_id), "official_score": "10.00"},
    )
    db = AsyncMock()
    db.get.return_value = SimpleNamespace(id=column_id, title="Bài giữa kỳ", is_muted=True)
    assert await _notification_specs(db, event) == []

    db.get.return_value.is_muted = False
    specs = await _notification_specs(db, event)
    assert len(specs) == 1
    assert "10.00" not in specs[0]["body"]
    assert specs[0]["recipient_id"] == student_id
