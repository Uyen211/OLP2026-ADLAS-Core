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

@router.get(
    "/courses/{course_id}/folders",
    response_model=List[QuestionFolderResponse],
)
async def list_question_folders(
    course_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[QuestionFolderResponse]:
    return await ExaminationService(db).list_question_folders(course_id, current.user)


@router.post(
    "/courses/{course_id}/folders",
    response_model=QuestionFolderResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_question_folder(
    course_id: uuid.UUID,
    payload: QuestionFolderCreate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> QuestionFolderResponse:
    return await ExaminationService(db).create_question_folder(course_id, payload, current.user)


@router.delete(
    "/folders/{folder_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_question_folder(
    folder_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    await ExaminationService(db).delete_question_folder(folder_id, current.user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/courses/{course_id}/questions/folder-stats",
    response_model=QuestionFolderStatsResponse,
)
async def get_question_folder_stats(
    course_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> QuestionFolderStatsResponse:
    return await ExaminationService(db).get_question_folder_stats(course_id, current.user)


# ------------------------------------------------------------------
# 1-Click Extraction (TV3 Feature)
# ------------------------------------------------------------------
@router.post(
    "/courses/{course_id}/extract-text",
    response_model=ExtractionPreviewResponse,
)
async def extract_questions_from_text(
    course_id: uuid.UUID,
    body: Dict[str, str],
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ExtractionPreviewResponse:
    text = body.get("text", "")
    return await ExaminationService(db).preview_extract_from_text(
        text,
        course_id=course_id,
        actor=current.user,
    )


@router.post(
    "/courses/{course_id}/extract-upload",
    response_model=ExtractionPreviewResponse,
)
async def extract_questions_from_upload(
    course_id: uuid.UUID,
    file: UploadFile = File(...),
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ExtractionPreviewResponse:
    content = await file.read()
    return await ExaminationService(db).preview_extract_from_bytes(
        content,
        filename=file.filename or "file.txt",
        course_id=course_id,
        actor=current.user,
    )


@router.post(
    "/courses/{course_id}/batch-save-questions",
    response_model=List[QuestionResponse],
    status_code=status.HTTP_201_CREATED,
)
async def batch_save_questions(
    course_id: uuid.UUID,
    payload: ExtractionBatchSaveRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[QuestionResponse]:
    return await ExaminationService(db).batch_save_extracted_questions(course_id, payload, current.user)


@router.post("/courses/{course_id}/questions/extract-1click", response_model=ExtractionPreviewResponse)
async def extract_questions_1click(course_id: uuid.UUID, body: Dict[str, str],
                                   current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Design-system alias for the one-click extraction contract."""
    return await ExaminationService(db).preview_extract_from_text(body.get("text", ""), course_id=course_id, actor=current.user)


@router.post("/courses/{course_id}/questions/bulk-save", response_model=List[QuestionResponse], status_code=status.HTTP_201_CREATED)
async def bulk_save_questions(course_id: uuid.UUID, payload: ExtractionBatchSaveRequest,
                              current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await ExaminationService(db).batch_save_extracted_questions(course_id, payload, current.user)


# ------------------------------------------------------------------
# Question Banks (T2-P-M4-01)
# ------------------------------------------------------------------
@router.get(
    "/courses/{course_id}/question-banks",
    response_model=List[QuestionBankResponse],
)
async def list_question_banks(
    course_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[QuestionBankResponse]:
    return await ExaminationService(db).list_question_banks(course_id, current.user)


@router.post(
    "/courses/{course_id}/question-banks",
    response_model=QuestionBankResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_question_bank(
    course_id: uuid.UUID,
    payload: QuestionBankCreate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> QuestionBankResponse:
    return await ExaminationService(db).create_question_bank(course_id, payload, current.user)


@router.delete(
    "/question-banks/{bank_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_question_bank(
    bank_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    await ExaminationService(db).delete_question_bank(bank_id, current.user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ------------------------------------------------------------------
# Questions (T2-P-M4-01)
# ------------------------------------------------------------------
@router.get(
    "/courses/{course_id}/questions",
    response_model=List[QuestionResponse],
)
async def list_questions(
    course_id: uuid.UUID,
    bank_id: Optional[uuid.UUID] = Query(None, description="Filter by question bank ID"),
    lo_id: Optional[uuid.UUID] = Query(None, description="Filter by Learning Objective ID"),
    bloom_level: Optional[str] = Query(None, description="Filter by Bloom cognitive level"),
    q: Optional[str] = Query(None, description="Search keyword in question text"),
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[QuestionResponse]:
    return await ExaminationService(db).list_questions(
        course_id=course_id,
        actor=current.user,
        bank_id=bank_id,
        lo_id=lo_id,
        bloom_level=bloom_level,
        search_query=q,
    )


@router.post(
    "/courses/{course_id}/questions",
    response_model=QuestionResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_question(
    course_id: uuid.UUID,
    payload: QuestionCreate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> QuestionResponse:
    return await ExaminationService(db).create_question(course_id, payload, current.user)


@router.put(
    "/questions/{question_id}",
    response_model=QuestionResponse,
)
async def update_question(
    question_id: uuid.UUID,
    payload: QuestionUpdate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> QuestionResponse:
    return await ExaminationService(db).update_question(question_id, payload, current.user)


@router.delete(
    "/questions/{question_id}",
    response_model=QuestionDeleteResponse,
)
async def delete_question(
    question_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> QuestionDeleteResponse:
    return await ExaminationService(db).delete_question(question_id, current.user)


# ------------------------------------------------------------------
# Quizzes, Snapshots & Room Security Settings (T2-P-M4-01..02)
# ------------------------------------------------------------------
