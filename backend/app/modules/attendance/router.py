# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""QR/PIN attendance API with course authorization and audit history."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import hmac
import io
import json
import secrets
import uuid

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.modules.course.enums import ContextualRole
from app.modules.course.exceptions import CourseForbiddenException
from app.modules.course.public_api import CoursePublicService
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.system.models import User

router = APIRouter(prefix="/api/v1/attendance", tags=["Attendance"])
STATUSES = {"PRESENT", "LATE", "ABSENT_EXCUSED", "ABSENT_UNEXCUSED"}


class SessionCreate(BaseModel):
    title: str = Field(min_length=2, max_length=150)
    starts_at: datetime | None = None
    valid_minutes: int = Field(default=5, ge=1, le=1440)
    rotation_seconds: int = Field(default=30, ge=10, le=300)


class CheckIn(BaseModel):
    session_id: uuid.UUID
    method: str = Field(pattern="^(QR|PIN)$")
    credential: str = Field(min_length=4, max_length=512)


class RecordUpdate(BaseModel):
    expected_version: int = Field(ge=0)
    status: str = Field(pattern="^(PRESENT|LATE|ABSENT_EXCUSED|ABSENT_UNEXCUSED)$")
    reason: str | None = Field(default=None, max_length=500)


class LeaveRequestCreate(BaseModel):
    reason: str = Field(min_length=3, max_length=1000)
    evidence_object_key: str | None = Field(default=None, max_length=500)


class AttendancePolicyUpdate(BaseModel):
    count_excused_as_present: bool = True
    # Advisory by default; enforcement is an explicit instructor decision.
    exam_ban_enabled: bool = False
    absence_threshold_percent: Decimal = Field(default=Decimal("20"), ge=0, le=100)


async def _role(db: AsyncSession, course_id: uuid.UUID, user: CurrentUser, instructor: bool | None) -> str:
    try:
        role = await CoursePublicService(db).assert_course_role(
            course_id, user.id,
            ({ContextualRole.INSTRUCTOR, ContextualRole.TA} if instructor is True else
             {ContextualRole.STUDENT} if instructor is False else
             {ContextualRole.INSTRUCTOR, ContextualRole.TA, ContextualRole.STUDENT}),
            is_admin=getattr(user.user, "system_role", "USER") == "ADMIN",
        )
    except CourseForbiddenException as exc:
        raise HTTPException(403, "Bạn không có quyền truy cập điểm danh môn học này.") from exc
    return role.value if role else "INSTRUCTOR"


def _pin_digest(pin: str) -> str:
    return hmac.new(settings.SECRET_KEY.encode(), pin.encode(), hashlib.sha256).hexdigest()


async def _sync_attendance_grade(db: AsyncSession, course_id: uuid.UUID, actor: User | None) -> None:
    """Publish a traceable attendance average to a dedicated configured attendance group."""
    policy=(await db.execute(text("SELECT * FROM attendance.course_policies WHERE course_id=:c"),{"c":course_id})).mappings().first()
    if policy is None: return
    sessions=(await db.execute(text("SELECT id FROM attendance.sessions WHERE course_id=:c AND status='CLOSED' ORDER BY starts_at"),{"c":course_id})).scalars().all()
    if not sessions: return
    from app.modules.gradebook.public_api import GradebookPublicService
    gradebook = GradebookPublicService(db)
    column = await gradebook.attendance_column(course_id)
    if column is None:
        return
    rosters=(await db.execute(text("""SELECT user_id FROM course.course_enrollments WHERE course_id=:c
        AND contextual_role='STUDENT' AND enrollment_status='ACTIVE'"""),{"c":course_id})).scalars().all()
    for student_id in rosters:
        rows=(await db.execute(text("""SELECT s.id,s.title,s.starts_at,r.status,r.checked_in_at,r.check_in_method
            FROM attendance.sessions s LEFT JOIN attendance.records r
              ON r.session_id=s.id AND r.student_id=:u
            WHERE s.course_id=:c AND s.status='CLOSED' ORDER BY s.starts_at"""),{"u":student_id,"c":course_id})).mappings().all()
        earned=sum(1 for row in rows if row["status"] in {"PRESENT","LATE"} or
                   (row["status"]=="ABSENT_EXCUSED" and policy["count_excused_as_present"]))
        score=(Decimal(earned)*Decimal("10")/Decimal(len(rows))).quantize(Decimal("0.1"),rounding=ROUND_HALF_UP)
        evidence={"formula":"ROUND_HALF_UP((present+counted_excused)/closed_sessions*10,1)",
                  "present_or_late_count":sum(1 for row in rows if row["status"] in {"PRESENT","LATE"}),
                  "excused_counted":sum(1 for row in rows if row["status"]=="ABSENT_EXCUSED" and policy["count_excused_as_present"]),
                  "closed_session_count":len(rows),"sessions":[{"session_id":str(row["id"]),"title":row["title"],
                      "status":row["status"] or "ABSENT_UNEXCUSED","checked_in_at":row["checked_in_at"].isoformat() if row["checked_in_at"] else None,
                      "method":row["check_in_method"]} for row in rows]}
        await gradebook.sync_attendance_score(
            course_id=course_id, column_id=column, user_id=student_id,
            score=score, evidence=evidence, actor_id=actor.id if actor else None,
        )
    if actor is not None:
        from app.modules.gradebook.service import GradebookService
        try:
            await GradebookService(db).recalculate(course_id,actor)
        except HTTPException:
            # Attendance history remains usable while the instructor is still configuring Gradebook.
            pass


