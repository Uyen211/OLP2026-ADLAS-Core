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
