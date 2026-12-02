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

"""Gradebook publication, locking, and unlock request endpoints."""

import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.gradebook.publication_service import GradebookPublicationService, UnlockRequestModel
from app.modules.gradebook.schemas import (
    ColumnPostRequest,
    ColumnPublicationResponse,
    GradebookLockRequest,
    GradebookLockResponse,
    GradebookPublicationStatusResponse,
    GradebookUnlockDecisionRequest,
    GradebookUnlockRequestCreate,
    GradebookUnlockRequestResponse,
    StudentGradebookResponse,
)
from app.modules.identity.dependencies import CurrentUser, get_current_user

router = APIRouter()


class EmergencyUnlockPayload(BaseModel):
    request_id: uuid.UUID
    reason: str = Field(min_length=30, max_length=4000)


@router.post("/courses/{course_id}/emergency-unlock")
async def emergency_unlock(
    course_id: uuid.UUID,
    payload: EmergencyUnlockPayload,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = GradebookPublicationService(db)
    request_course = await db.scalar(select(UnlockRequestModel.course_id).where(UnlockRequestModel.id == payload.request_id))
    if request_course != course_id:
        raise HTTPException(status_code=404, detail="Không tìm thấy yêu cầu mở khóa của môn học.")
    return await service.decide_unlock(
        payload.request_id,
        GradebookUnlockDecisionRequest(decision="APPROVE", decision_reason=payload.reason),
        current.user,
    )


@router.get("/courses/{course_id}/students/me", response_model=StudentGradebookResponse)
async def get_my_published_grades(
    course_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookPublicationService(db).student_gradebook(course_id, current.user)


@router.get("/courses/{course_id}/publication-status", response_model=GradebookPublicationStatusResponse)
async def get_publication_status(
    course_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookPublicationService(db).publication_status(course_id, current.user)


@router.post("/courses/{course_id}/columns/{column_id}/post", response_model=ColumnPublicationResponse)
async def post_column(
    course_id: uuid.UUID,
    column_id: uuid.UUID,
    payload: ColumnPostRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookPublicationService(db).set_column_muted(course_id, column_id, payload, current.user, muted=False)


@router.post("/courses/{course_id}/columns/{column_id}/mute", response_model=ColumnPublicationResponse)
async def mute_column(
    course_id: uuid.UUID,
    column_id: uuid.UUID,
    payload: ColumnPostRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookPublicationService(db).set_column_muted(course_id, column_id, payload, current.user, muted=True)


@router.post("/courses/{course_id}/lock", response_model=GradebookLockResponse)
async def lock_gradebook(
    course_id: uuid.UUID,
    payload: GradebookLockRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookPublicationService(db).lock_gradebook(course_id, payload, current.user)


@router.post("/courses/{course_id}/unlock-requests", response_model=GradebookUnlockRequestResponse, status_code=201)
async def request_gradebook_unlock(
    course_id: uuid.UUID,
    payload: GradebookUnlockRequestCreate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookPublicationService(db).request_unlock(course_id, payload, current.user)


@router.get("/unlock-requests", response_model=List[GradebookUnlockRequestResponse])
async def list_gradebook_unlock_requests(
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookPublicationService(db).list_pending_unlocks(current.user)


@router.post("/unlock-requests/{request_id}/decision", response_model=GradebookUnlockRequestResponse)
async def decide_gradebook_unlock(
    request_id: uuid.UUID,
    payload: GradebookUnlockDecisionRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookPublicationService(db).decide_unlock(request_id, payload, current.user)
