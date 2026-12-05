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

"""REST API router for Assignments, Submissions, AI Disclosure, and Viva Sandbox."""

import os
from app.core.config import settings
import hashlib
import json
from datetime import datetime, timedelta, timezone
from typing import List, Optional
import uuid
from fastapi import APIRouter, BackgroundTasks, Depends, File, UploadFile, status, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, text
from app.core.database import get_db
from app.modules.assessment.exceptions import InvalidSubmissionPayloadException
from app.modules.assessment.models import AssignmentSubmission, VivaMemberSession, VivaTranscript
from app.modules.assessment.schemas import (
    AssignmentDetailResponse,
    AssignmentSummaryItem,
    SubmissionCreateRequest,
    SubmissionGradeRequest,
    SubmissionGradeResponse,
    SubmissionArtifactFileResponse,
    SubmissionArtifactItem,
    SubmissionResponse,
    SubmissionReviewDetailResponse,
    SubmissionReviewSummaryItem,
    VivaAnswerSubmitRequest,
    VivaAnswerSubmitResponse,
    VivaQuestionSchema,
    VivaSecurityViolationRequest,
    VivaStartResponse,
    VivaTimeoutRequest,
)
from app.modules.assessment.service import AssessmentSubmissionService
from app.modules.assessment.viva_service import VivaSandboxService
from app.modules.system.storage_service import StorageAdminService
from app.modules.identity.dependencies import CurrentUser, get_current_user


router = APIRouter()
viva_service = VivaSandboxService()


@router.post(
    "/submissions/{submission_id}/viva/start",
    response_model=VivaStartResponse
)
async def start_viva_session(
    submission_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user)
):
    """Enter or resume the isolated Viva defense sandbox session."""
    return await viva_service.start_session(
        db=db,
        submission_id=submission_id,
        user_id=current_user.user.id
    )


@router.get("/submissions/{submission_id}/viva")
async def get_viva_state(
    submission_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Return the current Viva state without mutating the session."""
    member = await db.scalar(select(VivaMemberSession).where(
        VivaMemberSession.submission_id == submission_id,
        VivaMemberSession.student_id == current_user.user.id,
    ))
    if member is not None:
        session = member
        version = member.submission_version
        deadline = member.deadline_at
    else:
        result = await db.execute(select(VivaTranscript, AssignmentSubmission.version)
                                  .join(VivaTranscript.submission).where(
            VivaTranscript.submission_id == submission_id,
            AssignmentSubmission.user_id == current_user.user.id,
            AssignmentSubmission.group_id.is_(None),
        ))
        legacy = result.one_or_none()
        if legacy is None:
            raise HTTPException(status_code=404, detail="Không tìm thấy phiên Viva.")
        session, version = legacy
        deadline = (session.started_at + timedelta(seconds=session.duration_seconds)
                    if session.started_at and session.duration_seconds else None)

    qa = session.questions_answers or {}
    questions = qa.get("questions") or []
    index = int(qa.get("current_index", getattr(session, "current_question_index", 1)))
    remaining = (max(0, int((deadline - datetime.now(timezone.utc)).total_seconds()))
                 if deadline else None)
    current_question = None
    if session.status == "IN_PROGRESS" and remaining != 0 and 1 <= index <= len(questions):
        current_question = VivaQuestionSchema.model_validate(questions[index - 1])
    return {"status": session.status, "current_question": current_question,
            "remaining_seconds": remaining, "version": version}



@router.post(
    "/submissions/{submission_id}/viva/answers",
    response_model=VivaAnswerSubmitResponse
)
async def submit_viva_answer(
    submission_id: uuid.UUID,
    payload: VivaAnswerSubmitRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user)
):
    """Submit typed answer for current Viva question (enforcing >= 50 words)."""
    return await viva_service.submit_answer(
        db=db,
        submission_id=submission_id,
        user_id=current_user.user.id,
        payload=payload
    )


@router.post(
    "/submissions/{submission_id}/viva/timeout",
    response_model=VivaAnswerSubmitResponse
)
async def timeout_viva_session(
    submission_id: uuid.UUID,
    payload: VivaTimeoutRequest = VivaTimeoutRequest(),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user)
):
    """Automatically seal Viva session and save partial answer upon countdown timeout."""
    return await viva_service.timeout_session(
        db=db,
        submission_id=submission_id,
        user_id=current_user.user.id,
        payload=payload
    )


@router.post("/submissions/{submission_id}/viva/abandon", status_code=status.HTTP_200_OK)
async def abandon_viva_session(
    submission_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Reset an uncompleted Viva session on student exit so fresh questions are prepared next entry."""
    from app.modules.assessment.services.viva_member_helper import abandon_viva_session as _abandon
    return await _abandon(db=db, submission_id=submission_id, user_id=current_user.user.id)


@router.post("/submissions/{submission_id}/viva/violations", status_code=status.HTTP_200_OK)
async def record_security_violation(
    submission_id: uuid.UUID,
    payload: VivaSecurityViolationRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user)
):
    """Record security violations such as PASTE_ATTEMPT (E-9) or WINDOW_BLUR (E-VIVA-01)."""
    recorded = await viva_service.record_security_violation(
        db=db,
        submission_id=submission_id,
        user_id=current_user.user.id,
        violation_type=payload.violation_type,
        details=payload.details or {}
    )
    return {"recorded": recorded, "violation_type": payload.violation_type}


UPLOAD_DIR = os.path.join(settings.UPLOAD_DIR, "submissions")
os.makedirs(UPLOAD_DIR, exist_ok=True)
ALLOWED_UPLOAD_EXTS = {".zip", ".tar", ".gz", ".tgz", ".pdf", ".docx", ".txt", ".md"}
