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

"""Facade re-exporting Tutor router and service helpers for backward-compatible imports."""

from app.core.database import AsyncSessionLocal
from app.modules.ai_gateway.service import AIGatewayService
from app.modules.learning.routers.tutor_router import router
from app.modules.learning.services.tutor_service import (
    REVIEW_TOPICS,
    SyllabusText,
    Tutor,
    TutorContext,
    TutorQuestion,
    frame,
    guidance,
    json_value,
    requested_review,
    review_guidance,
    terms,
)

__all__ = [
    "AIGatewayService",
    "AsyncSessionLocal",
    "REVIEW_TOPICS",
    "SyllabusText",
    "Tutor",
    "TutorContext",
    "TutorQuestion",
    "AsyncSessionLocal",
    "frame",
    "guidance",
    "json_value",
    "requested_review",
    "review_guidance",
    "router",
    "terms",
]
