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
from uuid import UUID

from app.modules.gradebook.ai_grading import AIGradingService


def test_ai_grading_discards_scores_outside_current_rubric():
    current_criterion_id = UUID("f6f5ac54-6e16-429d-b8b0-166fa0b1bb8f")
    context = SimpleNamespace(rubric=SimpleNamespace(criteria=[SimpleNamespace(id=current_criterion_id)]))
    old_scores = {
        "testing": 8.3,
        "architecture": 8.5,
        str(current_criterion_id): "10.00",
    }

    assert AIGradingService._scores_for_current_rubric(context, old_scores) == {
        str(current_criterion_id): "10.00",
    }


def test_ai_grading_has_no_scored_criteria_when_current_rubric_is_empty():
    context = SimpleNamespace(rubric=SimpleNamespace(criteria=[]))

    assert AIGradingService._scores_for_current_rubric(context, {"legacy": 9.0}) == {}


def test_ai_proposal_edits_use_new_json_objects():
    stored = [{"criterion_id": "current", "action": "PROPOSED", "final_score": None}]

    edited = AIGradingService._copy_criteria_proposals(stored)
    edited[0]["action"] = "ACCEPTED"
    edited[0]["final_score"] = "10.00"

    assert stored[0] == {"criterion_id": "current", "action": "PROPOSED", "final_score": None}
