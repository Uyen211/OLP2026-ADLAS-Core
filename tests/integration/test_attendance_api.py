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
    await db.execute(text("""INSERT INTO gradebook.gradebook_groups(course_id,group_name,category_scope,weight_percent)
        VALUES (:c,'Chuyên cần','attendance',100)"""),{"c":course})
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
    await db.execute(text("""UPDATE learning.attendance_session_tokens SET valid_from=NOW()-INTERVAL '31 seconds',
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
    edit=await client.patch(f"/api/v1/attendance/sessions/{session['session_id']}/records/{student}",json={"status":"LATE","reason":"Đến lớp sau giờ bắt đầu"})
    assert edit.status_code==200,edit.text
    audit=await db.scalar(text("SELECT COUNT(*) FROM learning.attendance_audit_logs WHERE session_id=:id"),{"id":session["session_id"]})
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
    assert final_row is not None and final_row.category_scores["attendance"]=="10.0" and final_row.total_score_10==10
    exported=await client.get(f"/api/v1/attendance/courses/{course}/export.xlsx")
    assert exported.status_code==200 and exported.headers["content-type"].startswith("application/vnd.openxmlformats-officedocument")
    workbook=load_workbook(BytesIO(exported.content),read_only=True,data_only=False)
    assert workbook.active.cell(2,4).value=="'=2+3"
