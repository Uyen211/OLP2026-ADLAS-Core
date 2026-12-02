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

"""Gradebook AI rubric proposal endpoints."""

import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.gradebook.ai_grading import (
    AIGradingProposalResponse,
    AIGradingService,
    BatchPreviewRequest,
    BatchPreviewResponse,
    CriterionDecisionRequest,
    ProposalActionResponse,
)
from app.modules.identity.dependencies import CurrentUser, get_current_user

router = APIRouter()


@router.get("/submissions/{submission_id}/ai-rubric-proposal", response_model=AIGradingProposalResponse | None)
async def get_ai_rubric_proposal(
    submission_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await AIGradingService(db).get_latest(submission_id, current.user)


@router.post("/submissions/{submission_id}/ai-rubric-proposal", response_model=AIGradingProposalResponse)
async def generate_ai_rubric_proposal(
    submission_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await AIGradingService(db).generate(submission_id, current.user)


@router.post("/submissions/{submission_id}/ai-rubric-proposal/criteria/{criterion_id}/{action}", response_model=ProposalActionResponse)
async def decide_ai_rubric_criterion(
    submission_id: uuid.UUID,
    criterion_id: uuid.UUID,
    action: str,
    payload: CriterionDecisionRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if action not in {"accept", "reject"}:
        raise HTTPException(status_code=404, detail="Not found")
    return await AIGradingService(db).decide(submission_id, criterion_id, action, payload, current.user)


@router.post("/submissions/{submission_id}/ai-rubric-proposal/preview-accept-all", response_model=BatchPreviewResponse)
async def preview_accept_all_ai_rubric(
    submission_id: uuid.UUID,
    payload: BatchPreviewRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await AIGradingService(db).preview_accept_all(submission_id, payload, current.user)


@router.post("/submissions/{submission_id}/ai-rubric-proposal/accept-all", response_model=ProposalActionResponse)
async def accept_all_ai_rubric(
    submission_id: uuid.UUID,
    payload: BatchPreviewRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await AIGradingService(db).accept_all(submission_id, payload, current.user)
