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

"""Shared role checks, token issuance, and gradebook synchronization for Attendance."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
import hashlib
from app.core.config import settings
import hmac
import json
import uuid

from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.course.enums import ContextualRole
from app.modules.course.exceptions import CourseForbiddenException
from app.modules.course.public_api import CoursePublicService
from app.modules.identity.dependencies import CurrentUser
from app.modules.system.models import User


async def assert_attendance_role(
    db: AsyncSession,
    course_id: uuid.UUID,
    user: CurrentUser,
    instructor: bool | None,
) -> str:
    try:
        role = await CoursePublicService(db).assert_course_role(
            course_id,
            user.id,
            (
                {ContextualRole.INSTRUCTOR, ContextualRole.TA}
                if instructor is True
                else {ContextualRole.STUDENT}
                if instructor is False
                else {ContextualRole.INSTRUCTOR, ContextualRole.TA, ContextualRole.STUDENT}
            ),
            is_admin=getattr(user.user, "system_role", "USER") == "ADMIN",
        )
    except CourseForbiddenException as exc:
        raise HTTPException(403, "Bạn không có quyền truy cập điểm danh môn học này.") from exc
    return role.value if role else "INSTRUCTOR"


def pin_digest(pin: str) -> str:
    return hmac.new(settings.SECRET_KEY.encode(), pin.encode(), hashlib.sha256).hexdigest()


async def sync_attendance_grade(
    db: AsyncSession,
    course_id: uuid.UUID,
    actor: User | None,
) -> None:
    """Publish a traceable attendance average to a dedicated configured attendance group."""
    policy = (
        await db.execute(text("SELECT * FROM attendance.course_policies WHERE course_id=:c"), {"c": course_id})
    ).mappings().first()
    count_excused = bool(policy["count_excused_as_present"]) if policy is not None else True
    sessions = (
        await db.execute(
            text("SELECT id FROM attendance.sessions WHERE course_id=:c AND status IN ('CLOSED', 'ACTIVE', 'EXPIRED') ORDER BY starts_at"),
            {"c": course_id},
        )
    ).scalars().all()
    if not sessions:
        return
    from app.modules.gradebook.public_api import GradebookPublicService
    from app.modules.gradebook.services.calculation_service import GradebookCalculationService

    gradebook = GradebookPublicService(db)
    column = await gradebook.attendance_column(course_id)
    if column is None:
        return
    rosters = (
        await db.execute(
            text(
                """SELECT user_id FROM course.course_enrollments WHERE course_id=:c
                AND contextual_role='STUDENT' AND enrollment_status='ACTIVE'"""
            ),
            {"c": course_id},
        )
    ).scalars().all()
    calc = GradebookCalculationService(db)
    for student_id in rosters:
        rows = (
            await db.execute(
                text(
                    """SELECT s.id,s.title,s.starts_at,r.status,r.checked_in_at,r.check_in_method
                    FROM attendance.sessions s LEFT JOIN attendance.records r
                      ON r.session_id=s.id AND r.student_id=:u
                    WHERE s.course_id=:c AND s.status IN ('CLOSED', 'ACTIVE', 'EXPIRED') ORDER BY s.starts_at"""
                ),
                {"u": student_id, "c": course_id},
            )
        ).mappings().all()
        earned = sum(
            1
            for row in rows
            if row["status"] in {"PRESENT", "LATE"}
            or (row["status"] == "ABSENT_EXCUSED" and count_excused)
        )
        score = (Decimal(earned) * Decimal("10") / Decimal(len(rows))).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        evidence = {
            "formula": "ROUND_HALF_UP((present+counted_excused)/total_sessions*10,2)",
            "present_or_late_count": sum(1 for row in rows if row["status"] in {"PRESENT", "LATE"}),
            "excused_counted": sum(
                1 for row in rows if row["status"] == "ABSENT_EXCUSED" and count_excused
            ),
            "closed_session_count": len(rows),
            "sessions": [
                {
                    "session_id": str(row["id"]),
                    "title": row["title"],
                    "status": row["status"] or "ABSENT_UNEXCUSED",
                    "checked_in_at": row["checked_in_at"].isoformat() if row["checked_in_at"] else None,
                    "method": row["check_in_method"],
                }
                for row in rows
            ],
        }
        await gradebook.sync_attendance_score(
            course_id=course_id,
            column_id=column,
            user_id=student_id,
            score=score,
            evidence=evidence,
            actor_id=actor.id if actor else None,
        )
        try:
            await calc.recalculate_student(course_id, student_id, triggered_by="ATTENDANCE_SYNC")
        except HTTPException:
            pass
    return


async def issue_generation(db: AsyncSession, session_id: uuid.UUID, rotation: int) -> dict:
    now = datetime.now(timezone.utc)
    row = (
        await db.execute(
            text("SELECT COALESCE(MAX(generation),0) FROM attendance.session_tokens WHERE session_id=:sid"),
            {"sid": session_id},
        )
    ).scalar_one()
    generation = int(row) + 1
    qr_token = hmac.new(
        settings.SECRET_KEY.encode(), f"qr:{session_id}:{generation}".encode(), hashlib.sha256
    ).hexdigest()
    pin_number = (
        int.from_bytes(
            hmac.new(
                settings.SECRET_KEY.encode(), f"pin:{session_id}:{generation}".encode(), hashlib.sha256
            ).digest()[:4],
            "big",
        )
        % 1_000_000
    )
    pin = f"{pin_number:06d}"
    end = now + timedelta(seconds=rotation)
    await db.execute(
        text(
            """INSERT INTO attendance.session_tokens
            (session_id,generation,qr_token_hash,pin_hmac,valid_from,valid_until)
            VALUES (:sid,:gen,:qr,:pin,:start,:end)"""
        ),
        {
            "sid": session_id,
            "gen": generation,
            "qr": hashlib.sha256(qr_token.encode()).hexdigest(),
            "pin": pin_digest(pin),
            "start": now,
            "end": end,
        },
    )
    return {
        "generation": generation,
        "qr_payload": json.dumps({"session_id": str(session_id), "token": qr_token}),
        "pin": pin,
        "valid_from": now,
        "valid_until": end,
    }