async def _issue_generation(db: AsyncSession, session_id: uuid.UUID, rotation: int):
    now = datetime.now(timezone.utc)
    row = (await db.execute(text("""SELECT COALESCE(MAX(generation),0) FROM attendance.session_tokens
        WHERE session_id=:sid"""), {"sid": session_id})).scalar_one()
    generation = int(row) + 1
    qr_token = hmac.new(settings.SECRET_KEY.encode(), f"qr:{session_id}:{generation}".encode(), hashlib.sha256).hexdigest()
    pin_number = int.from_bytes(hmac.new(settings.SECRET_KEY.encode(), f"pin:{session_id}:{generation}".encode(), hashlib.sha256).digest()[:4], "big") % 1_000_000
    pin = f"{pin_number:06d}"
    end = now + timedelta(seconds=rotation)
    await db.execute(text("""INSERT INTO attendance.session_tokens
        (session_id,generation,qr_token_hash,pin_hmac,valid_from,valid_until)
        VALUES (:sid,:gen,:qr,:pin,:start,:end)"""),
        {"sid":session_id,"gen":generation,"qr":hashlib.sha256(qr_token.encode()).hexdigest(),
         "pin":_pin_digest(pin),"start":now,"end":end})
    return {"generation":generation,"qr_payload":json.dumps({"session_id":str(session_id),"token":qr_token}),
            "pin":pin,"valid_from":now,"valid_until":end}


