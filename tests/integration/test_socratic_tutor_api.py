# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

import asyncio
import os
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from app.modules.examination.models import Quiz, QuizQuestion, QuizSubmission
from app.modules.examination.router import router as exam_router
from app.modules.examination.security_rules import GRACE_PERIOD_MINUTES
from app.modules.learning import tutor, tutor_index_cli
from app.modules.learning.models import MaterialCheckpoint
from sqlalchemy import select, text, update
from test_socratic_dialogue_api import auth, socratic_api, socratic_database, tcp_client
from test_socratic_dialogue_flow import MIGRATIONS_DIR

__all__ = ["socratic_api", "socratic_database", "tcp_client"]


@pytest.mark.asyncio
async def test_tutor_index_source_revocation_and_exam_grace(socratic_api, monkeypatch, tmp_path):
    api, sessions, _, ids, users, app = socratic_api
    app.include_router(tutor.router)
    monkeypatch.setattr(tutor, "AsyncSessionLocal", sessions)
    monkeypatch.setattr(tutor_index_cli, "AsyncSessionLocal", sessions)
    monkeypatch.setenv("UPLOAD_DIR", str(tmp_path))
    monkeypatch.delenv("TUTOR_EXTERNAL_AI", raising=False)
    monkeypatch.delenv("TUTOR_DEMO_QUESTIONS", raising=False)
    monkeypatch.delenv("TUTOR_DEMO_SOURCES", raising=False)
    chapter = tmp_path / "chapter.md"
    chapter.write_text(chapter.read_text(encoding="utf8") + "\n# Mục sau\nTừ khóa zingzang chỉ ở mục sau.", encoding="utf8")
    async with sessions.begin() as db:
        db.add(MaterialCheckpoint(material_id=ids["material"], section_index=1,
                                  question_text="Checkpoint", expected_concept="Bộ đệm", is_blocking=True))
    await tutor_index_cli.run("backfill", ids["course"], embed=False)
    await tutor_index_cli.run("backfill", ids["course"], embed=False)

    async with sessions() as db:
        count = (await db.execute(text("SELECT count(*) FROM learning.document_chunks"))).scalar_one()
        assert count == 2
    path = f"/api/v1/courses/{ids['course']}/learning/tutor"
    headers = auth(users["student"])
    opened = await api.post(f"{path}/open", headers=headers, json={"request_id": str(uuid4())})
    assert opened.status_code == 200, opened.text
    conv = opened.json()["conversation_id"]
    response = await api.post(f"{path}/turns/stream", headers=headers, json={
        "request_id": str(uuid4()), "conversation_id": conv, "question": "Bộ đệm hoạt động thế nào?",
    })
    assert response.status_code == 200, response.text
    assert "event: result" in response.text
    assert str(ids["material"]) in response.text
    inaccessible = await api.post(f"{path}/turns/stream", headers=headers, json={
        "request_id": str(uuid4()), "conversation_id": conv, "question": "zingzang",
        "material_id": str(ids["material"]), "section_index": 2,
    })
    assert "event: result" in inaccessible.text
    assert str(ids["material"]) not in inaccessible.text
    peer = await api.get(f"{path}/conversation", headers=auth(users["peer"]))
    assert peer.json()["turns"] == []

    now = datetime.now(UTC)
    async with sessions.begin() as db:
        await db.execute(text("UPDATE learning.learning_materials SET is_published=false WHERE id=:id"),
                         {"id": ids["material"]})
        quiz = Quiz(course_id=ids["exam_course"], title="Exam", security_mode="CONTROLLED",
                    is_ai_locked=False, available_from=now - timedelta(minutes=60), available_until=now)
        db.add(quiz)
        await db.flush()
        attempt = QuizSubmission(quiz_id=quiz.id, user_id=users["student"],
                                 expires_at=now - timedelta(minutes=1), tutor_security_mode="CONTROLLED")
        db.add(attempt)
        await db.flush()
        attempt_id = attempt.id
    denied = await api.get(f"{path}/conversation", headers=headers)
    assert denied.status_code == 403
    assert "audit_recorded" not in denied.json()["detail"]
    req_id = str(uuid4())
    for _ in range(2):
        denied = await api.post(f"{path}/open", headers=headers, json={"request_id": req_id})
        assert denied.status_code == 403
        assert denied.json()["detail"]["audit_recorded"] is True
    async with sessions.begin() as db:
        events = (await db.execute(select(QuizSubmission.violation_logs).where(
            QuizSubmission.id == attempt_id,
        ))).scalar_one()
        assert len(events) == 1
        await db.execute(update(QuizSubmission).where(QuizSubmission.id == attempt_id).values(
            status="AUTO_GRADED",
        ))
    history = await api.get(f"{path}/conversation", headers=headers)
    assert history.status_code == 200
    assert history.json()["turns"][0]["answer"] is None

