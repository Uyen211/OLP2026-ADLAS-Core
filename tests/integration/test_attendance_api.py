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

"""PostgreSQL API coverage for rotating QR/PIN attendance and privacy."""

from contextvars import ContextVar
import os
import uuid
from io import BytesIO

from httpx import ASGITransport, AsyncClient
import pytest
import pytest_asyncio
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from openpyxl import load_workbook

from app.core.database import get_db
from app.main import app
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.system.models import User


@pytest_asyncio.fixture
async def attendance_client():
    url=os.environ.get("DATABASE_URL")
    if not url: pytest.skip("DATABASE_URL is required")
    if url.startswith("postgresql://"): url=url.replace("postgresql://","postgresql+asyncpg://",1)
    engine=create_async_engine(url,pool_pre_ping=True)
    connection=await engine.connect(); transaction=await connection.begin()
    session=AsyncSession(bind=connection,expire_on_commit=False,join_transaction_mode="create_savepoint")
    active=[]
    async def db_override():
        yield session
        await session.flush()
    async def user_override(): return CurrentUser(user=active[0],token="attendance-test")
    saved=app.dependency_overrides.copy()
    app.dependency_overrides[get_db]=db_override; app.dependency_overrides[get_current_user]=user_override
    async with AsyncClient(transport=ASGITransport(app=app),base_url="http://testserver") as client:
        try: yield client,session,active
        finally:
            app.dependency_overrides.clear(); app.dependency_overrides.update(saved)
            await session.close(); await transaction.rollback(); await connection.close(); await engine.dispose()


