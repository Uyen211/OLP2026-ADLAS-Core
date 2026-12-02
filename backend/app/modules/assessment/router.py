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

router = APIRouter(prefix="/api/v1/assessments", tags=["Assessment & Viva Sandbox"])
submission_service = AssessmentSubmissionService()
viva_service = VivaSandboxService()
UPLOAD_DIR = os.path.join(settings.UPLOAD_DIR, "submissions")
os.makedirs(UPLOAD_DIR, exist_ok=True)
ALLOWED_UPLOAD_EXTS = {".zip", ".tar", ".gz", ".tgz", ".pdf", ".docx", ".txt", ".md"}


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


@router.post("/milestones/{milestone_id}/submission-drafts", status_code=status.HTTP_201_CREATED)
async def create_submission_draft(milestone_id: uuid.UUID, payload: dict,
                                  current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Create an idempotent draft envelope before immutable submit."""
    draft_id = payload.get("idempotency_key") or uuid.uuid4()
    result = await db.execute(text("""INSERT INTO assessment.submission_drafts
        (id,milestone_id,user_id,idempotency_key,payload) VALUES (:id,:milestone,:user,:idem,CAST(:payload AS jsonb))
        ON CONFLICT (milestone_id,user_id,idempotency_key) DO UPDATE SET payload=EXCLUDED.payload,updated_at=NOW()
        RETURNING id,status"""), {"id": draft_id, "milestone": milestone_id, "user": current.user.id,
                                  "idem": payload.get("idempotency_key"), "payload": json.dumps(payload, default=str)})
    row = result.mappings().one()
    await db.commit()
    return {"draft_id": row["id"], "status": row["status"], "idempotency_scope": f"milestone:{milestone_id}:user:{current.user.id}"}


@router.post("/submission-drafts/{draft_id}/submit")
async def submit_submission_draft(draft_id: uuid.UUID, payload: SubmissionCreateRequest,
                                 background_tasks: BackgroundTasks,
                                 current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    draft = (await db.execute(text("SELECT * FROM assessment.submission_drafts WHERE id=:id AND user_id=:user"), {"id": draft_id, "user": current.user.id})).mappings().first()
    if not draft or draft["status"] != "DRAFT":
        raise HTTPException(404, "Draft không tồn tại hoặc đã submit.")
    milestone = await db.scalar(text("SELECT assignment_id FROM assessment.assignment_milestones WHERE id=:id"), {"id": draft["milestone_id"]})
    if milestone is None:
        raise HTTPException(404, "Milestone không tồn tại.")
    result = await submission_service.create_submission(db=db, assignment_id=milestone, user_id=current.user.id,
                                                        payload=payload, background_tasks=background_tasks)
    await db.execute(text("UPDATE assessment.submission_drafts SET status='SUBMITTED', updated_at=NOW() WHERE id=:id"), {"id": draft_id})
    await db.commit()
    return result


@router.post("/submission-drafts/{draft_id}/artifacts/finalize")
async def finalize_submission_artifact(draft_id: uuid.UUID, payload: dict,
                                      current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Record checksum/metadata after the client completes its direct object upload."""
    draft = (await db.execute(text("SELECT payload FROM assessment.submission_drafts WHERE id=:id AND user_id=:user FOR UPDATE"), {"id": draft_id, "user": current.user.id})).mappings().first()
    if not draft:
        raise HTTPException(404, "Draft không tồn tại.")
    artifact_id = str(payload.get("artifact_id") or "")
    storage_key = str(payload.get("storage_key") or "")
    checksum = str(payload.get("sha256_checksum") or "").lower()
    if not artifact_id or not storage_key.startswith(f"submissions/drafts/{draft_id}/"):
        raise HTTPException(422, "Artifact không thuộc draft này.")
    if len(checksum) != 64 or any(ch not in "0123456789abcdef" for ch in checksum):
        raise HTTPException(422, "SHA-256 checksum không hợp lệ.")
    artifact = {"artifact_id": artifact_id, "storage_key": storage_key,
                "sha256_checksum": checksum, "file_name": payload.get("file_name"),
                "byte_size": payload.get("byte_size"), "finalized": True}
    merged = dict(draft["payload"] or {})
    merged.setdefault("artifacts", []).append(artifact)
    await db.execute(text("UPDATE assessment.submission_drafts SET payload=CAST(:payload AS jsonb), artifact_count=COALESCE(artifact_count,0)+1, finalized_at=NOW(), updated_at=NOW() WHERE id=:id"),
                     {"payload": json.dumps(merged, default=str), "id": draft_id})
    await db.commit()
    return artifact


@router.post("/upload")
async def upload_submission_file(
    file: UploadFile = File(...),
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Directly save submission file (PDF, DOCX, ZIP) to shared volume for ingestion."""
    filename = os.path.basename((file.filename or "submission").replace("\\", "/"))
    ext = os.path.splitext(filename)[1].lower()
    if ext not in ALLOWED_UPLOAD_EXTS:
        raise HTTPException(
            status_code=422,
            detail={"code": "E-FILE-TYPE", "message": f"Định dạng tệp {ext or '(không rõ)'} không được hỗ trợ."},
        )

    user_upload_dir = os.path.join(UPLOAD_DIR, str(current_user.id))
    os.makedirs(user_upload_dir, exist_ok=True)
    safe_name = f"{uuid.uuid4()}-{filename}"
    local_path = os.path.join(user_upload_dir, safe_name)
    quota = await StorageAdminService(db).get_global_quotas()
    limit_mb = quota.max_submission_mb
    limit_bytes = limit_mb * 1024 * 1024
    total_written = 0
    digest = hashlib.sha256()
    with open(local_path, "wb") as buffer:
        while chunk := await file.read(1024 * 1024):
            total_written += len(chunk)
            if total_written > limit_bytes:
                buffer.close()
                if os.path.exists(local_path):
                    os.remove(local_path)
                raise InvalidSubmissionPayloadException(f"Tệp bài nộp vượt hạn mức {limit_mb} MB.")
            buffer.write(chunk)
            digest.update(chunk)
    return {
        "file_url": local_path,
        "file_name": filename,
        "storage_key": os.path.relpath(local_path, UPLOAD_DIR).replace(os.sep, "/"),
        "byte_size": total_written,
        "sha256_checksum": digest.hexdigest(),
    }



from app.modules.assessment.routers.viva_router import router as viva_router
router.include_router(viva_router)
