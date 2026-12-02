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

"""Instructor and Student Gradebook API router assembly."""

from fastapi import APIRouter

from app.modules.gradebook.routers import (
    ai_proposal_router,
    calculation_router,
    import_audit_router,
    publication_router,
    structure_router,
)

router = APIRouter(prefix="/api/v1/gradebook", tags=["Gradebook"])
router.include_router(publication_router)
router.include_router(import_audit_router)
router.include_router(ai_proposal_router)
router.include_router(structure_router)
router.include_router(calculation_router)
