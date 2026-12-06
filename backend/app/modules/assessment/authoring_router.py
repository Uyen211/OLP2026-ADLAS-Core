# A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Aggregated Assessment Authoring, Group, and Peer Review router."""

from fastapi import APIRouter
from app.modules.assessment.routers.authoring_core_router import router as authoring_core_router
from app.modules.assessment.routers.group_member_router import router as group_member_router
from app.modules.assessment.routers.group_router import router as group_router
from app.modules.assessment.routers.repo_rules_router import router as repo_rules_router

router = APIRouter(prefix="/api/v1/assessments", tags=["Assessment Authoring & Rubric"])
router.include_router(authoring_core_router)
router.include_router(group_router)
router.include_router(group_member_router)
router.include_router(repo_rules_router)