@pytest.mark.asyncio
async def test_tutor_drops_answer_when_real_exam_starts_and_ends_mid_turn(socratic_api, monkeypatch, tmp_path):
    api, sessions, _, ids, users, app = socratic_api
    app.include_router(tutor.router)
    app.include_router(exam_router)
    monkeypatch.setattr(tutor, "AsyncSessionLocal", sessions)
    monkeypatch.setattr(tutor_index_cli, "AsyncSessionLocal", sessions)
    monkeypatch.setenv("UPLOAD_DIR", str(tmp_path))
    monkeypatch.setenv("TUTOR_EXTERNAL_AI", "1")
    await tutor_index_cli.index_material(ids["material"], embed=False)
    entered = asyncio.Event()
    release = asyncio.Event()

    async def embedding(*args):
        return None

    async def provider(*args):
        entered.set()
        await release.wait()
        return {"index": 0}

    monkeypatch.setattr(tutor.AIGatewayService, "tutor_embedding", embedding)
    monkeypatch.setattr(tutor.AIGatewayService, "tutor_select_evidence", provider)

    async with sessions.begin() as db:
        await db.execute(text("""
            INSERT INTO course.course_enrollments(course_id,user_id,contextual_role,enrollment_status)
            VALUES (:course,:student,'STUDENT','ACTIVE')
        """), {"course": ids["exam_course"], "student": users["student"]})
        now = datetime.now(UTC)
        quiz = Quiz(course_id=ids["exam_course"], title="Official", security_mode="CONTROLLED",
                    status="PUBLISHED", is_ai_locked=False, time_limit_mins=15,
                    available_from=now-timedelta(minutes=5), available_until=now+timedelta(minutes=40))
        db.add(quiz)
        await db.flush()
        quiz_id = quiz.id
        db.add(QuizQuestion(quiz_id=quiz_id, question_order=1, question_text_snapshot="Fixture?",
                            options_snapshot=[{"id":"1","key":"A","text":"Yes","is_correct":True},
                                              {"id":"2","key":"B","text":"No","is_correct":False}]))
    path = f"/api/v1/courses/{ids['course']}/learning/tutor"
    exam = "/api/v1/examinations"
    headers = auth(users["student"])
    opened = await api.post(f"{path}/open", headers=headers, json={"request_id": str(uuid4())})
    assert opened.status_code == 200
    stream = asyncio.create_task(api.post(f"{path}/turns/stream", headers=headers, json={
        "request_id": str(uuid4()), "conversation_id": opened.json()["conversation_id"],
        "question": "Bộ đệm hoạt động thế nào?",
    }))
    try:
        await asyncio.wait_for(entered.wait(), 5)
        started = await api.post(f"{exam}/quizzes/{quiz_id}/attempts/start", headers=headers, json={})
        assert started.status_code == 200, started.text
        assert started.json()["is_ai_locked"] is True
        assert (await api.get(f"{exam}/ai-lock-status", headers=headers)).json()["is_ai_locked"] is True
        submitted = await api.post(f"{exam}/attempts/{started.json()['submission_id']}/submit",
                                   headers=headers, json={})
        assert submitted.status_code == 200, submitted.text
        assert (await api.get(f"{exam}/ai-lock-status", headers=headers)).json()["is_ai_locked"] is False
    finally:
        release.set()
        response = await asyncio.wait_for(stream, 5)
    assert "event: error" in response.text
    assert "event: result" not in response.text
    history = (await api.get(f"{path}/conversation", headers=headers)).json()
    assert history["turns"][0]["status"] == "interrupted"
    assert history["turns"][0]["answer"] is None

