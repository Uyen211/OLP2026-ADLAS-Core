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

"""Leave request endpoints for Attendance."""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.attendance.schemas import LeaveRequestCreate
from app.modules.attendance.services.attendance_common import (
    assert_attendance_role,
    sync_attendance_grade,
)
from app.modules.identity.dependencies import CurrentUser, get_current_user

router = APIRouter()


@router.post("/sessions/{session_id}/leave-requests", status_code=201)
async def create_leave_request(
    session_id: uuid.UUID,
    payload: LeaveRequestCreate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    session = (
        await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id"), {"id": session_id})
    ).mappings().first()
    if not session:
        raise HTTPException(404, "Không tìm thấy phiên điểm danh.")
    await assert_attendance_role(db, session["course_id"], current, False)
    result = await db.execute(
        text(
            """INSERT INTO attendance.leave_requests
            (session_id,student_id,reason,evidence_object_key,status)
            VALUES (:s,:u,:reason,:evidence,'PENDING')
            ON CONFLICT (session_id,student_id) WHERE status IN ('PENDING','APPROVED')
            DO UPDATE SET reason=EXCLUDED.reason,evidence_object_key=EXCLUDED.evidence_object_key,updated_at=NOW()
            RETURNING id,session_id,student_id,reason,evidence_object_key,status,created_at,updated_at"""
        ),
        {"s": session_id, "u": current.id, "reason": payload.reason, "evidence": payload.evidence_object_key},
    )
    row = result.mappings().one()
    await db.execute(
        text(
            """INSERT INTO attendance.audit_logs
            (course_id,session_id,student_id,actor_id,action,source,note)
            VALUES (:c,:s,:u,:u,'LEAVE_REQUESTED','STUDENT',:note)"""
        ),
        {"c": session["course_id"], "s": session_id, "u": current.id, "note": payload.reason},
    )
    await db.commit()
    return dict(row)


@router.patch("/sessions/{session_id}/leave-requests/{student_id}")
async def review_leave_request(
    session_id: uuid.UUID,
    student_id: uuid.UUID,
    status: str = "APPROVED",
    note: str | None = None,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    session = (
        await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id"), {"id": session_id})
    ).mappings().first()
    if not session:
        raise HTTPException(404, "Không tìm thấy phiên điểm danh.")
    await assert_attendance_role(db, session["course_id"], current, True)
    if status not in {"APPROVED", "REJECTED", "CANCELLED"}:
        raise HTTPException(422, "Trạng thái đơn không hợp lệ.")
    result = await db.execute(
        text(
            """UPDATE attendance.leave_requests
            SET status=:status,reviewed_by=:actor,review_note=:note,updated_at=NOW()
            WHERE session_id=:s AND (id=:target OR student_id=:target) AND status='PENDING'
            RETURNING id,session_id,student_id,reason,evidence_object_key,status,reviewed_by,review_note,updated_at"""
        ),
        {"status": status, "actor": current.id, "note": note, "s": session_id, "target": student_id},
    )
    row = result.mappings().first()
    if not row:
        raise HTTPException(404, "Không tìm thấy đơn xin phép đang chờ.")
    actual_student_id = row["student_id"]
    await db.execute(
        text(
            """INSERT INTO attendance.audit_logs
            (course_id,session_id,student_id,actor_id,action,source,note,new_status)
            VALUES (:c,:s,:u,:a,'LEAVE_REVIEWED','INSTRUCTOR',:note,:status)"""
        ),
        {"c": session["course_id"], "s": session_id, "u": actual_student_id, "a": current.id, "note": note, "status": status},
    )
    if status == "APPROVED":
        await db.execute(
            text(
                """INSERT INTO attendance.records
                (session_id,course_id,student_id,status,check_in_method,updated_by)
                VALUES (:s,:c,:u,'ABSENT_EXCUSED','MANUAL',:a)
                ON CONFLICT (session_id,student_id) DO UPDATE SET status='ABSENT_EXCUSED',updated_by=:a,updated_at=NOW(),version=attendance.records.version+1"""
            ),
            {"s": session_id, "c": session["course_id"], "u": actual_student_id, "a": current.id},
        )
        await sync_attendance_grade(db, session["course_id"], current.user)
    await db.commit()
    return dict(row)


@router.get("/sessions/{session_id}/leave-requests")
async def list_leave_requests(
    session_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    session = (
        await db.execute(text("SELECT course_id FROM attendance.sessions WHERE id=:id"), {"id": session_id})
    ).mappings().first()
    if not session:
        raise HTTPException(404, "Không tìm thấy phiên điểm danh.")
    role = await assert_attendance_role(db, session["course_id"], current, None)
    params = {"s": session_id}
    where = ""
    if role == "STUDENT":
        where = " AND student_id=:u"
        params["u"] = current.id
    rows = (
        await db.execute(
            text(f"SELECT * FROM attendance.leave_requests WHERE session_id=:s{where} ORDER BY created_at DESC"),
            params,
        )
    ).mappings().all()
    return [dict(row) for row in rows]


@router.get("/courses/{course_id}/leave-requests")
async def list_course_leave_requests(
    course_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    role = await assert_attendance_role(db, course_id, current, None)
    params = {"c": course_id}
    where = ""
    if role == "STUDENT":
        where = " AND lr.student_id=:u"
        params["u"] = current.id
    rows = (
        await db.execute(
            text(
                f"""
                SELECT lr.id, lr.session_id, lr.student_id, lr.reason, lr.evidence_object_key,
                       lr.status, lr.reviewed_by, lr.review_note, lr.created_at, lr.updated_at,
                       s.title AS session_title, s.starts_at AS session_starts_at,
                       u.full_name AS student_name, u.user_code AS student_code, u.email AS student_email
                FROM attendance.leave_requests lr
                JOIN attendance.sessions s ON s.id = lr.session_id
                JOIN identity.users u ON u.id = lr.student_id
                WHERE s.course_id = :c {where}
                ORDER BY lr.created_at DESC
                """
            ),
            params,
        )
    ).mappings().all()
    return [dict(row) for row in rows]
