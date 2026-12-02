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

from datetime import datetime, timezone
import hashlib
import json
import uuid
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.modules.assessment.exceptions import VivaEvidenceIntegrityException, VivaEvidenceNotSealedException
from app.modules.assessment.models import VivaTranscript
from app.modules.assessment.public_api import AssessmentPublicService


def _sealed_transcript():
    now = datetime.now(timezone.utc)
    transcript = VivaTranscript(
        id=uuid.uuid4(),
        submission_id=uuid.uuid4(),
        questions_answers={"schema_version": 1, "answers": {"q1": {"answer_text": "Evidence"}}},
        violation_logs=[{"sequence": 1, "type": "WINDOW_BLUR", "timestamp": now.isoformat()}],
        started_at=now,
        completed_at=now,
        sealed_at=now,
        duration_seconds=300,
        status="COMPLETED",
    )
    evidence = {
        "transcript_id": str(transcript.id),
        "submission_id": str(transcript.submission_id),
        "questions_answers": transcript.questions_answers,
        "violation_logs": transcript.violation_logs,
        "started_at": transcript.started_at.isoformat(),
        "duration_seconds": transcript.duration_seconds,
        "current_question_index": transcript.current_question_index,
        "status": transcript.status,
        "completed_at": transcript.completed_at.isoformat(),
        "sealed_at": transcript.sealed_at.isoformat(),
    }
    canonical = json.dumps(evidence, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    transcript.evidence_checksum = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
    return transcript


@pytest.mark.asyncio
async def test_public_viva_evidence_returns_verified_read_only_dto():
    transcript = _sealed_transcript()
    db = AsyncMock()
    result = MagicMock()
    result.scalar_one_or_none.return_value = transcript
    db.execute.return_value = result

    dto = await AssessmentPublicService(db).get_viva_evidence(transcript.submission_id)
    assert dto.transcript_id == transcript.id
    assert dto.evidence_checksum == transcript.evidence_checksum
    assert dto.violation_logs[0]["sequence"] == 1
    assert not hasattr(dto, "submission")


@pytest.mark.asyncio
async def test_public_viva_evidence_rejects_unsealed_or_tampered_transcript():
    transcript = _sealed_transcript()
    db = AsyncMock()
    result = MagicMock()
    result.scalar_one_or_none.return_value = transcript
    db.execute.return_value = result

    transcript.questions_answers["answers"]["q1"]["answer_text"] = "Tampered"
    with pytest.raises(VivaEvidenceIntegrityException):
        await AssessmentPublicService(db).get_viva_evidence(transcript.submission_id)

    transcript.sealed_at = None
    with pytest.raises(VivaEvidenceNotSealedException):
        await AssessmentPublicService(db).get_viva_evidence(transcript.submission_id)
