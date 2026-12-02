# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Attendance API router aggregator."""

from fastapi import APIRouter

from app.modules.attendance.routers.checkin_router import router as checkin_router
from app.modules.attendance.routers.leave_request_router import router as leave_request_router
from app.modules.attendance.routers.session_router import router as session_router

router = APIRouter(prefix="/api/v1/attendance", tags=["Attendance"])
router.include_router(session_router)
router.include_router(checkin_router)
router.include_router(leave_request_router)
