# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Instructor Gradebook API."""

import uuid
from typing import List
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.modules.gradebook.schemas import (
    CalculationBreakdownResponse, GradeCellUpdate, GradeCellUpdateResponse,
    GradeColumnCreate, GradeColumnResponse, GradeColumnUpdate, GradeHistoryItem,
    GradebookPageResponse, GradebookStructureResponse, GradebookStructureUpdate,
    RecalculateResponse, ColumnPostRequest, ColumnPublicationResponse,
    GradebookPublicationStatusResponse, GradebookLockRequest, GradebookLockResponse,
    GradebookUnlockRequestCreate, GradebookUnlockRequestResponse,
    GradebookUnlockDecisionRequest,
    StudentGradebookResponse,
)
from app.modules.gradebook.service import GradebookService
from app.modules.gradebook.publication_service import GradebookPublicationService
from app.modules.gradebook.ai_grading import (
    AIGradingProposalResponse, AIGradingService, BatchPreviewRequest,
    BatchPreviewResponse, CriterionDecisionRequest, ProposalActionResponse,
)
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.assessment.service import AssessmentSubmissionService
from app.modules.assessment.schemas import SubmissionReviewDetailResponse, SubmissionGradeRequest, SubmissionGradeResponse

router = APIRouter(prefix="/api/v1/gradebook", tags=["Gradebook"])


class EmergencyUnlockPayload(BaseModel):
    reason: str = Field(min_length=30, max_length=4000)


class GradeImportRowPayload(BaseModel):
    user_id: uuid.UUID
    column_id: uuid.UUID
    score: float = Field(ge=0, le=1000)


class GradeImportPayload(BaseModel):
    template_version: str = Field(min_length=1, max_length=40)
    template_hash: str = Field(min_length=1, max_length=128)
    upload_digest_sha256: str = Field(min_length=1, max_length=128)
    rows: list[GradeImportRowPayload] = Field(min_length=1)


@router.post("/courses/{course_id}/emergency-unlock")
async def emergency_unlock(course_id: uuid.UUID, payload: EmergencyUnlockPayload,
                           current: CurrentUser = Depends(get_current_user),
                           db: AsyncSession = Depends(get_db)):
    return await GradebookPublicationService(db).emergency_unlock(course_id, current.user, payload.reason)