@router.post("/courses/{course_id}/sessions", status_code=201)
async def create_session(course_id: uuid.UUID, payload: SessionCreate, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await _role(db, course_id, current, True)
    now = datetime.now(timezone.utc)
    starts = payload.starts_at or now
    if starts > now + timedelta(minutes=5):
        result = await db.execute(text("""INSERT INTO attendance.sessions
            (course_id,title,status,session_date,scheduled_at,starts_at,valid_until,duration_seconds,rotation_seconds,opened_by,opened_at)
            VALUES (:course,:title,'SCHEDULED',CAST(CAST(:starts AS timestamptz) AT TIME ZONE 'Asia/Ho_Chi_Minh' AS date),:starts,:starts,:until,:duration,:rotation,:actor,NOW()) RETURNING id"""),
            {"course":course_id,"title":payload.title,"starts":starts,
             "until":starts+timedelta(minutes=payload.valid_minutes),"duration":payload.valid_minutes*60,
             "rotation":payload.rotation_seconds,"actor":current.id})
        session_id = result.scalar_one()
        await db.commit()
        return {"session_id":session_id,"course_id":course_id,"title":payload.title,"status":"SCHEDULED",
                "session_expires_at":starts+timedelta(minutes=payload.valid_minutes),
                "generation":0,"qr_payload":"","pin":"","valid_from":starts,"valid_until":starts+timedelta(minutes=payload.valid_minutes)}
    elif starts < now - timedelta(minutes=1):
        result = await db.execute(text("""INSERT INTO attendance.sessions
            (course_id,title,status,session_date,scheduled_at,starts_at,valid_until,duration_seconds,rotation_seconds,opened_by,opened_at)
            VALUES (:course,:title,'CLOSED',CAST(CAST(:starts AS timestamptz) AT TIME ZONE 'Asia/Ho_Chi_Minh' AS date),:starts,:starts,:until,:duration,:rotation,:actor,NOW()) RETURNING id"""),
            {"course":course_id,"title":payload.title,"starts":starts,
             "until":starts+timedelta(minutes=payload.valid_minutes),"duration":payload.valid_minutes*60,
             "rotation":payload.rotation_seconds,"actor":current.id})
        session_id = result.scalar_one()
        await db.commit()
        return {"session_id":session_id,"course_id":course_id,"title":payload.title,"status":"CLOSED",
                "session_expires_at":starts+timedelta(minutes=payload.valid_minutes),
                "generation":0,"qr_payload":"","pin":"","valid_from":starts,"valid_until":starts+timedelta(minutes=payload.valid_minutes)}
    result = await db.execute(text("""INSERT INTO attendance.sessions
        (course_id,title,status,session_date,scheduled_at,starts_at,valid_until,duration_seconds,rotation_seconds,opened_by,opened_at)
        VALUES (:course,:title,'ACTIVE',CAST(CAST(:starts AS timestamptz) AT TIME ZONE 'Asia/Ho_Chi_Minh' AS date),:starts,:starts,:until,:duration,:rotation,:actor,NOW()) RETURNING id"""),
        {"course":course_id,"title":payload.title,"starts":starts,
         "until":now+timedelta(minutes=payload.valid_minutes),"duration":payload.valid_minutes*60,
         "rotation":payload.rotation_seconds,"actor":current.id})
    session_id = result.scalar_one()
    await db.execute(text("""
        INSERT INTO attendance.course_policies (course_id,count_excused_as_present,exam_ban_enabled,absence_threshold_percent)
        VALUES (:course,:count_excused_as_present,:exam_ban_enabled,:absence_threshold_percent)
        ON CONFLICT (course_id) DO NOTHING
    """), {"course": course_id, **AttendancePolicyUpdate().model_dump()})
    credential = await _issue_generation(db, session_id, payload.rotation_seconds)
    await db.commit()
    return {"session_id":session_id,"course_id":course_id,"title":payload.title,"status":"ACTIVE",
            "session_expires_at":now+timedelta(minutes=payload.valid_minutes),**credential}


@router.get("/courses/{course_id}/policy")
async def get_policy(course_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await _role(db,course_id,current,None)
    row=(await db.execute(text("SELECT * FROM attendance.course_policies WHERE course_id=:c"),{"c":course_id})).mappings().first()
    if row is None:
        return {"course_id": course_id, "version": 0, **AttendancePolicyUpdate().model_dump()}
    return dict(row)


@router.put("/courses/{course_id}/policy")
async def update_policy(course_id: uuid.UUID, payload: AttendancePolicyUpdate, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await _role(db,course_id,current,True)
    await db.execute(text("""INSERT INTO attendance.course_policies
        (course_id,count_excused_as_present,exam_ban_enabled,absence_threshold_percent,updated_by)
        VALUES (:c,:excused,:ban,:threshold,:actor) ON CONFLICT (course_id) DO UPDATE SET
        count_excused_as_present=EXCLUDED.count_excused_as_present,exam_ban_enabled=EXCLUDED.exam_ban_enabled,
        absence_threshold_percent=EXCLUDED.absence_threshold_percent,updated_by=EXCLUDED.updated_by,
        version=attendance.course_policies.version+1,updated_at=NOW()"""),
        {"c":course_id,"excused":payload.count_excused_as_present,"ban":payload.exam_ban_enabled,
         "threshold":payload.absence_threshold_percent,"actor":current.id})
    await db.commit()
    return await get_policy(course_id,current,db)


@router.get("/courses/{course_id}/exam-eligibility/{student_id}")
async def exam_eligibility(course_id: uuid.UUID, student_id: uuid.UUID,
                            current: CurrentUser = Depends(get_current_user),
                            db: AsyncSession = Depends(get_db)):
    """Return auditable attendance evidence; no denial occurs in this read API."""
    role = await _role(db, course_id, current, None)
    if role == "STUDENT" and student_id != current.id:
        raise HTTPException(403, "Sinh viên chỉ được xem điều kiện của chính mình.")
    policy = (await db.execute(text("SELECT * FROM attendance.course_policies WHERE course_id=:c"), {"c": course_id})).mappings().first()
    if policy is None:
        policy = {"exam_ban_enabled": False, "absence_threshold_percent": Decimal("20"), "count_excused_as_present": False, "version": 0}
    stats = (await db.execute(text("""
        SELECT COUNT(*) FILTER (WHERE s.status='CLOSED') AS total,
               COUNT(*) FILTER (WHERE s.status='CLOSED' AND
                 (r.status IN ('PRESENT','LATE') OR
                  (r.status='ABSENT_EXCUSED' AND :count_excused))) AS attended
        FROM attendance.sessions s LEFT JOIN attendance.records r
          ON r.session_id=s.id AND r.student_id=:student
        WHERE s.course_id=:course
    """), {"course": course_id, "student": student_id, "count_excused": policy["count_excused_as_present"]})).mappings().one()
    total, attended = int(stats["total"] or 0), int(stats["attended"] or 0)
    absence = Decimal("0") if total == 0 else (Decimal(total-attended) * Decimal("100") / Decimal(total)).quantize(Decimal("0.01"))
    return {"course_id": course_id, "student_id": student_id, "policy_version": policy.get("version", 0),
            "enforcement_enabled": bool(policy["exam_ban_enabled"]), "absence_threshold_percent": policy["absence_threshold_percent"],
            "closed_sessions": total, "attended_sessions": attended, "absence_percent": absence,
            "eligible": (not policy["exam_ban_enabled"]) or absence <= Decimal(str(policy["absence_threshold_percent"]))}


@router.get("/sessions/{session_id}/credential")
async def rotate_credential(session_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    row = (await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id"), {"id":session_id})).mappings().first()
    if row is None: raise HTTPException(404,"Không tìm thấy phiên điểm danh.")
    await _role(db,row["course_id"],current,True)
    now=datetime.now(timezone.utc)
    if row["status"]!="ACTIVE" or row["valid_until"] <= now: raise HTTPException(409,"Phiên điểm danh đã đóng hoặc hết hiệu lực.")
    latest=(await db.execute(text("SELECT * FROM attendance.session_tokens WHERE session_id=:id ORDER BY generation DESC LIMIT 1"),{"id":session_id})).mappings().first()
    if latest and latest["valid_until"]>now:
        generation=int(latest["generation"])
        qr_token=hmac.new(settings.SECRET_KEY.encode(),f"qr:{session_id}:{generation}".encode(),hashlib.sha256).hexdigest()
        pin_number=int.from_bytes(hmac.new(settings.SECRET_KEY.encode(),f"pin:{session_id}:{generation}".encode(),hashlib.sha256).digest()[:4],"big")%1_000_000
        credential={"generation":generation,"qr_payload":json.dumps({"session_id":str(session_id),"token":qr_token}),
                    "pin":f"{pin_number:06d}","valid_from":latest["valid_from"],"valid_until":latest["valid_until"]}
    else:
        credential=await _issue_generation(db,session_id,row["rotation_seconds"])
    await db.commit()
    return {"session_id":session_id,"session_expires_at":row["valid_until"],**credential}


@router.post("/check-in")
async def check_in(payload: CheckIn, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    session=(await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id FOR UPDATE"),{"id":payload.session_id})).mappings().first()
    if session is None: raise HTTPException(404,"Không tìm thấy phiên điểm danh.")
    await _role(db,session["course_id"],current,False)
    now=datetime.now(timezone.utc)
    if session["status"]!="ACTIVE" or session["valid_until"]<=now or session["starts_at"]>now:
        raise HTTPException(409,"Phiên điểm danh đã đóng hoặc hết hiệu lực.")
    generation=(await db.execute(text("""SELECT * FROM attendance.session_tokens WHERE session_id=:id
        AND valid_from<=:now AND valid_until>:now ORDER BY generation DESC LIMIT 1"""),{"id":payload.session_id,"now":now})).mappings().first()
    if generation is None: raise HTTPException(410,"Mã điểm danh đã hết hạn.")
    valid=False
    if payload.method=="QR":
        try:
            parsed=json.loads(payload.credential)
            if parsed["session_id"]!=str(payload.session_id): raise ValueError("wrong session")
            qr_hash=hashlib.sha256(parsed["token"].encode()).hexdigest()
            valid=qr_hash==generation["qr_token_hash"]
            known=(await db.execute(text("SELECT valid_until FROM attendance.session_tokens WHERE session_id=:s AND qr_token_hash=:hash"),
                                    {"s":payload.session_id,"hash":qr_hash})).scalar_one_or_none()
            if not valid and known is not None and known<=now: raise HTTPException(410,"Mã QR điểm danh đã hết hiệu lực.")
        except (ValueError,KeyError,TypeError): valid=False
    else:
        pin_digest=_pin_digest(payload.credential)
        valid=hmac.compare_digest(pin_digest,generation["pin_hmac"])
        known=(await db.execute(text("SELECT valid_until FROM attendance.session_tokens WHERE session_id=:s AND pin_hmac=:hash"),
                                {"s":payload.session_id,"hash":pin_digest})).scalar_one_or_none()
        if not valid and known is not None and known<=now: raise HTTPException(410,"Mã PIN điểm danh đã hết hiệu lực.")
    if not valid: raise HTTPException(401,"Mã QR hoặc PIN không đúng.")
    existing=(await db.execute(text("SELECT id,status FROM attendance.records WHERE session_id=:s AND student_id=:u"),{"s":payload.session_id,"u":current.id})).mappings().first()
    if existing: return {"record_id":existing["id"],"status":existing["status"],"already_checked_in":True}
    inserted=(await db.execute(text("""INSERT INTO attendance.records
        (session_id,course_id,student_id,status,check_in_method,token_generation,checked_in_at)
        VALUES (:s,:c,:u,'PRESENT',:method,:gen,:now)
        ON CONFLICT (session_id,student_id) DO NOTHING RETURNING id"""),
        {"s":payload.session_id,"c":session["course_id"],"u":current.id,"method":payload.method,"gen":generation["generation"],"now":now})
        ).scalar_one_or_none()
    if inserted is None:
        return {"record_id":existing["id"] if existing else None,"status":"PRESENT","already_checked_in":True}
    await db.execute(text("""INSERT INTO attendance.audit_logs
        (course_id,session_id,student_id,new_status,source,actor_id,reason)
        VALUES (:c,:s,:u,'PRESENT',:source,:u,'Sinh viên tự điểm danh')"""),
        {"c":session["course_id"],"s":payload.session_id,"u":current.id,"source":payload.method})
    await db.commit()
    return {"status":"PRESENT","checked_in_at":now,"already_checked_in":False}


@router.post("/sessions/{session_id}/check-ins")
async def session_check_in(session_id: uuid.UUID, payload: CheckIn,
                           current: CurrentUser = Depends(get_current_user),
                           db: AsyncSession = Depends(get_db)):
    """Design-contract resource-scoped alias for self-service check-in."""
    if payload.session_id != session_id:
        raise HTTPException(422, "session_id không khớp với resource path")
    return await check_in(payload, current, db)


@router.get("/courses/{course_id}/sessions")
async def list_sessions(course_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    role=await _role(db,course_id,current,None)
    rows=(await db.execute(text("""SELECT s.id,s.title,s.status,s.starts_at,s.valid_until,
        (SELECT COUNT(*) FROM attendance.records r WHERE r.session_id=s.id AND r.status IN ('PRESENT','LATE')) AS present_count,
        (SELECT COUNT(*) FROM course.course_enrollments e WHERE e.course_id=s.course_id AND e.contextual_role='STUDENT' AND e.enrollment_status='ACTIVE') AS student_count,
        (SELECT COUNT(*) FROM attendance.records r WHERE r.session_id=s.id AND r.status='LATE') AS late_count,
        (SELECT COUNT(*) FROM attendance.records r WHERE r.session_id=s.id AND r.status='ABSENT_EXCUSED') AS excused_count,
        (SELECT COUNT(*) FROM attendance.records r WHERE r.session_id=s.id AND r.status='ABSENT_UNEXCUSED') AS unexcused_count,
        (SELECT r.status FROM attendance.records r WHERE r.session_id=s.id AND r.student_id=:actor) AS my_status
        FROM attendance.sessions s WHERE s.course_id=:course ORDER BY s.starts_at DESC"""),{"course":course_id,"actor":current.id})).mappings().all()
    return [dict(row) if role!="STUDENT" else {**dict(row),"present_count":None,"student_count":None,
            "late_count":None,"excused_count":None,"unexcused_count":None} for row in rows]


@router.get("/sessions/{session_id}/records")
async def list_records(session_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    session=(await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id"),{"id":session_id})).mappings().first()
    if not session: raise HTTPException(404,"Không tìm thấy phiên điểm danh.")
    role=await _role(db,session["course_id"],current,None)
    if role=="INSTRUCTOR" or getattr(current.user,"system_role","USER")=="ADMIN":
        rows=(await db.execute(text("""SELECT e.user_id,u.full_name,u.email,COALESCE(r.status,'ABSENT_UNEXCUSED') status,
            r.check_in_method,r.checked_in_at,COALESCE(r.version,0) AS version FROM course.course_enrollments e JOIN identity.users u ON u.id=e.user_id
            LEFT JOIN attendance.records r ON r.session_id=:s AND r.student_id=e.user_id
            WHERE e.course_id=:c AND e.contextual_role='STUDENT' AND e.enrollment_status='ACTIVE' ORDER BY u.full_name"""),{"s":session_id,"c":session["course_id"]})).mappings().all()
    else:
        rows=(await db.execute(text("""SELECT e.user_id,u.full_name,u.email,COALESCE(r.status,'ABSENT_UNEXCUSED') status,
            r.check_in_method,r.checked_in_at,COALESCE(r.version,0) AS version FROM course.course_enrollments e JOIN identity.users u ON u.id=e.user_id
            LEFT JOIN attendance.records r ON r.session_id=:s AND r.student_id=e.user_id
            WHERE e.course_id=:c AND e.user_id=:u"""),{"s":session_id,"c":session["course_id"],"u":current.id})).mappings().all()
    return [dict(row) for row in rows]


@router.patch("/sessions/{session_id}/records/{student_id}")
async def update_record(session_id: uuid.UUID, student_id: uuid.UUID, payload: RecordUpdate, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    session=(await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id"),{"id":session_id})).mappings().first()
    if not session: raise HTTPException(404,"Không tìm thấy phiên điểm danh.")
    await _role(db,session["course_id"],current,True)
    enrolled=(await db.execute(text("""SELECT 1 FROM course.course_enrollments WHERE course_id=:c AND user_id=:u
        AND contextual_role='STUDENT' AND enrollment_status='ACTIVE'"""),{"c":session["course_id"],"u":student_id})).first()
    if not enrolled: raise HTTPException(404,"Sinh viên không thuộc lớp học này.")
    params = {"s": session_id, "c": session["course_id"], "u": student_id,
              "status": payload.status, "actor": current.id, "expected": payload.expected_version}
    previous = (await db.execute(text("""
        SELECT status, version FROM attendance.records
        WHERE session_id=:s AND student_id=:u FOR UPDATE
    """), params)).mappings().first()
    if payload.expected_version != (previous["version"] if previous else 0):
        raise HTTPException(409, "Trạng thái điểm danh đã thay đổi. Hãy tải lại danh sách.")
    old = previous["status"] if previous else None
    if previous:
        version = await db.scalar(text("""
            UPDATE attendance.records SET status=:status,check_in_method='MANUAL',
                token_generation=NULL,checked_in_at=CASE WHEN CAST(:status AS varchar) IN ('PRESENT','LATE') THEN NOW() END,
                updated_by=:actor,updated_at=NOW(),version=version+1
            WHERE session_id=:s AND student_id=:u AND version=:expected RETURNING version
        """), params)
    else:
        version = await db.scalar(text("""
            INSERT INTO attendance.records
                (session_id,course_id,student_id,status,check_in_method,checked_in_at,updated_by)
            VALUES (:s,:c,:u,:status,'MANUAL',CASE WHEN CAST(:status AS varchar) IN ('PRESENT','LATE') THEN NOW() END,:actor)
            ON CONFLICT (session_id,student_id) DO NOTHING RETURNING version
        """), params)
    if version is None:
        raise HTTPException(409, "Trạng thái điểm danh đã thay đổi. Hãy tải lại danh sách.")
    await db.execute(text("""INSERT INTO attendance.audit_logs
        (course_id,session_id,student_id,old_status,new_status,source,actor_id,reason)
        VALUES (:c,:s,:u,:old,:new,'MANUAL',:actor,:reason)"""),
        {"c":session["course_id"],"s":session_id,"u":student_id,"old":old,"new":payload.status,"actor":current.id,"reason":payload.reason or "Điều chỉnh bởi giảng viên"})
    await _sync_attendance_grade(db,session["course_id"],current.user)
    await db.commit()
    return {"student_id":student_id,"old_status":old,"new_status":payload.status,"version":version}


@router.post("/sessions/{session_id}/close")
async def close_session(session_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    session=(await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id"),{"id":session_id})).mappings().first()
    if not session: raise HTTPException(404,"Không tìm thấy phiên điểm danh.")
    await _role(db,session["course_id"],current,True)
    await db.execute(text("UPDATE attendance.sessions SET status='CLOSED',closed_at=NOW(),updated_at=NOW() WHERE id=:id"),{"id":session_id})
    await _sync_attendance_grade(db,session["course_id"],current.user)
    await db.commit()
    return {"session_id":session_id,"status":"CLOSED"}


@router.post("/sessions/{session_id}/reopen")
async def reopen_session(session_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    session = (await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id FOR UPDATE"), {"id": session_id})).mappings().first()
    if not session:
        raise HTTPException(404, "Không tìm thấy phiên điểm danh.")
    await _role(db, session["course_id"], current, True)
    if session["status"] not in {"CLOSED", "EXPIRED"}:
        raise HTTPException(409, "Chỉ có thể mở lại phiên đã đóng hoặc hết hạn.")
    now = datetime.now(timezone.utc)
    await db.execute(text("""UPDATE attendance.sessions
        SET status='ACTIVE', opened_at=COALESCE(opened_at,:now), closed_at=NULL,
            valid_until=:until, version=version+1, updated_at=:now WHERE id=:id"""),
        {"id": session_id, "now": now, "until": now + timedelta(minutes=5)})
    credential = await _issue_generation(db, session_id, int(session["rotation_seconds"]))
    await db.execute(text("""INSERT INTO attendance.audit_logs
        (course_id,session_id,actor_id,action,source,note,new_status)
        VALUES (:c,:s,:a,'SESSION_REOPENED','INSTRUCTOR','Phiên được mở lại','ACTIVE')"""),
        {"c": session["course_id"], "s": session_id, "a": current.id})
    await db.commit()
    return {"session_id": session_id, "status": "ACTIVE", **credential}


@router.post("/sessions/{session_id}/void")
async def void_session(session_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    session = (await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id FOR UPDATE"), {"id": session_id})).mappings().first()
    if not session:
        raise HTTPException(404, "Không tìm thấy phiên điểm danh.")
    await _role(db, session["course_id"], current, True)
    if session["status"] == "VOIDED":
        return {"session_id": session_id, "status": "VOIDED", "already_voided": True}
    await db.execute(text("UPDATE attendance.sessions SET status='VOIDED',voided_at=NOW(),updated_at=NOW(),version=version+1 WHERE id=:id"), {"id": session_id})
    await db.execute(text("""INSERT INTO attendance.audit_logs
        (course_id,session_id,actor_id,action,source,note,new_status)
        VALUES (:c,:s,:a,'SESSION_VOIDED','INSTRUCTOR','Phiên bị hủy','VOIDED')"""),
        {"c": session["course_id"], "s": session_id, "a": current.id})
    await db.commit()
    return {"session_id": session_id, "status": "VOIDED"}


@router.post("/sessions/{session_id}/leave-requests", status_code=201)
async def create_leave_request(session_id: uuid.UUID, payload: LeaveRequestCreate,
                               current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    session = (await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id"), {"id": session_id})).mappings().first()
    if not session:
        raise HTTPException(404, "Không tìm thấy phiên điểm danh.")
    await _role(db, session["course_id"], current, False)
    result = await db.execute(text("""INSERT INTO attendance.leave_requests
        (session_id,student_id,reason,evidence_object_key,status)
        VALUES (:s,:u,:reason,:evidence,'PENDING')
        ON CONFLICT (session_id,student_id) WHERE status IN ('PENDING','APPROVED')
        DO UPDATE SET reason=EXCLUDED.reason,evidence_object_key=EXCLUDED.evidence_object_key,updated_at=NOW()
        RETURNING id,session_id,student_id,reason,evidence_object_key,status,created_at,updated_at"""),
        {"s": session_id, "u": current.id, "reason": payload.reason, "evidence": payload.evidence_object_key})
    row = result.mappings().one()
    await db.execute(text("""INSERT INTO attendance.audit_logs
        (course_id,session_id,student_id,actor_id,action,source,note)
        VALUES (:c,:s,:u,:u,'LEAVE_REQUESTED','STUDENT',:note)"""),
        {"c": session["course_id"], "s": session_id, "u": current.id, "note": payload.reason})
    await db.commit()
    return dict(row)


@router.patch("/sessions/{session_id}/leave-requests/{student_id}")
async def review_leave_request(session_id: uuid.UUID, student_id: uuid.UUID, status: str = "APPROVED", note: str | None = None,
                               current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    session = (await db.execute(text("SELECT * FROM attendance.sessions WHERE id=:id"), {"id": session_id})).mappings().first()
    if not session:
        raise HTTPException(404, "Không tìm thấy phiên điểm danh.")
    await _role(db, session["course_id"], current, True)
    if status not in {"APPROVED", "REJECTED", "CANCELLED"}:
        raise HTTPException(422, "Trạng thái đơn không hợp lệ.")
    result = await db.execute(text("""UPDATE attendance.leave_requests
        SET status=:status,reviewed_by=:actor,review_note=:note,updated_at=NOW()
        WHERE session_id=:s AND student_id=:u AND status='PENDING'
        RETURNING id,session_id,student_id,reason,evidence_object_key,status,reviewed_by,review_note,updated_at"""),
        {"status": status, "actor": current.id, "note": note, "s": session_id, "u": student_id})
    row = result.mappings().first()
    if not row:
        raise HTTPException(404, "Không tìm thấy đơn xin phép đang chờ.")
    await db.execute(text("""INSERT INTO attendance.audit_logs
        (course_id,session_id,student_id,actor_id,action,source,note,new_status)
        VALUES (:c,:s,:u,:a,'LEAVE_REVIEWED','INSTRUCTOR',:note,:status)"""),
        {"c": session["course_id"], "s": session_id, "u": student_id, "a": current.id, "note": note, "status": status})
    if status == "APPROVED":
        await db.execute(text("""INSERT INTO attendance.records
            (session_id,course_id,student_id,status,check_in_method,updated_by)
            VALUES (:s,:c,:u,'ABSENT_EXCUSED','MANUAL',:a)
            ON CONFLICT (session_id,student_id) DO UPDATE SET status='ABSENT_EXCUSED',updated_by=:a,updated_at=NOW(),version=attendance.records.version+1"""),
            {"s": session_id, "c": session["course_id"], "u": student_id, "a": current.id})
    await db.commit()
    return dict(row)


@router.get("/sessions/{session_id}/leave-requests")
async def list_leave_requests(session_id: uuid.UUID,
                              current: CurrentUser = Depends(get_current_user),
                              db: AsyncSession = Depends(get_db)):
    """List leave workflow records for a session, scoped by course role."""
    session = (await db.execute(text("SELECT course_id FROM attendance.sessions WHERE id=:id"), {"id": session_id})).mappings().first()
    if not session:
        raise HTTPException(404, "Không tìm thấy phiên điểm danh.")
    role = await _role(db, session["course_id"], current, None)
    params = {"s": session_id}
    where = ""
    if role == "STUDENT":
        where = " AND student_id=:u"
        params["u"] = current.id
    rows = (await db.execute(text(f"SELECT * FROM attendance.leave_requests WHERE session_id=:s{where} ORDER BY created_at DESC"), params)).mappings().all()
    return [dict(row) for row in rows]


@router.get("/courses/{course_id}/leave-requests")
async def list_course_leave_requests(course_id: uuid.UUID,
                                     current: CurrentUser = Depends(get_current_user),
                                     db: AsyncSession = Depends(get_db)):
    """List leave requests across all sessions in a course for instructor/student review."""
    role = await _role(db, course_id, current, None)
    params = {"c": course_id}
    where = ""
    if role == "STUDENT":
        where = " AND lr.student_id=:u"
        params["u"] = current.id
    rows = (await db.execute(text(f"""
        SELECT lr.id, lr.session_id, lr.student_id, lr.reason, lr.evidence_object_key,
               lr.status, lr.reviewed_by, lr.review_note, lr.created_at, lr.updated_at,
               s.title AS session_title, s.starts_at AS session_starts_at,
               u.full_name AS student_name, u.user_code AS student_code, u.email AS student_email
        FROM attendance.leave_requests lr
        JOIN attendance.sessions s ON s.id = lr.session_id
        JOIN identity.users u ON u.id = lr.student_id
        WHERE s.course_id = :c {where}
        ORDER BY lr.created_at DESC
    """), params)).mappings().all()
    return [dict(row) for row in rows]


@router.get("/courses/{course_id}/export.xlsx")
async def export_course(course_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await _role(db,course_id,current,True)
    from openpyxl import Workbook
    from openpyxl.utils import get_column_letter
    rows=(await db.execute(text("""SELECT s.title,s.starts_at,u.user_code,u.full_name,COALESCE(r.status,'ABSENT_UNEXCUSED') status,
        r.check_in_method,r.checked_in_at FROM attendance.sessions s JOIN course.course_enrollments e ON e.course_id=s.course_id
        JOIN identity.users u ON u.id=e.user_id LEFT JOIN attendance.records r ON r.session_id=s.id AND r.student_id=e.user_id
        WHERE s.course_id=:c AND e.contextual_role='STUDENT' AND e.enrollment_status='ACTIVE' ORDER BY s.starts_at,u.full_name"""),{"c":course_id})).all()
    workbook=Workbook(); sheet=workbook.active; sheet.title="Attendance"
    sheet.append(["Phiên","Thời gian (UTC)","Mã SV","Sinh viên","Trạng thái","Cách điểm danh","Thời điểm (UTC)"])
    for row in rows:
        normalized=[value.astimezone(timezone.utc).replace(tzinfo=None) if isinstance(value,datetime) and value.tzinfo else value for value in row]
        safe=[("'"+str(value) if isinstance(value,str) and value.startswith(("=","+","-","@")) else value) for value in normalized]
        sheet.append(safe)
    for col in sheet.columns:
        sheet.column_dimensions[get_column_letter(col[0].column)].width=min(34,max(14,max(len(str(cell.value or "")) for cell in col)+2))
    output=io.BytesIO(); workbook.save(output)
    return Response(output.getvalue(),media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition":f"attachment; filename=attendance-{course_id}.xlsx"})
