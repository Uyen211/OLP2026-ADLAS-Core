# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""REST API router for Assignments, Submissions, AI Disclosure, and Viva Sandbox."""

import os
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


@router.post("/submission-drafts/{draft_id}/artifacts/presign")
async def presign_submission_artifact(draft_id: uuid.UUID, payload: dict,
                                      current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    draft = (await db.execute(text("SELECT * FROM assessment.submission_drafts WHERE id=:id AND user_id=:user"), {"id": draft_id, "user": current.user.id})).mappings().first()
    if not draft or draft["status"] != "DRAFT":
        raise HTTPException(404, "Draft không tồn tại hoặc đã submit.")
    file_name = str(payload.get("file_name") or "artifact").strip()
    if not file_name or len(file_name) > 255:
        raise HTTPException(422, "Tên tệp không hợp lệ.")
    declared_size = payload.get("byte_size")
    if declared_size is not None and (not isinstance(declared_size, int) or declared_size < 0 or declared_size > 250 * 1024 * 1024):
        raise HTTPException(422, "Kích thước tệp vượt giới hạn.")
    artifact_id = uuid.uuid4()
    key = f"submissions/drafts/{draft_id}/{artifact_id}/{file_name}"
    return {"artifact_id": artifact_id, "storage_key": key, "upload_url": f"/api/v1/storage/presigned/{artifact_id}", "expires_in": 900}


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
        raise InvalidSubmissionPayloadException(f"Unsupported upload file format: {ext}")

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


