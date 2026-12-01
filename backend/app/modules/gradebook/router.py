# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Instructor Gradebook API."""

import json
import uuid
from decimal import Decimal
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text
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
from app.modules.gradebook.public_api import GradebookPublicService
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
    request_id: uuid.UUID
    reason: str = Field(min_length=30, max_length=4000)


class GradeImportRowPayload(BaseModel):
    user_id: uuid.UUID
    column_id: uuid.UUID
    score: Decimal = Field(ge=0, le=1000, decimal_places=2)


class GradeImportPayload(BaseModel):
    template_version: str = Field(min_length=1, max_length=40)
    template_hash: str = Field(pattern=r"^[0-9a-f]{64}$")
    upload_digest_sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    rows: list[GradeImportRowPayload] = Field(min_length=1, max_length=500)
    original_filename: str = Field(default="grade-import", min_length=1, max_length=255)


@router.post("/courses/{course_id}/emergency-unlock")
async def emergency_unlock(course_id: uuid.UUID, payload: EmergencyUnlockPayload,
                           current: CurrentUser = Depends(get_current_user),
                           db: AsyncSession = Depends(get_db)):
    service = GradebookPublicationService(db)
    from sqlalchemy import select
    from app.modules.gradebook.publication_service import UnlockRequestModel
    from fastapi import HTTPException
    request_course = await db.scalar(select(UnlockRequestModel.course_id).where(UnlockRequestModel.id == payload.request_id))
    if request_course != course_id:
        raise HTTPException(status_code=404, detail="Không tìm thấy yêu cầu mở khóa của môn học.")
    return await service.decide_unlock(payload.request_id, GradebookUnlockDecisionRequest(decision="APPROVE", decision_reason=payload.reason), current.user)


async def _validate_import_row(db: AsyncSession, course_id: uuid.UUID, student_id: uuid.UUID,
                               column_id: uuid.UUID, score: Decimal) -> tuple[list[str], int]:
    target = (await db.execute(text("""
        SELECT c.max_points, COALESCE(g.version, 0) AS grade_version, g.source_type
        FROM gradebook.gradebook_columns c
        JOIN course.course_enrollments e ON e.course_id=c.course_id AND e.user_id=:student
          AND e.contextual_role='STUDENT' AND e.enrollment_status='ACTIVE'
        LEFT JOIN gradebook.grades g ON g.column_id=c.id AND g.user_id=e.user_id
        WHERE c.id=:column AND c.course_id=:course AND c.is_active
    """), {"course": course_id, "student": student_id, "column": column_id})).mappings().first()
    if target is None:
        return ["Sinh viên hoặc cột điểm không hợp lệ trong môn học."], 0
    if target["source_type"] == "SYSTEM":
        return ["Không thể ghi đè điểm do hệ thống tính bằng đợt nhập điểm."], target["grade_version"]
    if score < 0 or score > target["max_points"]:
        return ["Điểm nằm ngoài thang điểm của cột."], target["grade_version"]
    return [], target["grade_version"]


@router.post("/courses/{course_id}/imports/preview", status_code=201)
async def preview_grade_import(course_id: uuid.UUID, payload: GradeImportPayload,
                               current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    service = GradebookService(db)
    await service._assert_instructor(course_id, current.user)
    await service._assert_unlocked(course_id)
    batch_id = uuid.uuid4()
    await db.execute(text("""
        INSERT INTO gradebook.grade_import_batches
            (id,course_id,imported_by,template_version,template_digest_sha256,upload_digest_sha256,original_filename,status)
        VALUES (:id,:course,:actor,:version,:hash,:digest,:filename,'VALIDATED')
    """), {"id": batch_id, "course": course_id, "actor": current.user.id,
           "version": payload.template_version, "hash": payload.template_hash,
           "digest": payload.upload_digest_sha256, "filename": payload.original_filename})
    seen = set()
    row_errors = []
    for index, row in enumerate(payload.rows, start=1):
        pair = (row.user_id, row.column_id)
        errors, version = await _validate_import_row(db, course_id, *pair, row.score)
        if pair in seen:
            errors.append("Cùng sinh viên và cột điểm xuất hiện nhiều lần.")
        seen.add(pair)
        if errors:
            row_errors.append({"row_number": index, "errors": errors})
        await db.execute(text("""
            INSERT INTO gradebook.grade_import_rows
                (batch_id,row_number,student_id,column_id,parsed_score,validation_errors,raw_values,status)
            VALUES (:batch,:row,:student,:column,:score,CAST(:errors AS jsonb),CAST(:raw AS jsonb),:status)
        """), {"batch": batch_id, "row": index, "student": None if errors else row.user_id,
               "column": None if errors else row.column_id, "score": row.score,
               "errors": json.dumps(errors), "status": "INVALID" if errors else "VALID", "raw": json.dumps({"expected_version": version})})
    batch_status = "FAILED" if row_errors else "VALIDATED"
    await db.execute(text("""
        UPDATE gradebook.grade_import_batches SET status=:status WHERE id=:batch
    """), {"status": batch_status, "batch": batch_id})
    await db.commit()
    return {"batch_id": batch_id, "status": "PREVIEW", "can_commit": not row_errors,
            "row_count": len(payload.rows), "row_errors": row_errors}


@router.post("/imports/{batch_id}/commit")
async def commit_grade_import(batch_id: uuid.UUID, current: CurrentUser = Depends(get_current_user),
                              db: AsyncSession = Depends(get_db)):
    params = {"batch": batch_id, "actor": current.user.id}
    owner_query = "SELECT course_id,status FROM gradebook.grade_import_batches WHERE id=:batch AND imported_by=:actor"
    batch = (await db.execute(text(owner_query), params)).mappings().first()
    if batch is None:
        raise HTTPException(404, "Không tìm thấy đợt nhập điểm.")
    course_id = batch["course_id"]
    service = GradebookService(db)
    await service._assert_instructor(course_id, current.user)
    await service._assert_unlocked(course_id)
    batch = (await db.execute(text(owner_query + " FOR UPDATE"), params)).mappings().one()
    rows = (await db.execute(text("""
        SELECT * FROM gradebook.grade_import_rows WHERE batch_id=:batch ORDER BY row_number
    """), params)).mappings().all()
    if batch["status"] == "COMMITTED":
        return {"batch_id": batch_id, "status": "COMMITTED", "row_count": len(rows)}
    if batch["status"] != "VALIDATED" or not rows or any(row["validation_errors"] for row in rows):
        raise HTTPException(409, "Đợt nhập điểm chưa qua kiểm tra hợp lệ.")

    public = GradebookPublicService(db)
    for row in rows:
        errors, version = await _validate_import_row(
            db, course_id, row["student_id"], row["column_id"], row["parsed_score"],
        )
        if errors or version != row["raw_values"].get("expected_version"):
            raise HTTPException(409, f"Dữ liệu dòng {row['row_number']} đã thay đổi. Hãy xem trước lại.")
        grade = await public.upsert_published_score(
            course_id=course_id, column_id=row["column_id"], user_id=row["student_id"],
            score=row["parsed_score"], actor_id=current.user.id, reason="Nhập điểm theo lô",
            source_type="IMPORT", source_ref=batch_id,
        )
        await db.execute(text("""
            UPDATE gradebook.grade_import_rows SET committed_grade_id=:grade,status='COMMITTED',committed_at=NOW()
            WHERE id=:row
        """), {"grade": grade.id, "row": row["id"]})
    await db.execute(text("""
        UPDATE gradebook.grade_import_batches SET status='COMMITTED',committed_at=NOW() WHERE id=:batch
    """), params)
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
