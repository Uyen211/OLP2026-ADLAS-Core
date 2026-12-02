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
    QuizAnalyticsResponse,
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
    "/courses/{course_id}/quizzes",
    response_model=List[QuizSummaryResponse],
)
async def list_quizzes(
    course_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[QuizSummaryResponse]:
    return await ExaminationService(db).list_quizzes(course_id, current.user)


@router.post(
    "/courses/{course_id}/quizzes",
    response_model=QuizDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_quiz(
    course_id: uuid.UUID,
    payload: QuizCreate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> QuizDetailResponse:
    return await ExaminationService(db).create_quiz(course_id, payload, current.user)


@router.post("/courses/{course_id}/exams", response_model=QuizDetailResponse, status_code=status.HTTP_201_CREATED)
async def create_exam_alias(course_id: uuid.UUID, payload: QuizCreate,
                            current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await ExaminationService(db).create_quiz(course_id, payload, current.user)


@router.get(
    "/quizzes/{quiz_id}",
    response_model=QuizDetailResponse,
)
async def get_quiz_detail(
    quiz_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> QuizDetailResponse:
    return await ExaminationService(db).get_quiz_detail(quiz_id, current.user)


@router.put(
    "/quizzes/{quiz_id}/settings",
    response_model=QuizDetailResponse,
)
async def update_quiz_settings(
    quiz_id: uuid.UUID,
    payload: QuizSettingsUpdate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> QuizDetailResponse:
    return await ExaminationService(db).update_quiz_settings(quiz_id, payload, current.user)


@router.post(
    "/quizzes/{quiz_id}/publish",
    response_model=QuizDetailResponse,
)
async def publish_quiz(
    quiz_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> QuizDetailResponse:
    return await ExaminationService(db).publish_quiz(quiz_id, current.user)


@router.post(
    "/quizzes/{quiz_id}/passcode/regenerate",
    response_model=PasscodeRegenerateResponse,
)
async def regenerate_passcode(
    quiz_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> PasscodeRegenerateResponse:
    return await ExaminationService(db).regenerate_passcode(quiz_id, current.user)


@router.post(
    "/quizzes/{quiz_id}/publish-grades",
    response_model=PublishGradesResponse,
)
async def publish_grades(
    quiz_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> PublishGradesResponse:
    return await ExaminationService(db).publish_grades(quiz_id, current.user)


@router.get(
    "/quizzes/{quiz_id}/analytics",
    response_model=QuizAnalyticsResponse,
)
async def get_quiz_analytics(
    quiz_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> QuizAnalyticsResponse:
    return await ExaminationService(db).get_quiz_analytics(quiz_id, current.user)


# ------------------------------------------------------------------
# Exam Taking, Resume Exam, Autosave & Active Session (T2-P-M4-03)
# ------------------------------------------------------------------
