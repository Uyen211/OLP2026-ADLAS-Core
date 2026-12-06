# A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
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

@router.get(
    "/quizzes/{quiz_id}/attempts",
    response_model=List[AttemptReviewSummaryResponse],
)
async def list_quiz_attempts(
    quiz_id: uuid.UUID,
    flagged_only: bool = Query(False),
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[AttemptReviewSummaryResponse]:
    return await ExaminationService(db).list_quiz_attempts(
        quiz_id=quiz_id,
        flagged_only=flagged_only,
        actor=current.user,
    )


@router.get("/quizzes/{quiz_id}/monitor", response_model=List[ExamMonitorStudentResponse])
async def get_quiz_monitor(
    quiz_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[ExamMonitorStudentResponse]:
    return await ExaminationService(db).get_quiz_monitor(quiz_id, current.user)


@router.post(
    "/attempts/{submission_id}/finalize-review",
    response_model=AttemptReviewSummaryResponse,
)
async def finalize_attempt_review(
    submission_id: uuid.UUID,
    payload: FinalizeReviewRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AttemptReviewSummaryResponse:
    return await ExaminationService(db).finalize_attempt_review(
        submission_id=submission_id,
        payload=payload,
        actor=current.user,
    )


@router.post("/attempts/{submission_id}/ai-propose-essays")
async def ai_propose_essay_grades(
    submission_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from app.modules.examination.services.essay_ai_service import EssayAIService
    return await EssayAIService(db).propose_essays(submission_id=submission_id, actor=current.user)


@router.post(
    "/attempts/{submission_id}/submit",
    response_model=SubmitAttemptResponse,
)
async def submit_attempt(
    submission_id: uuid.UUID,
    payload: Optional[SubmitAttemptRequest] = None,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SubmitAttemptResponse:
    return await ExaminationService(db).submit_attempt(
        submission_id=submission_id,
        payload=payload,
        actor=current.user,
    )


@router.post(
    "/attempts/{submission_id}/force-stop",
    response_model=ForceStopAttemptResponse,
)
async def force_stop_attempt(
    submission_id: uuid.UUID,
    payload: ForceStopAttemptRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ForceStopAttemptResponse:
    return await ExaminationService(db).force_stop_attempt(
        submission_id=submission_id, payload=payload, actor=current.user,
    )


@router.get(
    "/quizzes/{quiz_id}/active-session",
    response_model=ActiveSessionResponse,
)
async def get_active_session(
    quiz_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ActiveSessionResponse:
    return await ExaminationService(db).get_active_session(quiz_id, current.user)


# ------------------------------------------------------------------
# Results & 48-Hour Regrade Workflow (T2-P-M4-04)
# ------------------------------------------------------------------
@router.get(
    "/attempts/{submission_id}/result",
    response_model=AttemptResultResponse,
)
async def get_attempt_result(
    submission_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AttemptResultResponse:
    return await ExaminationService(db).get_attempt_result(submission_id, current.user)
