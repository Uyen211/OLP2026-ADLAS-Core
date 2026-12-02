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

"""Composite FastAPI router for Learning context."""

from fastapi import APIRouter
from app.modules.learning.routers.checkpoint_router import router as checkpoint_router
from app.modules.learning.routers.material_router import router as material_router
from app.modules.learning.routers.module_router import router as module_router
from app.modules.learning.routers.socratic_router import router as socratic_router

router = APIRouter(
    prefix="/api/v1/courses/{course_id}/learning",
    tags=["Learning Materials & Socratic AI"],
)
router.include_router(socratic_router)
router.include_router(module_router)
router.include_router(material_router)
router.include_router(checkpoint_router)
