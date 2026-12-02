# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Aggregated Assessment Authoring, Group, and Peer Review router."""

from fastapi import APIRouter
from app.modules.assessment.routers.authoring_core_router import router as authoring_core_router
from app.modules.assessment.routers.group_member_router import router as group_member_router
from app.modules.assessment.routers.group_router import router as group_router

router = APIRouter(prefix="/api/v1/assessments", tags=["Assessment Authoring & Rubric"])
router.include_router(authoring_core_router)
router.include_router(group_router)
router.include_router(group_member_router)
