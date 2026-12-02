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

"""Session lifecycle, QR/PIN check-in, roster, policy, and export endpoints for Attendance."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
import hashlib
import hmac
import json
import uuid

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.modules.attendance.schemas import AttendancePolicyUpdate, CheckIn, RecordUpdate, SessionCreate
from app.modules.attendance.services.attendance_common import (
    assert_attendance_role,
    issue_generation,
    pin_digest,
    sync_attendance_grade,
)
from app.modules.attendance.services.export_service import export_course_csv, export_course_xlsx
from app.modules.identity.dependencies import CurrentUser, get_current_user

router = APIRouter()


@router.post("/courses/{course_id}/sessions", status_code=201)
async def create_session(
    course_id: uuid.UUID,
    payload: SessionCreate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await assert_attendance_role(db, course_id, current, True)
    now = datetime.now(timezone.utc)
    starts = payload.starts_at or now
    until = starts + timedelta(minutes=payload.valid_minutes)
    if starts > now + timedelta(minutes=5):
        status_val = "SCHEDULED"
    elif starts < now - timedelta(minutes=1):
        status_val = "CLOSED"
    else:
        status_val = "ACTIVE"
        until = now + timedelta(minutes=payload.valid_minutes)
    result = await db.execute(
        text(
            """INSERT INTO attendance.sessions
            (course_id,title,status,session_date,scheduled_at,starts_at,valid_until,duration_seconds,rotation_seconds,opened_by,opened_at)
            VALUES (:course,:title,:status,CAST(CAST(:starts AS timestamptz) AT TIME ZONE 'Asia/Ho_Chi_Minh' AS date),:starts,:starts,:until,:duration,:rotation,:actor,NOW()) RETURNING id"""
        ),
        {
            "course": course_id,
            "title": payload.title,
            "status": status_val,
            "starts": starts,
            "until": until,
            "duration": payload.valid_minutes * 60,
            "rotation": payload.rotation_seconds,
            "actor": current.id,
        },
    )
    session_id = result.scalar_one()
    if status_val != "ACTIVE":
        await db.commit()
        return {
            "session_id": session_id,
            "course_id": course_id,
            "title": payload.title,
            "status": status_val,
            "session_expires_at": until,
            "generation": 0,
            "qr_payload": "",
            "pin": "",
            "valid_from": starts,
            "valid_until": until,
        }
    await db.execute(
        text(
            """INSERT INTO attendance.course_policies (course_id,count_excused_as_present,exam_ban_enabled,absence_threshold_percent)
            VALUES (:course,:count_excused_as_present,:exam_ban_enabled,:absence_threshold_percent)
            ON CONFLICT (course_id) DO NOTHING"""
        ),
        {"course": course_id, **AttendancePolicyUpdate().model_dump()},
    )
    credential = await issue_generation(db, session_id, payload.rotation_seconds)
    await db.commit()
    return {
        "session_id": session_id,
        "course_id": course_id,
        "title": payload.title,
        "status": "ACTIVE",
        "session_expires_at": until,
        **credential,
    }


@router.get("/courses/{course_id}/policy")
async def get_policy(
    course_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await assert_attendance_role(db, course_id, current, None)
    row = (
        await db.execute(text("SELECT * FROM attendance.course_policies WHERE course_id=:c"), {"c": course_id})
    ).mappings().first()
    if row is None:
        return {"course_id": course_id, "version": 0, **AttendancePolicyUpdate().model_dump()}
    return dict(row)


@router.put("/courses/{course_id}/policy")
async def update_policy(
    course_id: uuid.UUID,
    payload: AttendancePolicyUpdate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await assert_attendance_role(db, course_id, current, True)
    await db.execute(
        text(
            """INSERT INTO attendance.course_policies
            (course_id,count_excused_as_present,exam_ban_enabled,absence_threshold_percent,updated_by)
            VALUES (:c,:excused,:ban,:threshold,:actor) ON CONFLICT (course_id) DO UPDATE SET
            count_excused_as_present=EXCLUDED.count_excused_as_present,exam_ban_enabled=EXCLUDED.exam_ban_enabled,
            absence_threshold_percent=EXCLUDED.absence_threshold_percent,updated_by=EXCLUDED.updated_by,
            version=attendance.course_policies.version+1,updated_at=NOW()"""
        ),
        {
            "c": course_id,
            "excused": payload.count_excused_as_present,
            "ban": payload.exam_ban_enabled,
            "threshold": payload.absence_threshold_percent,
            "actor": current.id,
        },
    )
    await db.commit()
    return await get_policy(course_id, current, db)


@router.get("/courses/{course_id}/exam-eligibility/{student_id}")
async def exam_eligibility(
    course_id: uuid.UUID,
    student_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    role = await assert_attendance_role(db, course_id, current, None)
    if role == "STUDENT" and student_id != current.id:
        raise HTTPException(403, "Sinh viên chỉ được xem điều kiện của chính mình.")
    policy = (
        await db.execute(text("SELECT * FROM attendance.course_policies WHERE course_id=:c"), {"c": course_id})
    ).mappings().first()
    if policy is None:
        policy = {"exam_ban_enabled": False, "absence_threshold_percent": Decimal("20"), "count_excused_as_present": False, "version": 0}
    stats = (
        await db.execute(
            text(
                """
                SELECT COUNT(*) FILTER (WHERE s.status='CLOSED') AS total,
                       COUNT(*) FILTER (WHERE s.status='CLOSED' AND
                         (r.status IN ('PRESENT','LATE') OR
                          (r.status='ABSENT_EXCUSED' AND :count_excused))) AS attended
                FROM attendance.sessions s LEFT JOIN attendance.records r
                  ON r.session_id=s.id AND r.student_id=:student
                WHERE s.course_id=:course
                """
            ),
            {"course": course_id, "student": student_id, "count_excused": policy["count_excused_as_present"]},
        )
    ).mappings().one()
    total, attended = int(stats["total"] or 0), int(stats["attended"] or 0)
    absence = Decimal("0") if total == 0 else (Decimal(total - attended) * Decimal("100") / Decimal(total)).quantize(Decimal("0.01"))
    return {
        "course_id": course_id,
        "student_id": student_id,
        "policy_version": policy.get("version", 0),
        "enforcement_enabled": bool(policy["exam_ban_enabled"]),
        "absence_threshold_percent": policy["absence_threshold_percent"],
        "closed_sessions": total,
        "attended_sessions": attended,
        "absence_percent": absence,
        "eligible": (not policy["exam_ban_enabled"]) or absence <= Decimal(str(policy["absence_threshold_percent"])),
    }


@router.get("/courses/{course_id}/sessions")
async def list_sessions(
    course_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    role = await assert_attendance_role(db, course_id, current, None)
    rows = (
        await db.execute(
            text(
                """SELECT s.id,s.title,
                CASE WHEN s.status='ACTIVE' AND s.valid_until <= NOW() THEN 'EXPIRED' ELSE s.status END AS status,
                s.starts_at,s.valid_until,
                (SELECT COUNT(*) FROM attendance.records r WHERE r.session_id=s.id AND r.status IN ('PRESENT','LATE')) AS present_count,
                (SELECT COUNT(*) FROM course.course_enrollments e WHERE e.course_id=s.course_id AND e.contextual_role='STUDENT' AND e.enrollment_status='ACTIVE') AS student_count,
                (SELECT COUNT(*) FROM attendance.records r WHERE r.session_id=s.id AND r.status='LATE') AS late_count,
                (SELECT COUNT(*) FROM attendance.records r WHERE r.session_id=s.id AND r.status='ABSENT_EXCUSED') AS excused_count,
                (SELECT COUNT(*) FROM attendance.records r WHERE r.session_id=s.id AND r.status='ABSENT_UNEXCUSED') AS unexcused_count,
                (SELECT r.status FROM attendance.records r WHERE r.session_id=s.id AND r.student_id=:actor) AS my_status
                FROM attendance.sessions s WHERE s.course_id=:course ORDER BY s.starts_at DESC"""
            ),
            {"course": course_id, "actor": current.id},
        )
    ).mappings().all()
    return [
        dict(row)
        if role != "STUDENT"
        else {**dict(row), "present_count": None, "student_count": None, "late_count": None, "excused_count": None, "unexcused_count": None}
        for row in rows
    ]


@router.post("/sessions/{session_id}/close")
async def close_session(session_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    session = (await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id"), {"id": session_id})).mappings().first()
    if not session:
        raise HTTPException(404, "Không tìm thấy phiên điểm danh.")
    await assert_attendance_role(db, session["course_id"], current, True)
    await db.execute(text("UPDATE attendance.sessions SET status='CLOSED',closed_at=NOW(),updated_at=NOW() WHERE id=:id"), {"id": session_id})
    await sync_attendance_grade(db, session["course_id"], current.user)
    await db.commit()
    return {"session_id": session_id, "status": "CLOSED"}


@router.post("/sessions/{session_id}/reopen")
async def reopen_session(session_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    session = (await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id FOR UPDATE"), {"id": session_id})).mappings().first()
    if not session:
        raise HTTPException(404, "Không tìm thấy phiên điểm danh.")
    await assert_attendance_role(db, session["course_id"], current, True)
    if session["status"] not in {"CLOSED", "EXPIRED"}:
        raise HTTPException(409, "Chỉ có thể mở lại phiên đã đóng hoặc hết hạn.")
    now = datetime.now(timezone.utc)
    await db.execute(
        text("UPDATE attendance.sessions SET status='ACTIVE', opened_at=COALESCE(opened_at,:now), closed_at=NULL, valid_until=:until, version=version+1, updated_at=:now WHERE id=:id"),
        {"id": session_id, "now": now, "until": now + timedelta(minutes=5)},
    )
    credential = await issue_generation(db, session_id, int(session["rotation_seconds"]))
    await db.execute(
        text("INSERT INTO attendance.audit_logs (course_id,session_id,actor_id,action,source,note,new_status) VALUES (:c,:s,:a,'SESSION_REOPENED','INSTRUCTOR','Phiên được mở lại','ACTIVE')"),
        {"c": session["course_id"], "s": session_id, "a": current.id},
    )
    await db.commit()
    return {"session_id": session_id, "status": "ACTIVE", **credential}


@router.post("/sessions/{session_id}/void")
async def void_session(session_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    session = (await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id FOR UPDATE"), {"id": session_id})).mappings().first()
    if not session:
        raise HTTPException(404, "Không tìm thấy phiên điểm danh.")
    await assert_attendance_role(db, session["course_id"], current, True)
    if session["status"] == "VOIDED":
        return {"session_id": session_id, "status": "VOIDED", "already_voided": True}
    await db.execute(text("UPDATE attendance.sessions SET status='VOIDED',voided_at=NOW(),updated_at=NOW(),version=version+1 WHERE id=:id"), {"id": session_id})
    await db.execute(
        text("INSERT INTO attendance.audit_logs (course_id,session_id,actor_id,action,source,note,new_status) VALUES (:c,:s,:a,'SESSION_VOIDED','INSTRUCTOR','Phiên bị hủy','VOIDED')"),
        {"c": session["course_id"], "s": session_id, "a": current.id},
    )
    await db.commit()
    return {"session_id": session_id, "status": "VOIDED"}


@router.get("/courses/{course_id}/export.xlsx")
async def export_course(course_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await assert_attendance_role(db, course_id, current, True)
    content = await export_course_xlsx(db, course_id)
    return Response(
        content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename=attendance-{course_id}.xlsx"},
    )


@router.get("/courses/{course_id}/export.csv")
async def export_course_csv_endpoint(course_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await assert_attendance_role(db, course_id, current, True)
    content = await export_course_csv(db, course_id)
    return Response(
        content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f"attachment; filename=attendance-{course_id}.csv"},
    )
