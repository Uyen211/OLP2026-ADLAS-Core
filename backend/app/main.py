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

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.modules.analytics.heatmap_router import router as heatmap_router
from app.modules.analytics.reporting.router import router as reporting_router
from app.modules.analytics.student_dashboard import router as student_dashboard_router
from app.modules.attendance.router import router as attendance_router
from app.modules.assessment import public_api as _assessment_public_api  # noqa: F401 - registers LO checker
from app.modules.examination import public_api as _examination_public_api  # noqa: F401 - registers LO checker
from app.modules.learning import public_api as _learning_public_api  # noqa: F401 - registers LO checker
from app.modules.assessment.authoring_router import router as assessment_authoring_router
from app.modules.assessment.router import router as assessment_router
from app.modules.course.router import router as course_router
from app.modules.examination.router import router as examination_router
from app.modules.identity.router import router as identity_router
from app.modules.gradebook import models as _gradebook_models  # noqa: F401 - register canonical ORM metadata
from app.modules.gradebook.router import router as gradebook_router
from app.modules.learning.router import router as learning_router
from app.modules.learning.tutor import router as tutor_router
from app.modules.system.gateway_router import router as gateway_router
from app.modules.system.router import router as system_router, design_router as system_design_router
from app.modules.system.notification_router import router as notification_router
from app.modules.system.dashboard_router import router as dashboard_router
from app.modules.system.notification_dispatcher import notification_worker_loop
from app.modules.system.storage_router import router as storage_router
from app.modules.system.workflow_router import router as workflow_router

@asynccontextmanager
async def lifespan(_: FastAPI):
    worker = asyncio.create_task(notification_worker_loop(), name="notification-outbox-worker")
    try:
        yield
    finally:
        worker.cancel()
        try:
            await worker
        except asyncio.CancelledError:
            pass


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Interactive Learning and Multi-Dimensional Competency Assessment Platform API",
    version="0.1.0-alpha",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

# Cross-Origin Resource Sharing
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Bounded Context Routers
app.include_router(identity_router)
app.include_router(course_router)
app.include_router(attendance_router)
app.include_router(assessment_router)
app.include_router(assessment_authoring_router)
app.include_router(learning_router)
app.include_router(tutor_router)
app.include_router(heatmap_router)
app.include_router(student_dashboard_router)
app.include_router(reporting_router)
app.include_router(examination_router)
app.include_router(gradebook_router)
app.include_router(system_router)
app.include_router(system_design_router)
app.include_router(notification_router)
app.include_router(dashboard_router)
app.include_router(gateway_router)
app.include_router(storage_router)
app.include_router(workflow_router)


@app.get("/health", tags=["System"])
@app.get("/api/v1/health", tags=["System"])
async def health_check():
    return {
        "status": "healthy",
        "environment": settings.ENVIRONMENT,
        "ai_provider": settings.AI_PROVIDER,
        "version": "0.1.0-alpha"
    }
