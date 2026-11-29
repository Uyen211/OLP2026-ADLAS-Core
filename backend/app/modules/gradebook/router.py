# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Instructor Gradebook API."""

import uuid
from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.modules.gradebook.schemas import (
    CalculationBreakdownResponse, GradeCellUpdate, GradeCellUpdateResponse,
    GradeColumnCreate, GradeColumnResponse, GradeColumnUpdate, GradeHistoryItem,
    GradebookPageResponse, GradebookStructureResponse, GradebookStructureUpdate,
    RecalculateResponse,
)
from app.modules.gradebook.service import GradebookService
from app.modules.identity.dependencies import CurrentUser, get_current_user

router = APIRouter(prefix="/api/v1/gradebook", tags=["Gradebook"])


@router.get("/courses/{course_id}/structure", response_model=GradebookStructureResponse)
async def get_structure(course_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).get_structure(course_id, current.user)


@router.put("/courses/{course_id}/structure", response_model=GradebookStructureResponse)
async def update_structure(course_id: uuid.UUID, payload: GradebookStructureUpdate, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).update_structure(course_id, payload, current.user)


@router.get("/courses/{course_id}", response_model=GradebookPageResponse)
async def get_gradebook(course_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).get_gradebook(course_id, current.user)


@router.post("/courses/{course_id}/groups/{group_id}/columns", response_model=GradeColumnResponse)
async def create_column(course_id: uuid.UUID, group_id: uuid.UUID, payload: GradeColumnCreate, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).create_column(course_id, group_id, payload, current.user)


@router.patch("/courses/{course_id}/columns/{column_id}", response_model=GradeColumnResponse)
async def update_column(course_id: uuid.UUID, column_id: uuid.UUID, payload: GradeColumnUpdate, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).update_column(course_id, column_id, payload, current.user)


@router.patch("/courses/{course_id}/cells", response_model=GradeCellUpdateResponse)
async def update_cell(course_id: uuid.UUID, payload: GradeCellUpdate, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).update_cell(course_id, payload, current.user)


@router.post("/courses/{course_id}/recalculate", response_model=RecalculateResponse)
async def recalculate(course_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).recalculate(course_id, current.user)


@router.get("/courses/{course_id}/students/{user_id}/breakdown", response_model=CalculationBreakdownResponse)
async def get_breakdown(course_id: uuid.UUID, user_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).get_breakdown(course_id, user_id, current.user)


@router.get("/courses/{course_id}/students/{user_id}/columns/{column_id}/history", response_model=List[GradeHistoryItem])
async def get_history(course_id: uuid.UUID, user_id: uuid.UUID, column_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).get_history(course_id, user_id, column_id, current.user)