@router.post("/courses/{course_id}/imports/preview", status_code=201)
async def preview_grade_import(course_id: uuid.UUID, payload: GradeImportPayload,
                               current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Validate and persist an auditable grade-import preview batch."""
    from sqlalchemy import text
    batch_id = uuid.uuid4()
    await db.execute(text("""INSERT INTO gradebook.grade_import_batches
        (id, course_id, actor_id, template_version, template_hash, upload_digest_sha256, status)
        VALUES (:id,:course,:actor,:version,:hash,:digest,'PREVIEW')"""), {
            "id": batch_id, "course": course_id, "actor": current.user.id,
            "version": payload.template_version, "hash": payload.template_hash,
            "digest": payload.upload_digest_sha256,
        })
    for index, row in enumerate(payload.rows, start=1):
        await db.execute(text("""INSERT INTO gradebook.grade_import_rows
            (batch_id,row_number,user_id,column_id,parsed_value,validation_errors)
            VALUES (:batch,:number,:user,:column,:score,'[]'::jsonb)"""), {
                "batch": batch_id, "number": index, "user": row.user_id,
                "column": row.column_id, "score": row.score,
            })
    await db.commit()
    return {"batch_id": batch_id, "status": "PREVIEW", "row_count": len(payload.rows)}


@router.post("/imports/{batch_id}/commit")
async def commit_grade_import(batch_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Commit a validated import into gradebook grades with IMPORT provenance."""
    from sqlalchemy import text
    rows = (await db.execute(text("SELECT * FROM gradebook.grade_import_rows WHERE batch_id=:id ORDER BY row_number"), {"id": batch_id})).mappings().all()
    if not rows:
        from fastapi import HTTPException
        raise HTTPException(404, "Không tìm thấy import batch hoặc batch rỗng.")
    for row in rows:
        await db.execute(text("""INSERT INTO gradebook.grades
            (id,column_id,user_id,official_score,graded_by,graded_at,source_type,source_ref,version)
            VALUES (gen_random_uuid(),:column,:user,:score,:actor,NOW(),'IMPORT',:batch,1)
            ON CONFLICT (column_id,user_id) DO UPDATE SET official_score=EXCLUDED.official_score,
              graded_by=EXCLUDED.graded_by,graded_at=EXCLUDED.graded_at,source_type='IMPORT',source_ref=EXCLUDED.source_ref,version=gradebook.grades.version+1"""), {
                "column": row["column_id"], "user": row["user_id"], "score": row["parsed_value"],
                "actor": current.user.id, "batch": batch_id,
            })
    await db.execute(text("UPDATE gradebook.grade_import_batches SET status='COMMITTED', committed_at=NOW() WHERE id=:id"), {"id": batch_id})
    await db.execute(text("UPDATE gradebook.grade_import_rows SET status='COMMITTED', committed_at=NOW() WHERE batch_id=:id"), {"id": batch_id})
    await db.commit()
    return {"batch_id": batch_id, "status": "COMMITTED", "row_count": len(rows)}


@router.get("/courses/{course_id}/students/me", response_model=StudentGradebookResponse)
async def get_my_published_grades(course_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookPublicationService(db).student_gradebook(course_id, current.user)


@router.get("/courses/{course_id}/publication-status", response_model=GradebookPublicationStatusResponse)
async def get_publication_status(course_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookPublicationService(db).publication_status(course_id, current.user)


@router.post("/courses/{course_id}/columns/{column_id}/post", response_model=ColumnPublicationResponse)
async def post_column(course_id: uuid.UUID, column_id: uuid.UUID, payload: ColumnPostRequest, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookPublicationService(db).set_column_muted(course_id, column_id, payload, current.user, muted=False)


@router.post("/courses/{course_id}/columns/{column_id}/mute", response_model=ColumnPublicationResponse)
async def mute_column(course_id: uuid.UUID, column_id: uuid.UUID, payload: ColumnPostRequest, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookPublicationService(db).set_column_muted(course_id, column_id, payload, current.user, muted=True)


@router.post("/courses/{course_id}/lock", response_model=GradebookLockResponse)
async def lock_gradebook(course_id: uuid.UUID, payload: GradebookLockRequest, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookPublicationService(db).lock_gradebook(course_id, payload, current.user)


@router.post("/courses/{course_id}/unlock-requests", response_model=GradebookUnlockRequestResponse, status_code=201)
async def request_gradebook_unlock(course_id: uuid.UUID, payload: GradebookUnlockRequestCreate, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookPublicationService(db).request_unlock(course_id, payload, current.user)


@router.get("/unlock-requests", response_model=List[GradebookUnlockRequestResponse])
async def list_gradebook_unlock_requests(current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookPublicationService(db).list_pending_unlocks(current.user)


@router.post("/unlock-requests/{request_id}/decision", response_model=GradebookUnlockRequestResponse)
async def decide_gradebook_unlock(request_id: uuid.UUID, payload: GradebookUnlockDecisionRequest, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookPublicationService(db).decide_unlock(request_id, payload, current.user)


@router.get("/submissions/{submission_id}/ai-rubric-proposal", response_model=AIGradingProposalResponse | None)
async def get_ai_rubric_proposal(submission_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await AIGradingService(db).get_latest(submission_id, current.user)


@router.post("/submissions/{submission_id}/ai-rubric-proposal", response_model=AIGradingProposalResponse)
async def generate_ai_rubric_proposal(submission_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await AIGradingService(db).generate(submission_id, current.user)


@router.post("/submissions/{submission_id}/ai-rubric-proposal/criteria/{criterion_id}/{action}", response_model=ProposalActionResponse)
async def decide_ai_rubric_criterion(submission_id: uuid.UUID, criterion_id: uuid.UUID, action: str, payload: CriterionDecisionRequest, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if action not in {"accept", "reject"}:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Not found")
    return await AIGradingService(db).decide(submission_id, criterion_id, action, payload, current.user)


@router.post("/submissions/{submission_id}/ai-rubric-proposal/preview-accept-all", response_model=BatchPreviewResponse)
async def preview_accept_all_ai_rubric(submission_id: uuid.UUID, payload: BatchPreviewRequest, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await AIGradingService(db).preview_accept_all(submission_id, payload, current.user)


@router.post("/submissions/{submission_id}/ai-rubric-proposal/accept-all", response_model=ProposalActionResponse)
async def accept_all_ai_rubric(submission_id: uuid.UUID, payload: BatchPreviewRequest, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await AIGradingService(db).accept_all(submission_id, payload, current.user)


@router.get("/courses/{course_id}/structure", response_model=GradebookStructureResponse)
async def get_structure(course_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).get_structure(course_id, current.user)


@router.put("/courses/{course_id}/structure", response_model=GradebookStructureResponse)
async def update_structure(course_id: uuid.UUID, payload: GradebookStructureUpdate, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).update_structure(course_id, payload, current.user)


@router.get("/courses/{course_id}", response_model=GradebookPageResponse)
async def get_gradebook(course_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).get_gradebook(course_id, current.user)


@router.post("/courses/{course_id}/groups/{group_id}/columns", response_model=GradeColumnResponse)
async def create_column(course_id: uuid.UUID, group_id: uuid.UUID, payload: GradeColumnCreate, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).create_column(course_id, group_id, payload, current.user)


@router.patch("/courses/{course_id}/columns/{column_id}", response_model=GradeColumnResponse)
async def update_column(course_id: uuid.UUID, column_id: uuid.UUID, payload: GradeColumnUpdate, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).update_column(course_id, column_id, payload, current.user)


@router.patch("/courses/{course_id}/cells", response_model=GradeCellUpdateResponse)
async def update_cell(course_id: uuid.UUID, payload: GradeCellUpdate, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).update_cell(course_id, payload, current.user)


@router.post("/courses/{course_id}/recalculate", response_model=RecalculateResponse)
async def recalculate(course_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).recalculate(course_id, current.user)


@router.get("/courses/{course_id}/students/{user_id}/breakdown", response_model=CalculationBreakdownResponse)
async def get_breakdown(course_id: uuid.UUID, user_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).get_breakdown(course_id, user_id, current.user)


@router.get("/courses/{course_id}/students/{user_id}/columns/{column_id}/history", response_model=List[GradeHistoryItem])
async def get_history(course_id: uuid.UUID, user_id: uuid.UUID, column_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await GradebookService(db).get_history(course_id, user_id, column_id, current.user)


@router.get("/submissions/{submission_id}/speedgrader", response_model=SubmissionReviewDetailResponse)
async def speedgrader_review(submission_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Canonical two-pane review payload: immutable artifact/version context plus Viva/AI evidence.

    Artifact bytes remain served by Assessment's scoped artifact endpoints; this
    adapter gives Gradebook a stable SpeedGrader entry point without querying
    Assessment tables directly.
    """
    return await AssessmentSubmissionService().get_submission_review(db, submission_id, current.user)


@router.post("/submissions/{submission_id}/speedgrader/grade", response_model=SubmissionGradeResponse)
async def speedgrader_grade(submission_id: uuid.UUID, payload: SubmissionGradeRequest,
                            current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Persist a teacher decision from SpeedGrader using Assessment's locked grading transaction."""
    return await AssessmentSubmissionService().grade_submission(db, submission_id, payload, current.user)