@pytest.mark.asyncio
async def test_qr_checkin_is_idempotent_and_teacher_edits_are_audited(attendance_client):
    client,db,active=attendance_client
    course,instructor,student=uuid.uuid4(),uuid.uuid4(),uuid.uuid4()
    suffix=course.hex[:10]
    for uid,role in ((instructor,"ADMIN"),(student,"USER")):
        await db.execute(text("""INSERT INTO identity.users(id,email,full_name,password_hash,system_role)
            VALUES (:id,:email,:name,'test-only',:role)"""),{"id":uid,"email":f"att-{uid.hex}@test.local","name":"=2+3" if uid==student else role,"role":role})
    await db.execute(text("""INSERT INTO course.courses
        (id,course_code,section_code,name,semester,credits,start_date,end_date,created_by,status)
        VALUES (:id,'ATTTEST',:section,'Attendance test','2026-1',3,CURRENT_DATE,CURRENT_DATE+10,:actor,'PUBLISHED')"""),
        {"id":course,"section":suffix,"actor":instructor})
    await db.execute(text("""INSERT INTO course.course_enrollments(course_id,user_id,contextual_role)
        VALUES (:c,:i,'INSTRUCTOR'),(:c,:s,'STUDENT')"""),{"c":course,"i":instructor,"s":student})
    await db.execute(text("""UPDATE gradebook.course_gradebook_categories
        SET weight_percent=CASE category_key WHEN 'attendance' THEN 100 ELSE 0 END WHERE course_id=:c"""),{"c":course})
    await db.execute(text("""INSERT INTO gradebook.gradebook_groups(course_id,group_name,category_scope,category_key,weight_percent)
        VALUES (:c,'Chuyên cần','attendance','attendance',100)"""),{"c":course})
    active.append(User(id=instructor,email=f"att-{instructor.hex}@test.local",full_name="INSTRUCTOR",password_hash="x",system_role="ADMIN"))
    created=await client.post(f"/api/v1/attendance/courses/{course}/sessions",json={"title":"Lecture 1","rotation_seconds":30})
    assert created.status_code==201,created.text
    session=created.json()
    assert session["rotation_seconds"] if "rotation_seconds" in session else session["generation"]==1
    teacher_sessions=await client.get(f"/api/v1/attendance/courses/{course}/sessions")
    assert teacher_sessions.status_code==200 and teacher_sessions.json()[0]["student_count"]==1
    policy=await client.get(f"/api/v1/attendance/courses/{course}/policy")
    assert policy.status_code==200 and policy.json()["count_excused_as_present"] is True
    active[0]=User(id=student,email=f"att-{student.hex}@test.local",full_name="STUDENT",password_hash="x",system_role="USER")
    rejected=await client.post("/api/v1/attendance/check-in",json={"session_id":str(session["session_id"]),"method":"PIN","credential":"invalid-pin"})
    assert rejected.status_code==401
    checkin=await client.post("/api/v1/attendance/check-in",json={"session_id":str(session["session_id"]),"method":"QR","credential":session["qr_payload"]})
    assert checkin.status_code==200,checkin.text
    student_sessions=await client.get(f"/api/v1/attendance/courses/{course}/sessions")
    assert student_sessions.status_code==200 and student_sessions.json()[0]["my_status"]=="PRESENT"
    assert student_sessions.json()[0]["student_count"] is None
    again=await client.post("/api/v1/attendance/check-in",json={"session_id":str(session["session_id"]),"method":"QR","credential":session["qr_payload"]})
    assert again.status_code==200 and again.json()["already_checked_in"] is True
    await db.execute(text("""UPDATE attendance.session_tokens SET valid_from=NOW()-INTERVAL '31 seconds',
        valid_until=NOW()-INTERVAL '1 second' WHERE session_id=:s"""),{"s":session["session_id"]})
    active[0]=User(id=instructor,email=f"att-{instructor.hex}@test.local",full_name="INSTRUCTOR",password_hash="x",system_role="ADMIN")
    rotated=await client.get(f"/api/v1/attendance/sessions/{session['session_id']}/credential")
    assert rotated.status_code==200 and rotated.json()["generation"]==2
    active[0]=User(id=student,email=f"att-{student.hex}@test.local",full_name="STUDENT",password_hash="x",system_role="USER")
    expired=await client.post("/api/v1/attendance/check-in",json={"session_id":str(session["session_id"]),"method":"QR","credential":session["qr_payload"]})
    assert expired.status_code==410
    fresh=await client.post("/api/v1/attendance/check-in",json={"session_id":str(session["session_id"]),"method":"QR","credential":rotated.json()["qr_payload"]})
    assert fresh.status_code==200 and fresh.json()["already_checked_in"] is True
    active[0]=User(id=instructor,email=f"att-{instructor.hex}@test.local",full_name="INSTRUCTOR",password_hash="x",system_role="ADMIN")
    edit=await client.patch(f"/api/v1/attendance/sessions/{session['session_id']}/records/{student}",json={"status":"LATE","reason":"Đến lớp sau giờ bắt đầu","expected_version":1})
    assert edit.status_code==200,edit.text
    assert edit.json()["version"] == 2
    stale = await client.patch(
        f"/api/v1/attendance/sessions/{session['session_id']}/records/{student}",
        json={"status": "PRESENT", "expected_version": 1},
    )
    assert stale.status_code == 409, stale.text
    audit=await db.scalar(text("SELECT COUNT(*) FROM attendance.audit_logs WHERE session_id=:id"),{"id":session["session_id"]})
    assert audit==2
    closed=await client.post(f"/api/v1/attendance/sessions/{session['session_id']}/close")
    assert closed.status_code==200,closed.text
    grade=await db.execute(text("""SELECT g.official_score,g.rubric_scores FROM gradebook.grades g
        JOIN gradebook.gradebook_columns c ON c.id=g.column_id WHERE g.user_id=:student AND c.item_type='ATTENDANCE'"""),{"student":student})
    grade_row=grade.first()
    assert grade_row is not None and grade_row.official_score==10
    assert grade_row.rubric_scores["closed_session_count"]==1
    assert grade_row.rubric_scores["sessions"][0]["status"]=="LATE"
    final_grade=await db.execute(text("SELECT category_scores,total_score_10 FROM gradebook.course_final_grades WHERE course_id=:c AND user_id=:s"),{"c":course,"s":student})
    final_row=final_grade.first()
    from decimal import Decimal
    assert final_row is not None and Decimal(str(final_row.category_scores["attendance"])) == Decimal("10.00") and final_row.total_score_10==10
    exported=await client.get(f"/api/v1/attendance/courses/{course}/export.xlsx")
    assert exported.status_code==200 and exported.headers["content-type"].startswith("application/vnd.openxmlformats-officedocument")
    workbook=load_workbook(BytesIO(exported.content),read_only=True,data_only=False)
    assert workbook.active.cell(2,4).value=="'=2+3"


    # Exercise grade import against the migrated batch/row schema.
    group_id = await db.scalar(text("""
        SELECT id FROM gradebook.gradebook_groups WHERE course_id=:course
    """), {"course": course})
    column_id = await db.scalar(text("""
        INSERT INTO gradebook.gradebook_columns (course_id,group_id,item_type,title,max_points)
        VALUES (:course,:group,'MANUAL','Import test',10) RETURNING id
    """), {"course": course, "group": group_id})
    import_payload = {"template_version": "1", "template_hash": "a" * 64,
                      "upload_digest_sha256": "b" * 64,
                      "rows": [{"user_id": str(student), "column_id": str(column_id), "score": "7.50"}]}
    preview = await client.post(f"/api/v1/gradebook/courses/{course}/imports/preview", json=import_payload)
    assert preview.status_code == 201 and preview.json()["can_commit"], preview.text
    batch_id = preview.json()["batch_id"]
    commit_url = f"/api/v1/gradebook/imports/{batch_id}/commit"
    committed = await client.post(commit_url)
    assert committed.status_code == 200 and committed.json()["status"] == "COMMITTED", committed.text
    retry = await client.post(commit_url)
    assert retry.status_code == 200, retry.text
    imported = (await db.execute(text("""
        SELECT g.official_score,g.source_type,g.version,r.status
        FROM gradebook.grade_import_rows r JOIN gradebook.grades g ON g.id=r.committed_grade_id
        WHERE r.batch_id=:batch
    """), {"batch": uuid.UUID(batch_id)})).one()
    assert imported == (7.5, "IMPORT", 1, "COMMITTED")

    # The LO endpoint must reject students and IDs from outside the selected course.
    lo = await client.post(f"/api/v1/courses/{course}/learning-objectives",
                           json={"code": "LO1", "description": "Mô tả chuẩn đầu ra", "bloom_level": "APPLY"})
    assert lo.status_code == 201, lo.text
    mapping_url = f"/api/v1/courses/{course}/learning-objectives/{lo.json()['id']}/mappings"
    active[0] = User(id=student, email="student@test.local", full_name="STUDENT", password_hash="x", system_role="USER")
    denied = await client.put(mapping_url, json={})
    assert denied.status_code == 403, denied.text
    active[0] = User(id=instructor, email="instructor@test.local", full_name="INSTRUCTOR", password_hash="x", system_role="ADMIN")
    invalid = await client.put(mapping_url, json={"question_ids": [str(uuid.uuid4())]})
    assert invalid.status_code == 422, invalid.text
    accepted = await client.put(mapping_url, json={})
    assert accepted.status_code == 200, accepted.text
