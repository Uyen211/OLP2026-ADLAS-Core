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

"""Gradebook Excel/JSON import, manual category score, and audit log endpoints."""

from decimal import Decimal
import json
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.gradebook.excel_audit_service import GradebookExcelAuditService
from app.modules.gradebook.public_api import GradebookPublicService
from app.modules.gradebook.service import GradebookService
from app.modules.identity.dependencies import CurrentUser, get_current_user

router = APIRouter()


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


async def _validate_import_row(
    db: AsyncSession, course_id: uuid.UUID, student_id: uuid.UUID, column_id: uuid.UUID, score: Decimal
) -> tuple[list[str], int]:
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
async def preview_grade_import(
    course_id: uuid.UUID,
    payload: GradeImportPayload,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = GradebookService(db)
    await service._assert_instructor(course_id, current.user)
    await service._assert_unlocked(course_id)
    batch_id = uuid.uuid4()
    await db.execute(text("""
        INSERT INTO gradebook.grade_import_batches
            (id,course_id,imported_by,template_version,template_digest_sha256,upload_digest_sha256,original_filename,status)
        VALUES (:id,:course,:actor,:version,:hash,:digest,:filename,'VALIDATED')
    """), {
        "id": batch_id, "course": course_id, "actor": current.user.id,
        "version": payload.template_version, "hash": payload.template_hash,
        "digest": payload.upload_digest_sha256, "filename": payload.original_filename,
    })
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
        """), {
            "batch": batch_id, "row": index, "student": None if errors else row.user_id,
            "column": None if errors else row.column_id, "score": row.score,
            "errors": json.dumps(errors), "status": "INVALID" if errors else "VALID",
            "raw": json.dumps({"expected_version": version}),
        })
    batch_status = "FAILED" if row_errors else "VALIDATED"
    await db.execute(text("UPDATE gradebook.grade_import_batches SET status=:status WHERE id=:batch"), {"status": batch_status, "batch": batch_id})
    await db.commit()
    return {"batch_id": batch_id, "status": "PREVIEW", "can_commit": not row_errors, "row_count": len(payload.rows), "row_errors": row_errors}


@router.post("/imports/{batch_id}/commit")
async def commit_grade_import(
    batch_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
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
    rows = (await db.execute(text("SELECT * FROM gradebook.grade_import_rows WHERE batch_id=:batch ORDER BY row_number"), params)).mappings().all()
    if batch["status"] == "COMMITTED":
        return {"batch_id": batch_id, "status": "COMMITTED", "row_count": len(rows)}
    if batch["status"] != "VALIDATED" or not rows or any(row["validation_errors"] for row in rows):
        raise HTTPException(409, "Đợt nhập điểm chưa qua kiểm tra hợp lệ.")

    public = GradebookPublicService(db)
    for row in rows:
        errors, version = await _validate_import_row(db, course_id, row["student_id"], row["column_id"], row["parsed_score"])
        if errors or version != row["raw_values"].get("expected_version"):
            raise HTTPException(409, f"Dữ liệu dòng {row['row_number']} đã thay đổi. Hãy xem trước lại.")
        grade = await public.upsert_published_score(
            course_id=course_id, column_id=row["column_id"], user_id=row["student_id"],
            score=row["parsed_score"], actor_id=current.user.id, reason="Nhập điểm theo lô",
            source_type="IMPORT", source_ref=batch_id,
        )
        await db.execute(text("UPDATE gradebook.grade_import_rows SET committed_grade_id=:grade,status='COMMITTED',committed_at=NOW() WHERE id=:row"), {"grade": grade.id, "row": row["id"]})
    await db.execute(text("UPDATE gradebook.grade_import_batches SET status='COMMITTED',committed_at=NOW() WHERE id=:batch"), params)
    await db.commit()
    return {"batch_id": batch_id, "status": "COMMITTED", "row_count": len(rows)}


@router.get("/courses/{course_id}/import-template")
async def download_import_template(
    course_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await GradebookService(db)._assert_instructor(course_id, current.user)
    content = await GradebookExcelAuditService(db).build_import_template(course_id)
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="gradebook-template-{course_id}.xlsx"'},
    )


@router.post("/courses/{course_id}/import-preview")
async def preview_gradebook_import(
    course_id: uuid.UUID,
    file: UploadFile = File(...),
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await GradebookService(db)._assert_instructor(course_id, current.user)
    content = await file.read()
    return await GradebookExcelAuditService(db).preview_import(course_id, content, file.filename or "import.xlsx")


@router.post("/courses/{course_id}/import-confirm")
async def confirm_gradebook_import(
    course_id: uuid.UUID,
    payload: dict,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await GradebookService(db)._assert_instructor(course_id, current.user)
    items = payload.get("items") or []
    source_type = str(payload.get("source_type") or "IMPORT")
    return await GradebookExcelAuditService(db).confirm_import(course_id, items, source_type, current.user)


@router.post("/courses/{course_id}/manual-category-score")
async def upsert_manual_category_score(
    course_id: uuid.UUID,
    payload: dict,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await GradebookService(db)._assert_instructor(course_id, current.user)
    category_key = str(payload["category_key"])
    student_id = uuid.UUID(str(payload["user_id"]))
    score = Decimal(str(payload["score"]))
    source_type = str(payload.get("source_type") or "MANUAL").upper()
    if source_type not in {"SYSTEM", "MANUAL", "IMPORT", "EXCEL", "CSV", "SPEEDGRADER"}:
        source_type = "MANUAL"

    col = await GradebookExcelAuditService(db).ensure_manual_column(course_id, category_key)
    grade = await GradebookPublicService(db).upsert_published_score(
        course_id=course_id,
        column_id=col.id,
        user_id=student_id,
        score=score,
        source_type=source_type[:20],
        actor_id=current.user.id,
        reason="Nhập điểm thủ công theo nhóm",
    )
    await db.commit()
    return {"grade_id": str(grade.id), "column_id": str(col.id), "score": float(score)}


@router.get("/courses/{course_id}/audit-logs")
async def list_gradebook_audit_logs(
    course_id: uuid.UUID,
    page: int = 1,
    page_size: int = 20,
    search: Optional[str] = None,
    category_key: Optional[str] = None,
    action_type: Optional[str] = None,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await GradebookService(db)._assert_instructor(course_id, current.user)
    return await GradebookExcelAuditService(db).list_audit_logs(
        course_id,
        page=max(1, page),
        page_size=min(100, max(1, page_size)),
        search=search,
        category_key=category_key,
        action_type=action_type,
    )
