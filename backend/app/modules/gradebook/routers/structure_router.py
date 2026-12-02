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

"""Gradebook structure and column endpoints."""

import uuid
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.gradebook.schemas import (
    GradeColumnCreate,
    GradeColumnResponse,
    GradeColumnUpdate,
    GradebookStructureResponse,
    GradebookStructureUpdate,
)
from app.modules.gradebook.service import GradebookService
from app.modules.identity.dependencies import CurrentUser, get_current_user

router = APIRouter()


@router.get("/courses/{course_id}/structure", response_model=GradebookStructureResponse)
async def get_structure(
    course_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookService(db).get_structure(course_id, current.user)


@router.put("/courses/{course_id}/structure", response_model=GradebookStructureResponse)
async def update_structure(
    course_id: uuid.UUID,
    payload: GradebookStructureUpdate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookService(db).update_structure(course_id, payload, current.user)


@router.post("/courses/{course_id}/groups/{group_id}/columns", response_model=GradeColumnResponse)
async def create_column(
    course_id: uuid.UUID,
    group_id: uuid.UUID,
    payload: GradeColumnCreate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookService(db).create_column(course_id, group_id, payload, current.user)


@router.patch("/courses/{course_id}/columns/{column_id}", response_model=GradeColumnResponse)
async def update_column(
    course_id: uuid.UUID,
    column_id: uuid.UUID,
    payload: GradeColumnUpdate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookService(db).update_column(course_id, column_id, payload, current.user)
