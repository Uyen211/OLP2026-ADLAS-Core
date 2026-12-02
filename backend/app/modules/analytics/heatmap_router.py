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

from typing import Annotated
from uuid import UUID

from app.core.database import get_db
from app.modules.analytics.heatmap_schemas import (
    AtRiskListResponse,
    AtRiskReminderRequest,
    CellDetailDTO,
    HeatmapMatrixResponse,
    SourceFilter,
)
from app.modules.analytics.heatmap_service import HeatmapQueryService
from app.modules.identity.dependencies import CurrentUser, get_current_user
from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(
    prefix="/api/v1/analytics/instructor/courses",
    tags=["Instructor Heatmap Diagnostics"],
)


@router.get("/{course_id}/heatmap", response_model=HeatmapMatrixResponse)
async def get_course_heatmap(
    course_id: UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    source: SourceFilter = Query(default=SourceFilter.ALL),
):
    service = HeatmapQueryService(db)
    return await service.get_heatmap(
        course_id=course_id,
        user_id=user.id,
        source_filter=source,
        persist=False,
    )


@router.post("/{course_id}/heatmap/recompute", response_model=HeatmapMatrixResponse)
async def recompute_course_heatmap(
    course_id: UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    service = HeatmapQueryService(db)
    return await service.get_heatmap(
        course_id=course_id,
        user_id=user.id,
        source_filter=SourceFilter.ALL,
        persist=True,
    )


@router.get(
    "/{course_id}/heatmap/cells/{week_number}/{lo_id}",
    response_model=CellDetailDTO,
)
async def get_heatmap_cell_detail(
    course_id: UUID,
    week_number: int,
    lo_id: UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    source: SourceFilter = Query(default=SourceFilter.ALL),
):
    service = HeatmapQueryService(db)
    return await service.get_cell_detail(
        course_id=course_id,
        week_number=week_number,
        lo_id=lo_id,
        user_id=user.id,
        source_filter=source,
    )


@router.get("/{course_id}/at-risk", response_model=AtRiskListResponse)
async def get_course_at_risk_students(
    course_id: UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    service = HeatmapQueryService(db)
    return await service.get_at_risk_students(
        course_id=course_id,
        user_id=user.id,
    )


@router.post("/{course_id}/at-risk/{student_id}/reminders", status_code=204)
async def send_at_risk_reminder(
    course_id: UUID,
    student_id: UUID,
    payload: AtRiskReminderRequest,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> Response:
    await HeatmapQueryService(db).send_reminder(course_id, student_id, user.id, payload.message)
    return Response(status_code=204)
