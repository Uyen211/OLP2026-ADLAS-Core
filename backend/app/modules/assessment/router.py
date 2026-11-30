# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""REST API router for Assignments, Submissions, AI Disclosure, and Viva Sandbox."""

import os
import hashlib
from datetime import datetime, timezone
from typing import List, Optional
import uuid
from fastapi import APIRouter, BackgroundTasks, Depends, File, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.modules.assessment.exceptions import InvalidSubmissionPayloadException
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
    VivaSecurityViolationRequest,
    VivaStartResponse,
    VivaTimeoutRequest,
)
from app.modules.assessment.service import AssessmentSubmissionService
from app.modules.assessment.viva_service import VivaSandboxService
from app.modules.identity.dependencies import CurrentUser, get_current_user

router = APIRouter(prefix="/api/v1/assessments", tags=["Assessment & Viva Sandbox"])
submission_service = AssessmentSubmissionService()
viva_service = VivaSandboxService()


@router.get("/courses/{course_id}/assignments", response_model=List[AssignmentSummaryItem])
async def list_course_assignments(
    course_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user)
):
    """List assignments within a course along with student submission summary."""
    return await submission_service.list_course_assignments(
        db=db,
        course_id=course_id,
        user_id=current_user.user.id,
        system_role=current_user.user.system_role,
    )


@router.get("/assignments/{assignment_id}", response_model=AssignmentDetailResponse)
async def get_assignment_detail(
    assignment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user)
):
    """Retrieve assignment details, cutoff schedule, and student submission history."""
    return await submission_service.get_assignment_detail(
        db=db,
        assignment_id=assignment_id,
        user_id=current_user.user.id,
        current_user=current_user.user,
    )


