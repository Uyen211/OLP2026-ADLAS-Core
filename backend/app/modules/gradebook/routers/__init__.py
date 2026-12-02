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
