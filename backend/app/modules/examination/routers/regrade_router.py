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

"""REST API router for Examination Context (T2-P-M4-01 & T2-P-M4-02)."""

from typing import Dict, List, Optional
import uuid
from fastapi import APIRouter, Depends, File, Query, Request, Response, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.modules.examination.schemas import (
    ActiveSessionResponse,
    AttemptResultResponse,
    AttemptReviewSummaryResponse,
    ExamMonitorStudentResponse,
    AttemptStartRequest,
    AttemptStartResponse,
    AutosaveRequest,
    AutosaveResponse,
    ExtractionBatchSaveRequest,
    ExtractionPreviewResponse,
    FinalizeReviewRequest,
    ForceStopAttemptRequest,
    ForceStopAttemptResponse,
    ManualScoreAdjustmentRequest,
    ManualScoreAdjustmentResponse,
    PasscodeRegenerateResponse,
    PublishGradesResponse,
    QuestionBankCreate,
    QuestionBankResponse,
    QuestionCreate,
    QuestionDeleteResponse,
    QuestionFolderCreate,
    QuestionFolderResponse,
    QuestionFolderStatsResponse,
    QuestionResponse,
    QuestionUpdate,
    QuizCreate,
    QuizDetailResponse,
    QuizSettingsUpdate,
    QuizSummaryResponse,
    RegradeCreateRequest,
    RegradeReviewRequest,
    RegradeReviewResponse,
    RegradeSummaryResponse,
    SubmitAttemptRequest,
    SubmitAttemptResponse,
    ViolationRecordRequest,
    ViolationRecordResponse,
)
from app.modules.examination.service import ExaminationService
from app.modules.identity.dependencies import CurrentUser, get_current_user

router = APIRouter(tags=["Examination & CBT Engine"])


def _extract_client_ip(request: Request) -> Optional[str]:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return None


# ------------------------------------------------------------------
# Question Folders (TV3 Feature)
# ------------------------------------------------------------------

@router.post(
    "/attempts/{submission_id}/regrades",
    response_model=RegradeSummaryResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_regrade_request(
    submission_id: uuid.UUID,
    payload: RegradeCreateRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> RegradeSummaryResponse:
    return await ExaminationService(db).create_regrade_request(
        submission_id=submission_id,
        payload=payload,
        actor=current.user,
    )


@router.get(
    "/quizzes/{quiz_id}/regrades",
    response_model=List[RegradeSummaryResponse],
)
async def list_quiz_regrades(
    quiz_id: uuid.UUID,
    regrade_status: Optional[str] = Query(None, alias="status"),
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[RegradeSummaryResponse]:
    return await ExaminationService(db).list_quiz_regrades(
        quiz_id=quiz_id,
        actor=current.user,
        status_filter=regrade_status,
    )


@router.post(
    "/regrades/{regrade_id}/review",
    response_model=RegradeReviewResponse,
)
async def review_regrade_request(
    regrade_id: uuid.UUID,
    payload: RegradeReviewRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> RegradeReviewResponse:
    return await ExaminationService(db).review_regrade_request(
        regrade_id=regrade_id,
        payload=payload,
        actor=current.user,
    )


@router.post(
    "/attempts/{submission_id}/manual-score-adjustments",
    response_model=ManualScoreAdjustmentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def manually_adjust_submission_score(
    submission_id: uuid.UUID,
    payload: ManualScoreAdjustmentRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ManualScoreAdjustmentResponse:
    return await ExaminationService(db).manually_adjust_submission_score(
        submission_id=submission_id,
        payload=payload,
        actor=current.user,
    )
