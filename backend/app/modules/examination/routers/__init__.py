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

from fastapi import APIRouter
from app.modules.examination.routers.attempt_router import router as attempt_router
from app.modules.examination.routers.grading_router import router as grading_router
from app.modules.examination.routers.question_router import router as question_router
from app.modules.examination.routers.quiz_router import router as quiz_router
from app.modules.examination.routers.regrade_router import router as regrade_router

router = APIRouter(prefix="/api/v1/examinations", tags=["Examination & CBT Engine"])
router.include_router(question_router)
router.include_router(quiz_router)
router.include_router(attempt_router)
router.include_router(grading_router)
router.include_router(regrade_router)
