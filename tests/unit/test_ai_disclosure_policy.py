# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Unit tests for AIDisclosureSchema optional description on 100% self-authored / RED mode."""

import pytest
from pydantic import ValidationError

from app.modules.assessment.schemas import AIDisclosureSchema


def test_ai_disclosure_allows_empty_description_when_100_pct_self_written() -> None:
    disclosure = AIDisclosureSchema(
        self_contribution_pct=100,
        tools_used=[],
        usage_description="",
    )
    assert disclosure.self_contribution_pct == 100
    assert disclosure.tools_used == []
    assert disclosure.usage_description == ""


def test_ai_disclosure_requires_20_chars_when_tools_listed_or_pct_below_100() -> None:
    with pytest.raises(ValidationError):
        AIDisclosureSchema(
            self_contribution_pct=100,
            tools_used=["ChatGPT"],
            usage_description="Too short.",
        )

    with pytest.raises(ValidationError):
        AIDisclosureSchema(
            self_contribution_pct=90,
            tools_used=[],
            usage_description="Too short.",
        )
