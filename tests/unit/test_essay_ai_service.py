# A!HOC - Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Unit tests for essay grading prompt and EssayAIService parser."""

from decimal import Decimal
import json
from types import SimpleNamespace
import uuid

from app.modules.ai_gateway.prompts.essay_grading_prompt import build_essay_grading_prompt
from app.modules.examination.services.essay_ai_service import EssayAIService


def test_build_essay_grading_prompt_includes_weight_and_expected_answer():
    qid = str(uuid.uuid4())
    prompt = build_essay_grading_prompt(
        course_title="Lap trinh Web",
        quiz_title="Kiem tra giua ky",
        essays=[{
            "attempt_question_id": qid,
            "question_text": "Phan tich REST vs GraphQL",
            "max_points": 2.5,
            "expected_answer": "REST dung endpoint co dinh; GraphQL dung 1 endpoint truy van linh hoat.",
            "student_answer": "REST co nhieu URL con GraphQL chi co 1 URL.",
        }],
    )
    assert "Lap trinh Web" in prompt
    assert "2.5" in prompt
    assert "expected_answer" in prompt
    assert qid in prompt


def test_parse_essay_proposals_enforces_question_max_points():
    q1 = SimpleNamespace(id=uuid.uuid4(), default_points=Decimal("2.00"))
    q2 = SimpleNamespace(id=uuid.uuid4(), default_points=Decimal("1.50"))
    raw = json.dumps({
        "essays": [
            {
                "attempt_question_id": str(q1.id),
                "suggested_score": 1.75,
                "strengths": "Neu dung khái niem.",
                "gaps": "Thieu vi du.",
                "rationale": "Dat 1.75/2.00.",
            },
            {
                "attempt_question_id": str(q2.id),
                "suggested_score": 9.99,  # exceeds default_points -> rejected
                "strengths": "Good",
                "gaps": "",
                "rationale": "Over max",
            },
        ]
    })
    parsed = EssayAIService._parse_proposals([q1, q2], raw)
    assert parsed[str(q1.id)]["suggested_score"] == 1.75
    assert parsed[str(q2.id)]["suggested_score"] is None