@router.get(
    "/assignments/{assignment_id}/submissions",
    response_model=List[SubmissionReviewSummaryItem],
)
async def list_assignment_submissions(
    assignment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """List all student submissions of an assignment for instructor inspection."""
    return await submission_service.list_assignment_submissions(
        db=db,
        assignment_id=assignment_id,
        current_user=current_user.user,
    )


@router.get(
    "/submissions/{submission_id}/review",
    response_model=SubmissionReviewDetailResponse,
)
async def get_submission_viva_review(
    submission_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Load AI digest summary, Viva Q&A transcript, and violation logs for instructor review."""
    return await submission_service.get_submission_review(
        db=db,
        submission_id=submission_id,
        current_user=current_user.user,
    )


@router.get("/submissions/{submission_id}/artifacts", response_model=List[SubmissionArtifactItem])
async def list_submission_artifacts(submission_id: uuid.UUID, db: AsyncSession = Depends(get_db), current_user: CurrentUser = Depends(get_current_user)):
    return await submission_service.list_submission_artifacts(db, submission_id, current_user.user)


@router.get("/submissions/{submission_id}/artifacts/{artifact_id}/file", response_model=SubmissionArtifactFileResponse)
async def get_submission_artifact_file(submission_id: uuid.UUID, artifact_id: uuid.UUID, path: Optional[str] = None, db: AsyncSession = Depends(get_db), current_user: CurrentUser = Depends(get_current_user)):
    return await submission_service.get_submission_artifact_file(db, submission_id, artifact_id, path, current_user.user)


@router.get("/submissions/{submission_id}/artifacts/{artifact_id}/download")
async def download_submission_artifact(submission_id: uuid.UUID, artifact_id: uuid.UUID, db: AsyncSession = Depends(get_db), current_user: CurrentUser = Depends(get_current_user)):
    path, filename, media_type = await submission_service.get_submission_artifact_download(db, submission_id, artifact_id, current_user.user)
    return FileResponse(path, filename=filename, media_type=media_type)



@router.post(
    "/submissions/{submission_id}/grade",
    response_model=SubmissionGradeResponse,
)
async def grade_student_submission(
    submission_id: uuid.UUID,
    payload: SubmissionGradeRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Instructor grades a student assignment/project submission with score and feedback."""
    return await submission_service.grade_submission(
        db=db,
        submission_id=submission_id,
        payload=payload,
        current_user=current_user.user,
    )


@router.post(
    "/submissions/{submission_id}/grade",
    response_model=SubmissionGradeResponse,
)
async def grade_submission(
    submission_id: uuid.UUID,
    payload: SubmissionGradeRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Instructor grades a student assignment/project submission."""
    return await submission_service.grade_submission(
        db=db,
        submission_id=submission_id,
        payload=payload,
        current_user=current_user.user,
    )


@router.post(
    "/assignments/{assignment_id}/submissions",
    response_model=SubmissionResponse,
    status_code=status.HTTP_201_CREATED
)
async def create_submission(
    assignment_id: uuid.UUID,
    payload: SubmissionCreateRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user)
):
    """Submit an assignment with academic integrity pledge and AI usage disclosure."""
    return await submission_service.create_submission(
        db=db,
        assignment_id=assignment_id,
        user_id=current_user.user.id,
        payload=payload,
        background_tasks=background_tasks
    )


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
    from sqlalchemy import select
    from app.modules.assessment.models import VivaTranscript, VivaMemberSession
    transcript = await db.scalar(select(VivaTranscript).where(
        VivaTranscript.submission_id == submission_id,
    ))
    member = await db.scalar(select(VivaMemberSession).where(
        VivaMemberSession.submission_id == submission_id,
        VivaMemberSession.student_id == current_user.user.id,
    ))
    session = member or transcript
    if session is None:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Viva session not found")
    qa = session.questions_answers or {}
    deadline = getattr(session, "deadline_at", None)
    remaining = None
    if deadline:
        remaining = max(0, int((deadline - datetime.now(timezone.utc)).total_seconds()))
    return {
        "status": session.status,
        "current_question": qa.get("questions", [])[getattr(session, "current_question_index", 1) - 1]
            if qa.get("questions") and 0 < getattr(session, "current_question_index", 1) <= len(qa["questions"]) else None,
        "remaining_seconds": remaining,
        "version": getattr(session, "submission_version", None),
    }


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


UPLOAD_DIR = "/app/uploads/submissions"
os.makedirs(UPLOAD_DIR, exist_ok=True)
ALLOWED_UPLOAD_EXTS = {".zip", ".tar", ".gz", ".tgz", ".pdf", ".docx", ".txt", ".md"}
MAX_UPLOAD_BYTES = 50 * 1024 * 1024


@router.post("/upload")
async def upload_submission_file(
    file: UploadFile = File(...),
    current_user: CurrentUser = Depends(get_current_user)
):
    """Directly save submission file (PDF, DOCX, ZIP) to shared volume for ingestion."""
    filename = os.path.basename((file.filename or "submission").replace("\\", "/"))
    ext = os.path.splitext(filename)[1].lower()
    if ext not in ALLOWED_UPLOAD_EXTS:
        raise InvalidSubmissionPayloadException(f"Unsupported upload file format: {ext}")

    user_upload_dir = os.path.join(UPLOAD_DIR, str(current_user.id))
    os.makedirs(user_upload_dir, exist_ok=True)
    safe_name = f"{uuid.uuid4()}-{filename}"
    local_path = os.path.join(user_upload_dir, safe_name)
    total_written = 0
    digest = hashlib.sha256()
    with open(local_path, "wb") as buffer:
        while chunk := await file.read(1024 * 1024):
            total_written += len(chunk)
            if total_written > MAX_UPLOAD_BYTES:
                buffer.close()
                if os.path.exists(local_path):
                    os.remove(local_path)
                raise InvalidSubmissionPayloadException("Uploaded file exceeds maximum 50MB limit.")
            buffer.write(chunk)
            digest.update(chunk)
    return {
        "file_url": local_path,
        "file_name": filename,
        "storage_key": os.path.relpath(local_path, UPLOAD_DIR).replace(os.sep, "/"),
        "byte_size": total_written,
        "sha256_checksum": digest.hexdigest(),
    }


