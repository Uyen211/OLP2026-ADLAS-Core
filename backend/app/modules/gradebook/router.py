# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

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
