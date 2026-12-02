# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Facade re-exporting SocraticService and helpers for backward-compatible imports."""

from app.modules.learning.services.socratic_exercise_service import (
    ACKNOWLEDGEMENT,
    AWAITING_FOLLOW_UP,
    AWAITING_INITIAL,
    CLOSED,
    FALLBACK,
    FEEDBACK_PENDING,
    MAX_TURNS,
    REFUSAL,
    WRAP_UP,
    normalize_socratic_text,
    select_socratic_feedback,
    serialize_socratic_turn,
)
from app.modules.learning.services.socratic_session_service import SocraticService

__all__ = [
    "ACKNOWLEDGEMENT",
    "AWAITING_FOLLOW_UP",
    "AWAITING_INITIAL",
    "CLOSED",
    "FALLBACK",
    "FEEDBACK_PENDING",
    "MAX_TURNS",
    "REFUSAL",
    "SocraticService",
    "WRAP_UP",
    "normalize_socratic_text",
    "select_socratic_feedback",
    "serialize_socratic_turn",
]
