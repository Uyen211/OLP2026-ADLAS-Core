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

@router.post(
    "/quizzes/{quiz_id}/attempts/start",
    response_model=AttemptStartResponse,
)
async def start_or_resume_attempt(
    quiz_id: uuid.UUID,
    request: Request,
    payload: Optional[AttemptStartRequest] = None,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AttemptStartResponse:
    body = payload or AttemptStartRequest()
    return await ExaminationService(db).start_attempt(
        quiz_id=quiz_id,
        payload=body,
        actor=current.user,
        client_ip=_extract_client_ip(request),
    )


@router.post(
    "/attempts/{submission_id}/autosave",
    response_model=AutosaveResponse,
)
async def autosave_attempt(
    submission_id: uuid.UUID,
    payload: AutosaveRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AutosaveResponse:
    return await ExaminationService(db).autosave_attempt(
        submission_id=submission_id,
        payload=payload,
        actor=current.user,
    )


@router.post(
    "/attempts/{submission_id}/violations",
    response_model=ViolationRecordResponse,
)
async def record_attempt_violation(
    submission_id: uuid.UUID,
    payload: ViolationRecordRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ViolationRecordResponse:
    return await ExaminationService(db).record_attempt_violation(
        submission_id=submission_id,
        payload=payload,
        actor=current.user,
    )


@router.get("/quizzes/{quiz_id}/my-latest-result", response_model=AttemptResultResponse)
async def get_my_latest_quiz_result(
    quiz_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AttemptResultResponse:
    from fastapi import HTTPException
    from sqlalchemy import desc, select
    from app.modules.examination.models import QuizSubmission

    sub = await db.scalar(
        select(QuizSubmission)
        .where(QuizSubmission.quiz_id == quiz_id, QuizSubmission.user_id == current.user.id)
        .order_by(desc(QuizSubmission.attempt_number), desc(QuizSubmission.submitted_at))
        .limit(1)
    )
    if sub is None:
        raise HTTPException(status_code=404, detail="Bạn chưa thực hiện bài kiểm tra này.")
    return await ExaminationService(db).get_attempt_result(submission_id=sub.id, actor=current.user)


@router.get("/ai-lock-status")
async def get_ai_lock_status(
    response: Response,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    from app.modules.examination.public_api import ExaminationPublicService

    response.headers["Cache-Control"] = "no-store"
    return {"is_ai_locked": await ExaminationPublicService(db).tutor_locked(current.user.id)}
