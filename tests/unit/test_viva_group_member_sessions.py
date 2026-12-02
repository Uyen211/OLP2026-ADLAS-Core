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
from unittest.mock import AsyncMock, MagicMock
import uuid

import pytest

from app.modules.assessment.exceptions import VivaSessionNotFoundException
from app.modules.assessment.schemas import VivaAnswerSubmitRequest
from app.modules.assessment.viva_service import VivaSandboxService


@pytest.mark.asyncio
async def test_group_member_viva_is_independent_and_seals_group_after_last_member():
    service = VivaSandboxService()
    submission_id = uuid.uuid4()
    learner_a, learner_b = uuid.uuid4(), uuid.uuid4()
    q_a = {"id": "a-q1", "question_index": 1, "total_questions": 1, "question_text": "Giải thích phần bạn làm?", "category": "DEFENSE"}
    q_b = {"id": "b-q1", "question_index": 1, "total_questions": 1, "question_text": "Phân tích kiểm thử?", "category": "TESTING"}
    session_a = SimpleNamespace(
        id=uuid.uuid4(), submission_id=submission_id, student_id=learner_a,
        submission_version=1, question_count=1,
        questions_answers={"total_questions": 1, "current_index": 1, "questions": [q_a], "answers": {}},
        status="READY", started_at=None, deadline_at=None, completed_at=None,
        sealed_at=None, evidence_checksum=None, violation_logs=[],
    )
    session_b = SimpleNamespace(
        id=uuid.uuid4(), submission_id=submission_id, student_id=learner_b,
        submission_version=1, question_count=1,
        questions_answers={"total_questions": 1, "current_index": 1, "questions": [q_b], "answers": {}},
        status="READY", started_at=None, deadline_at=None, completed_at=None,
        sealed_at=None, evidence_checksum=None, violation_logs=[],
    )
    submission = SimpleNamespace(id=submission_id, status="PENDING_VIVA")
    db = AsyncMock()
    db.scalar = AsyncMock(side_effect=[session_a, session_b])
    db.get = AsyncMock(return_value=submission)

    start_a = await service.start_session(db, submission_id, learner_a)
    start_b = await service.start_session(db, submission_id, learner_b)
    assert start_a.session_id == session_a.id
    assert start_a.question.id == "a-q1"
    assert start_b.session_id == session_b.id
    assert start_b.question.id == "b-q1"
    assert session_a.questions_answers["questions"] != session_b.questions_answers["questions"]

    answer = " ".join(["giải_trình"] * 55)
    db.scalar.side_effect = [session_a, session_b.id]
    result_a = await service.submit_answer(db, submission_id, learner_a, VivaAnswerSubmitRequest(question_id="a-q1", answer_text=answer))
    assert result_a.is_completed
    assert session_a.evidence_checksum and len(session_a.evidence_checksum) == 64
    assert submission.status == "IN_VIVA"  # second member is still in progress

    db.scalar.side_effect = [session_b, None]
    result_b = await service.submit_answer(db, submission_id, learner_b, VivaAnswerSubmitRequest(question_id="b-q1", answer_text=answer))
    assert result_b.is_completed
    assert session_b.evidence_checksum and len(session_b.evidence_checksum) == 64
    assert submission.status == "VIVA_COMPLETED"


@pytest.mark.asyncio
async def test_group_member_cannot_open_another_members_session():
    service = VivaSandboxService()
    db = AsyncMock()
    db.scalar = AsyncMock(return_value=None)
    result = MagicMock()
    result.scalar_one_or_none.return_value = None
    db.execute.return_value = result
    with pytest.raises(VivaSessionNotFoundException):
        await service.start_session(db, uuid.uuid4(), uuid.uuid4())
