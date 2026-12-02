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

"""Gradebook matrix, cell edits, recalculation, breakdown, and SpeedGrader adapter endpoints."""

import uuid
from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.assessment.schemas import (
    SubmissionGradeRequest,
    SubmissionGradeResponse,
    SubmissionReviewDetailResponse,
)
from app.modules.assessment.service import AssessmentSubmissionService
from app.modules.gradebook.schemas import (
    CalculationBreakdownResponse,
    GradeCellUpdate,
    GradeCellUpdateResponse,
    GradeHistoryItem,
    GradebookPageResponse,
    RecalculateResponse,
)
from app.modules.gradebook.service import GradebookService
from app.modules.identity.dependencies import CurrentUser, get_current_user

router = APIRouter()


@router.get("/courses/{course_id}", response_model=GradebookPageResponse)
async def get_gradebook(
    course_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookService(db).get_gradebook(course_id, current.user)


@router.patch("/courses/{course_id}/cells", response_model=GradeCellUpdateResponse)
async def update_cell(
    course_id: uuid.UUID,
    payload: GradeCellUpdate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookService(db).update_cell(course_id, payload, current.user)


@router.post("/courses/{course_id}/recalculate", response_model=RecalculateResponse)
async def recalculate(
    course_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookService(db).recalculate(course_id, current.user)


@router.get("/courses/{course_id}/students/{user_id}/breakdown", response_model=CalculationBreakdownResponse)
async def get_breakdown(
    course_id: uuid.UUID,
    user_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookService(db).get_breakdown(course_id, user_id, current.user)


@router.get("/courses/{course_id}/students/{user_id}/columns/{column_id}/history", response_model=List[GradeHistoryItem])
async def get_history(
    course_id: uuid.UUID,
    user_id: uuid.UUID,
    column_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await GradebookService(db).get_history(course_id, user_id, column_id, current.user)


@router.get("/submissions/{submission_id}/speedgrader", response_model=SubmissionReviewDetailResponse)
async def speedgrader_review(
    submission_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await AssessmentSubmissionService().get_submission_review(db, submission_id, current.user)


@router.post("/submissions/{submission_id}/speedgrader/grade", response_model=SubmissionGradeResponse)
async def speedgrader_grade(
    submission_id: uuid.UUID,
    payload: SubmissionGradeRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await AssessmentSubmissionService().grade_submission(db, submission_id, payload, current.user)
