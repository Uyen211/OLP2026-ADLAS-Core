# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Gradebook sub-routers package."""

from app.modules.gradebook.routers.ai_proposal_router import router as ai_proposal_router
from app.modules.gradebook.routers.calculation_router import router as calculation_router
from app.modules.gradebook.routers.import_audit_router import router as import_audit_router
from app.modules.gradebook.routers.publication_router import router as publication_router
from app.modules.gradebook.routers.structure_router import router as structure_router

__all__ = [
    "ai_proposal_router",
    "calculation_router",
    "import_audit_router",
    "publication_router",
    "structure_router",
]
