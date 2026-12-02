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

"""Attendance API router aggregator."""

from fastapi import APIRouter

from app.modules.attendance.routers.checkin_router import router as checkin_router
from app.modules.attendance.routers.leave_request_router import router as leave_request_router
from app.modules.attendance.routers.session_router import router as session_router

router = APIRouter(prefix="/api/v1/attendance", tags=["Attendance"])
router.include_router(session_router)
router.include_router(checkin_router)
router.include_router(leave_request_router)
