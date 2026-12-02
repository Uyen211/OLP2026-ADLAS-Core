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

"""QR/PIN credential rotation, student check-in, and attendance record endpoints."""

from datetime import datetime, timezone
import hashlib
from app.core.config import settings
import hmac
import json
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.attendance.schemas import CheckIn, RecordUpdate
from app.modules.attendance.services.attendance_common import (
    assert_attendance_role,
    issue_generation,
    pin_digest,
    sync_attendance_grade,
)
from app.modules.identity.dependencies import CurrentUser, get_current_user

router = APIRouter()


@router.get("/sessions/{session_id}/credential")
async def rotate_credential(
    session_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    row = (await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id"), {"id": session_id})).mappings().first()
    if row is None:
        raise HTTPException(404, "Không tìm thấy phiên điểm danh.")
    await assert_attendance_role(db, row["course_id"], current, True)
    now = datetime.now(timezone.utc)
    if row["status"] != "ACTIVE" or row["valid_until"] <= now:
        raise HTTPException(409, "Phiên điểm danh đã đóng hoặc hết hiệu lực.")
    latest = (
        await db.execute(
            text("SELECT * FROM attendance.session_tokens WHERE session_id=:id ORDER BY generation DESC LIMIT 1"),
            {"id": session_id},
        )
    ).mappings().first()
    if latest and latest["valid_until"] > now:
        generation = int(latest["generation"])
        qr_token = hmac.new(settings.SECRET_KEY.encode(), f"qr:{session_id}:{generation}".encode(), hashlib.sha256).hexdigest()
        pin_number = (
            int.from_bytes(
                hmac.new(settings.SECRET_KEY.encode(), f"pin:{session_id}:{generation}".encode(), hashlib.sha256).digest()[:4],
                "big",
            )
            % 1_000_000
        )
        credential = {
            "generation": generation,
            "qr_payload": json.dumps({"session_id": str(session_id), "token": qr_token}),
            "pin": f"{pin_number:06d}",
            "valid_from": latest["valid_from"],
            "valid_until": latest["valid_until"],
        }
    else:
        credential = await issue_generation(db, session_id, row["rotation_seconds"])
    await db.commit()
    return {"session_id": session_id, "session_expires_at": row["valid_until"], **credential}


@router.post("/check-in")
async def check_in(
    payload: CheckIn,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    session = (await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id FOR UPDATE"), {"id": payload.session_id})).mappings().first()
    if session is None:
        raise HTTPException(404, "Không tìm thấy phiên điểm danh.")
    await assert_attendance_role(db, session["course_id"], current, False)
    now = datetime.now(timezone.utc)
    if session["status"] != "ACTIVE" or session["valid_until"] <= now or session["starts_at"] > now:
        raise HTTPException(409, "Phiên điểm danh đã đóng hoặc hết hiệu lực.")
    generation = (
        await db.execute(
            text("SELECT * FROM attendance.session_tokens WHERE session_id=:id AND valid_from<=:now AND valid_until>:now ORDER BY generation DESC LIMIT 1"),
            {"id": payload.session_id, "now": now},
        )
    ).mappings().first()
    if generation is None:
        raise HTTPException(410, "Mã điểm danh đã hết hạn.")
    valid = False
    if payload.method == "QR":
        try:
            parsed = json.loads(payload.credential)
            if parsed["session_id"] != str(payload.session_id):
                raise ValueError("wrong session")
            qr_hash = hashlib.sha256(parsed["token"].encode()).hexdigest()
            valid = qr_hash == generation["qr_token_hash"]
            known = (
                await db.execute(
                    text("SELECT valid_until FROM attendance.session_tokens WHERE session_id=:s AND qr_token_hash=:hash"),
                    {"s": payload.session_id, "hash": qr_hash},
                )
            ).scalar_one_or_none()
            if not valid and known is not None and known <= now:
                raise HTTPException(410, "Mã QR điểm danh đã hết hiệu lực.")
        except (ValueError, KeyError, TypeError):
            valid = False
    else:
        digest = pin_digest(payload.credential)
        valid = hmac.compare_digest(digest, generation["pin_hmac"])
        known = (
            await db.execute(
                text("SELECT valid_until FROM attendance.session_tokens WHERE session_id=:s AND pin_hmac=:hash"),
                {"s": payload.session_id, "hash": digest},
            )
        ).scalar_one_or_none()
        if not valid and known is not None and known <= now:
            raise HTTPException(410, "Mã PIN điểm danh đã hết hiệu lực.")
    if not valid:
        raise HTTPException(401, "Mã QR hoặc PIN không đúng.")
    existing = (
        await db.execute(
            text("SELECT id,status FROM attendance.records WHERE session_id=:s AND student_id=:u"),
            {"s": payload.session_id, "u": current.id},
        )
    ).mappings().first()
    if existing:
        return {"record_id": existing["id"], "status": existing["status"], "already_checked_in": True}
    inserted = (
        await db.execute(
            text(
                """INSERT INTO attendance.records
                (session_id,course_id,student_id,status,check_in_method,token_generation,checked_in_at)
                VALUES (:s,:c,:u,'PRESENT',:method,:gen,:now)
                ON CONFLICT (session_id,student_id) DO NOTHING RETURNING id"""
            ),
            {"s": payload.session_id, "c": session["course_id"], "u": current.id, "method": payload.method, "gen": generation["generation"], "now": now},
        )
    ).scalar_one_or_none()
    if inserted is None:
        return {"record_id": None, "status": "PRESENT", "already_checked_in": True}
    await db.execute(
        text(
            """INSERT INTO attendance.audit_logs
            (course_id,session_id,student_id,new_status,source,actor_id,reason)
            VALUES (:c,:s,:u,'PRESENT',:source,:u,'Sinh viên tự điểm danh')"""
        ),
        {"c": session["course_id"], "s": payload.session_id, "u": current.id, "source": payload.method},
    )
    await db.commit()
    return {"status": "PRESENT", "checked_in_at": now, "already_checked_in": False}


@router.post("/sessions/{session_id}/check-ins")
async def session_check_in(
    session_id: uuid.UUID,
    payload: CheckIn,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if payload.session_id != session_id:
        raise HTTPException(422, "session_id không khớp với resource path")
    return await check_in(payload, current, db)


@router.get("/sessions/{session_id}/records")
async def list_records(
    session_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    session = (await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id"), {"id": session_id})).mappings().first()
    if not session:
        raise HTTPException(404, "Không tìm thấy phiên điểm danh.")
    role = await assert_attendance_role(db, session["course_id"], current, None)
    if role == "INSTRUCTOR" or getattr(current.user, "system_role", "USER") == "ADMIN":
        rows = (
            await db.execute(
                text(
                    """SELECT e.user_id,u.full_name,u.email,COALESCE(r.status,'ABSENT_UNEXCUSED') status,
                    r.check_in_method,r.checked_in_at,COALESCE(r.version,0) AS version FROM course.course_enrollments e JOIN identity.users u ON u.id=e.user_id
                    LEFT JOIN attendance.records r ON r.session_id=:s AND r.student_id=e.user_id
                    WHERE e.course_id=:c AND e.contextual_role='STUDENT' AND e.enrollment_status='ACTIVE' ORDER BY u.full_name"""
                ),
                {"s": session_id, "c": session["course_id"]},
            )
        ).mappings().all()
    else:
        rows = (
            await db.execute(
                text(
                    """SELECT e.user_id,u.full_name,u.email,COALESCE(r.status,'ABSENT_UNEXCUSED') status,
                    r.check_in_method,r.checked_in_at,COALESCE(r.version,0) AS version FROM course.course_enrollments e JOIN identity.users u ON u.id=e.user_id
                    LEFT JOIN attendance.records r ON r.session_id=:s AND r.student_id=e.user_id
                    WHERE e.course_id=:c AND e.user_id=:u"""
                ),
                {"s": session_id, "c": session["course_id"], "u": current.id},
            )
        ).mappings().all()
    return [dict(row) for row in rows]


@router.patch("/sessions/{session_id}/records/{student_id}")
async def update_record(
    session_id: uuid.UUID,
    student_id: uuid.UUID,
    payload: RecordUpdate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    session = (await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id"), {"id": session_id})).mappings().first()
    if not session:
        raise HTTPException(404, "Không tìm thấy phiên điểm danh.")
    await assert_attendance_role(db, session["course_id"], current, True)
    enrolled = (
        await db.execute(
            text("SELECT 1 FROM course.course_enrollments WHERE course_id=:c AND user_id=:u AND contextual_role='STUDENT' AND enrollment_status='ACTIVE'"),
            {"c": session["course_id"], "u": student_id},
        )
    ).first()
    if not enrolled:
        raise HTTPException(404, "Sinh viên không thuộc lớp học này.")
    params = {"s": session_id, "c": session["course_id"], "u": student_id, "status": payload.status, "actor": current.id, "expected": payload.expected_version}
    previous = (
        await db.execute(text("SELECT status, version FROM attendance.records WHERE session_id=:s AND student_id=:u FOR UPDATE"), params)
    ).mappings().first()
    if payload.expected_version != (previous["version"] if previous else 0):
        raise HTTPException(409, "Trạng thái điểm danh đã thay đổi. Hãy tải lại danh sách.")
    old = previous["status"] if previous else None
    if previous:
        version = await db.scalar(
            text(
                """UPDATE attendance.records SET status=:status,check_in_method='MANUAL',
                token_generation=NULL,checked_in_at=CASE WHEN CAST(:status AS varchar) IN ('PRESENT','LATE') THEN NOW() END,
                updated_by=:actor,updated_at=NOW(),version=version+1
                WHERE session_id=:s AND student_id=:u AND version=:expected RETURNING version"""
            ),
            params,
        )
    else:
        version = await db.scalar(
            text(
                """INSERT INTO attendance.records (session_id,course_id,student_id,status,check_in_method,checked_in_at,updated_by)
                VALUES (:s,:c,:u,:status,'MANUAL',CASE WHEN CAST(:status AS varchar) IN ('PRESENT','LATE') THEN NOW() END,:actor)
                ON CONFLICT (session_id,student_id) DO NOTHING RETURNING version"""
            ),
            params,
        )
    if version is None:
        raise HTTPException(409, "Trạng thái điểm danh đã thay đổi. Hãy tải lại danh sách.")
    await db.execute(
        text("INSERT INTO attendance.audit_logs (course_id,session_id,student_id,old_status,new_status,source,actor_id,reason) VALUES (:c,:s,:u,:old,:new,'MANUAL',:actor,:reason)"),
        {"c": session["course_id"], "s": session_id, "u": student_id, "old": old, "new": payload.status, "actor": current.id, "reason": payload.reason or "Điều chỉnh bởi giảng viên"},
    )
    await sync_attendance_grade(db, session["course_id"], current.user)
    await db.commit()
    return {"student_id": student_id, "old_status": old, "new_status": payload.status, "version": version}