@pytest.mark.asyncio
async def test_legacy_exam_locks_dual_role_until_grace_ends(socratic_api):
    api, sessions, _, ids, users, app = socratic_api
    app.include_router(tutor.router)
    app.include_router(exam_router)
    headers = auth(users["student"])
    path = f"/api/v1/courses/{ids['course']}/learning/tutor"
    lock_status = "/api/v1/examinations/ai-lock-status"
    opened = await api.post(f"{path}/open", headers=headers, json={"request_id": str(uuid4())})
    assert opened.status_code == 200, opened.text
    conversation_id = opened.json()["conversation_id"]
    now = datetime.now(UTC)
    deadline = now - timedelta(minutes=1)
    async with sessions.begin() as db:
        await db.execute(text("""
            INSERT INTO course.course_enrollments(course_id,user_id,contextual_role,enrollment_status)
            VALUES (:course,:actor,'INSTRUCTOR','ACTIVE')
        """), {"course": ids["exam_course"], "actor": users["student"]})
        quiz = Quiz(course_id=ids["course"], title="Legacy CBT", security_mode="CONTROLLED",
                    is_ai_locked=False, available_from=now - timedelta(hours=1), available_until=deadline)
        db.add(quiz)
        await db.flush()
        attempt = QuizSubmission(quiz_id=quiz.id, user_id=users["student"], status="IN_PROGRESS")
        db.add(attempt)
        await db.flush()
        assert attempt.tutor_security_mode is None and attempt.expires_at is None
        attempt_id = attempt.id
        await db.execute(text("UPDATE learning.modules SET course_id=:course WHERE id=:module"),
                         {"course": ids["exam_course"], "module": ids["module"]})

    migration = MIGRATIONS_DIR / "0022_tv2_learning_schema.sql"
    async with sessions.begin() as db:
        connection = await db.connection()
        raw = await connection.get_raw_connection()
        await raw.driver_connection.execute(migration.read_text(encoding="utf-8"))
        attempt = await db.get(QuizSubmission, attempt_id)
        assert attempt.tutor_security_mode == "CONTROLLED"
        assert attempt.expires_at == deadline

    assert (await api.get(lock_status, headers=headers)).json()["is_ai_locked"] is True
    for endpoint in (f"{path}/open", f"{path}/turns/stream"):
        denied = await api.post(endpoint, headers=headers, json={
            "request_id": str(uuid4()), "conversation_id": conversation_id, "question": "Ôn tập thế nào?",
        })
        assert denied.status_code == 403, denied.text
        assert denied.json()["detail"]["code"] == "E-13"
    studio = f"/api/v1/courses/{ids['exam_course']}/learning/materials/{ids['material']}"
    denied = await api.post(f"{studio}/pages/1/suggest-checkpoint", headers=headers, json={})
    assert denied.status_code == 403, denied.text
    assert denied.json()["detail"]["code"] == "E-13"

    async with sessions.begin() as db:
        attempt = await db.get(QuizSubmission, attempt_id)
        attempt.expires_at = now - timedelta(minutes=GRACE_PERIOD_MINUTES + 1)

    assert (await api.get(lock_status, headers=headers)).json()["is_ai_locked"] is False
    reopened = await api.post(f"{path}/open", headers=headers, json={"request_id": str(uuid4())})
    assert reopened.status_code == 200, reopened.text
    assert reopened.json()["conversation_id"] == conversation_id


@pytest.mark.asyncio
@pytest.mark.skipif(not os.environ.get("SOCRATIC_PROXY_TEST_URL"), reason="Requires isolated nginx")
async def test_tutor_accepted_streams_through_nginx_before_provider_returns(socratic_api, tcp_client, monkeypatch, tmp_path):
    _, sessions, _, ids, users, app = socratic_api
    app.include_router(tutor.router)
    monkeypatch.setattr(tutor, "AsyncSessionLocal", sessions)
    monkeypatch.setattr(tutor_index_cli, "AsyncSessionLocal", sessions)
    monkeypatch.setenv("UPLOAD_DIR", str(tmp_path))
    monkeypatch.setenv("TUTOR_EXTERNAL_AI", "1")
    await tutor_index_cli.index_material(ids["material"], embed=False)
    release = asyncio.Event()

    async def embedding(*args):
        return None

    async def provider(*args):
        await release.wait()
        return {"index": 0}

    monkeypatch.setattr(tutor.AIGatewayService, "tutor_embedding", embedding)
    monkeypatch.setattr(tutor.AIGatewayService, "tutor_select_evidence", provider)
    path = f"/api/v1/courses/{ids['course']}/learning/tutor"
    headers = auth(users["student"])
    opened = await tcp_client.post(f"{path}/open", headers=headers, json={"request_id": str(uuid4())})
    assert opened.status_code == 200, opened.text
    async with tcp_client.stream("POST", f"{path}/turns/stream", headers=headers, json={
        "request_id": str(uuid4()), "conversation_id": opened.json()["conversation_id"],
        "question": "Bộ đệm hoạt động thế nào?",
    }) as response:
        assert response.status_code == 200
        lines = response.aiter_lines()
        try:
            assert await asyncio.wait_for(anext(lines), 3) == "event: accepted"
        finally:
            release.set()
        assert "event: result" in [line async for line in lines]
