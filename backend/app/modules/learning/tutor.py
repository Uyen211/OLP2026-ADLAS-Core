# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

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
