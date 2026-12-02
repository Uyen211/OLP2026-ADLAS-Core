# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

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
