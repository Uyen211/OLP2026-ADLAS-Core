# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Exercise Socratic routes with independent sessions against disposable PostgreSQL."""

import asyncio
import json
import os
import socket
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import pytest
import pytest_asyncio
import uvicorn
from app.core.database import get_db
from app.core.security import create_access_token
from app.modules.examination.models import Quiz, QuizSubmission
from app.modules.learning import router as learning_router
from app.modules.learning.models import SocraticTurn
from app.modules.learning.schemas import SocraticTurnInput
from app.modules.learning.socratic_service import SocraticService
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select, text as sql_text, update
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from test_socratic_dialogue_flow import INIT_SCRIPTS, socratic_database

__all__ = ["socratic_database"]


QUESTION = "Em vận dụng cách lưu trữ tạm thời trong tình huống nào?"
ANSWER = "Em chọn dữ liệu đọc lặp lại để giảm số lần truy xuất."
HINT = "Nếu dữ liệu thay đổi liên tục, em sẽ cân nhắc điều gì khác?"


def auth(user_id):
    token = create_access_token(str(user_id), claims={"type": "access"})
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def socratic_api(socratic_database, tmp_path, monkeypatch):
    connection, dsn, name = socratic_database
    scripts = sorted(INIT_SCRIPTS.glob("0[1-9]-*.sql"))
    assert len(scripts) == 9
    for script in scripts:
        await connection.execute(script.read_text(encoding="utf-8"))

    users = {role: uuid4() for role in ("teacher", "student", "peer", "admin")}
    for role, user_id in users.items():
        await connection.execute(
            """
            INSERT INTO identity.users (id, email, full_name, password_hash, system_role)
            VALUES ($1, $2, $3, 'fixture', $4)
            """,
            user_id,
            f"{role}@example.test",
            role,
            "ADMIN" if role == "admin" else "USER",
        )
    ids = {key: uuid4() for key in ("course", "exam_course", "objective", "module", "material")}
    for course_key in ("course", "exam_course"):
        await connection.execute(
            """
            INSERT INTO course.courses
                (id, course_code, section_code, name, semester, credits,
                 start_date, end_date, status, created_by)
            VALUES ($1, $2, '01', 'Fixture', '2026', 3, '2026-08-01', '2026-12-01', 'PUBLISHED', $3)
            """,
            ids[course_key],
            course_key,
            users["teacher"],
        )
    for role in ("teacher", "student", "peer"):
        await connection.execute(
            """
            INSERT INTO course.course_enrollments
                (course_id, user_id, contextual_role, enrollment_status)
            VALUES ($1, $2, $3, 'ACTIVE')
            """,
            ids["course"],
            users[role],
            "INSTRUCTOR" if role == "teacher" else "STUDENT",
        )
    await connection.execute(
        """
        INSERT INTO course.learning_objectives (id, course_id, code, description)
        VALUES ($1, $2, 'LO1', 'Reason about local versus repeated reads')
        """,
        ids["objective"],
        ids["course"],
    )
    await connection.execute(
        "INSERT INTO learning.modules (id, course_id, title, is_published) VALUES ($1, $2, 'Module', true)",
        ids["module"],
        ids["course"],
    )
    source_file = tmp_path / "chapter.md"
    source_file.write_text("# Bài đọc\nDữ liệu đọc lặp lại có thể được đưa vào bộ đệm.", encoding="utf-8")
    await connection.execute(
        """
        INSERT INTO learning.learning_materials (id, module_id, title, material_type, file_url, is_published)
        VALUES ($1, $2, 'Fixture', 'DOCUMENT', $3, true)
        """,
        ids["material"],
        ids["module"],
        str(source_file),
    )

    url = make_url(dsn).set(drivername="postgresql+asyncpg", database=name)
    engine = create_async_engine(url)
    sessions = async_sessionmaker(engine, expire_on_commit=False, autoflush=False)

    async def isolated_db():
        async with sessions.begin() as session:
            yield session

    async def offline_provider(payload):
        return None

    app = FastAPI()
    app.include_router(learning_router.router)
    monkeypatch.setitem(app.dependency_overrides, get_db, isolated_db)
    monkeypatch.setattr(learning_router, "AsyncSessionLocal", sessions)
    monkeypatch.setattr(SocraticService, "evaluate_feedback", staticmethod(offline_provider))
    prefix = f"/api/v1/courses/{ids['course']}/learning/materials/{ids['material']}/socratic"
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as client:
            yield client, sessions, prefix, ids, users, app
    finally:
        await engine.dispose()


@pytest_asyncio.fixture
async def tcp_client(socratic_api):
    _, _, _, _, _, app = socratic_api
    listener = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        proxy = os.environ.get("SOCRATIC_PROXY_TEST_URL")
        listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        listener.bind(("127.0.0.1", int(os.environ["SOCRATIC_PROXY_TEST_UPSTREAM_PORT"]))
                      if proxy else ("127.0.0.1", 0))
        listener.listen()
        port = listener.getsockname()[1]
        server = uvicorn.Server(uvicorn.Config(app, access_log=False, lifespan="off", log_level="error"))
        task = asyncio.create_task(server.serve(sockets=[listener]))
        try:
            async with asyncio.timeout(5):
                while not server.started:
                    if task.done():
                        await task
                        pytest.fail("The Uvicorn fixture exited before accepting HTTP connections.")
                    await asyncio.sleep(0.01)
            async with AsyncClient(base_url=proxy or f"http://127.0.0.1:{port}", timeout=5, trust_env=False) as client:
                yield client
        finally:
            server.should_exit = True
            await asyncio.wait_for(task, 5)
    finally:
        listener.close()


async def author_and_open(client, prefix, ids, users):
    criteria = [
        {
            "id": "application",
            "label": "Vận dụng",
            "description": "Nêu cách vận dụng phù hợp",
            "hint": "Em thử tìm một ví dụ gần gũi được không?",
        },
        {
            "id": "limits",
            "label": "Giới hạn",
            "description": "Xem xét trường hợp dữ liệu thay đổi",
            "hint": HINT,
        },
    ]
    authored = await client.post(
        f"{prefix}/exercises",
        headers=auth(users["teacher"]),
        json={"section_index": 1, "lo_id": str(ids["objective"]), "question_text": QUESTION, "criteria": criteria},
    )
    assert authored.status_code == 201, authored.text
    exercise_id = authored.json()["id"]
    opened = await client.post(
        f"{prefix}/sessions", headers=auth(users["student"]), json={"exercise_id": exercise_id},
    )
    assert opened.status_code == 200, opened.text
    assert opened.json()["opening_text"] == QUESTION
    return exercise_id, opened.json()


def turn_input(snapshot, *, turn_index=1, answer=ANSWER):
    return {
        "request_id": str(uuid4()),
        "turn_index": turn_index,
        "message": answer,
        "exercise_revision": snapshot["exercise_revision"],
        "source_revision": snapshot["source_revision"],
    }


def parse_events(response):
    assert response.status_code == 200, response.text
    assert response.headers["content-type"].startswith("text/event-stream")
    assert response.headers["x-accel-buffering"] == "no"
    return [
        (lines[0].removeprefix("event: "), json.loads(lines[1].removeprefix("data: ")))
        for block in response.text.strip().split("\n\n")
        if (lines := block.splitlines()) and len(lines) == 2
    ]


@pytest.mark.asyncio
async def test_assigned_socratic_evidence_survives_revision_concurrency_and_retry(socratic_api, monkeypatch):
    client, sessions, prefix, ids, users, _ = socratic_api
    teacher = auth(users["teacher"])
    student = auth(users["student"])
    peer = auth(users["peer"])
    progress = sql_text(
        "SELECT (SELECT count(*) FROM learning.student_material_progress), "
        "(SELECT count(*) FROM learning.student_checkpoint_attempts), "
        "(SELECT count(*) FROM gradebook.grades)"
    )
    async with sessions() as db:
        initial_progress = (await db.execute(progress)).one()
    exercise_id, snapshot = await author_and_open(client, prefix, ids, users)
    exercise_path = f"{prefix}/exercises/{exercise_id}"
    session_path = f"{prefix}/sessions/{snapshot['id']}"
    stream_path = f"{session_path}/stream"
    allowed = await client.get(f"{prefix}/exercises", headers=student)
    assert allowed.status_code == 200
    assert allowed.headers["cache-control"] == "no-store"
    assert "criteria" not in allowed.json()[0]
    assert allowed.json()[0]["submitted"] is False

    changed = await client.patch(exercise_path, headers=teacher, json={"question_text": QUESTION + " Nêu lý do."})
    assert changed.status_code == 200, changed.text
    stale = await client.post(stream_path, headers=student, json=turn_input(snapshot))
    assert stale.status_code == 409

    refreshed = await client.post(
        f"{prefix}/sessions", headers=student, json={"exercise_id": exercise_id},
    )
    assert refreshed.status_code == 200, refreshed.text
    current = refreshed.json()
    assert current["id"] == snapshot["id"]
    assert current["exercise_revision"] > snapshot["exercise_revision"]

    evaluating = asyncio.Event()
    release = asyncio.Event()
    inputs = []

    async def fake_provider(payload):
        inputs.append(payload)
        if len(inputs) == 1:
            evaluating.set()
            await release.wait()
        return {
            "asks_for_solution": False,
            "observations": [
                {
                    "criterion_id": "application",
                    "status": "demonstrated",
                    "evidence": payload["answer"],
                },
                {"criterion_id": "limits", "status": "partial", "evidence": None},
            ],
        }

    monkeypatch.setattr(SocraticService, "evaluate_feedback", staticmethod(fake_provider))
    first_body = turn_input(current)
    first_request = asyncio.create_task(client.post(stream_path, headers=student, json=first_body))
    try:
        await asyncio.wait_for(evaluating.wait(), 5)
        concurrent = await asyncio.wait_for(client.post(stream_path, headers=student, json=first_body), 5)
        assert concurrent.status_code == 409, concurrent.text
        persisted = await client.get(session_path, headers=student)
        assert persisted.status_code == 200
        assert persisted.json()["state"] == "FEEDBACK_PENDING"
        assert persisted.json()["turns"][0]["student_message"] == ANSWER
        assert (await client.get(session_path, headers=peer)).status_code == 404
    finally:
        release.set()
        first_response = await asyncio.wait_for(first_request, 5)

    events = parse_events(first_response)
    assert events[0][0] == "accepted"
    assert events[-1] == (
        "done", {"feedback_status": "ready", "state": "AWAITING_FOLLOW_UP", "can_follow_up": True},
    )
    assert "".join(data["text"] for name, data in events if name == "delta") == HINT
    retry = parse_events(await client.post(stream_path, headers=student, json=first_body))
    assert retry == events
    assert len(inputs) == 1

    second_answer = "Khi dữ liệu thay đổi, em kiểm tra lại nội dung trước khi tái sử dụng."
    second = parse_events(
        await client.post(stream_path, headers=student, json=turn_input(current, turn_index=2, answer=second_answer))
    )
    assert second[-1][1]["state"] == "CLOSED"
    assert len(inputs) == 2
    assert inputs[-1]["previous_answer"] == ANSWER
    closed = (await client.get(session_path, headers=student)).json()
    assert closed["confidence_level"] is None
    for _ in range(2):
        confidence = await client.patch(
            session_path, headers=student,
            json={"action": "set_confidence", "confidence_level": "FAIRLY_CONFIDENT"},
        )
        assert confidence.status_code == 200
        assert confidence.json()["confidence_level"] == "FAIRLY_CONFIDENT"
    conflicting_confidence = await client.patch(
        session_path, headers=student,
        json={"action": "set_confidence", "confidence_level": "VERY_CONFIDENT"},
    )
    assert conflicting_confidence.status_code == 409
    async with sessions() as db:
        assert (await db.execute(progress)).one() == initial_progress

    submitted = await client.get(f"{exercise_path}/submissions", headers=teacher)
    assert submitted.status_code == 200, submitted.text
    evidence = submitted.json()
    assert (evidence["total_submissions"], evidence["active_submissions"], evidence["active_students"]) == (1, 1, 2)
    row = evidence["items"][0]
    assert row["exercise_revision"] == current["exercise_revision"]
    assert [turn["student_message"] for turn in row["turns"]] == [ANSWER, second_answer]
    assert row["turns"][0]["criterion_observations"][0]["quote"] == ANSWER
    assert all("criterion_observations" not in turn for turn in (await client.get(session_path, headers=student)).json()["turns"])
    for forbidden in (peer, auth(users["admin"])):
        assert (await client.get(f"{exercise_path}/submissions", headers=forbidden)).status_code == 403
    assert (await client.patch(exercise_path, headers=teacher, json={"question_text": QUESTION})).status_code == 409


async def start_fixture_exam(sessions, *, course_id, user_id, mode):
    now = datetime.now(UTC)
    async with sessions.begin() as db:
        quiz = Quiz(
            course_id=course_id, title="Fixture", security_mode=mode, is_ai_locked=True,
            available_from=now - timedelta(minutes=10), available_until=now + timedelta(minutes=40),
        )
        db.add(quiz)
        await db.flush()
        attempt = QuizSubmission(quiz_id=quiz.id, user_id=user_id, expires_at=now + timedelta(minutes=30))
        db.add(attempt)
        await db.flush()
        return attempt.id


async def expire_fixture_exam(sessions, attempt_id):
    async with sessions.begin() as db:
        await db.execute(
            update(QuizSubmission).where(QuizSubmission.id == attempt_id).values(
                expires_at=datetime.now(UTC) - timedelta(minutes=6),
            )
        )


@pytest.mark.asyncio
async def test_socratic_feedback_streams_before_provider_completion(socratic_api, tcp_client, monkeypatch):
    api, _, prefix, ids, users, _ = socratic_api
    _, snapshot = await author_and_open(api, prefix, ids, users)
    student = auth(users["student"])
    provider_done = asyncio.Event()

    async def delayed_provider(payload):
        await asyncio.sleep(2)
        provider_done.set()
        return {
            "asks_for_solution": False,
            "observations": [
                {"criterion_id": "application", "status": "demonstrated", "evidence": payload["answer"]},
                {"criterion_id": "limits", "status": "partial", "evidence": None},
            ],
        }

    async def verify(client, repetitions):
        for _ in range(repetitions):
            provider_done.clear()
            path = f"{prefix}/sessions/{snapshot['id']}/stream"
            async with client.stream("POST", path, headers=student, json=turn_input(snapshot)) as response:
                assert response.status_code == 200, await response.aread()
                assert response.headers["content-type"].startswith("text/event-stream")
                lines = response.aiter_lines()
                assert await asyncio.wait_for(anext(lines), 1.5) == "event: accepted"
                assert not provider_done.is_set()
                events = []
                text = []
                async for line in lines:
                    if line.startswith("event: "):
                        events.append(line.removeprefix("event: "))
                    if line.startswith("data: ") and events and events[-1] == "delta":
                        text.append(json.loads(line.removeprefix("data: "))["text"])
                assert events[0] == "delta" and events[-1] == "done"
                assert "".join(text) == HINT
            # Archive to give the next sample its own exercise, submission, and AI call.
            exercise_id = (await api.get(f"{prefix}/exercises", headers=student)).json()[0]["id"]
            archived = await api.post(f"{prefix}/exercises/{exercise_id}/archive", headers=auth(users["teacher"]))
            assert archived.status_code == 200
            _, fresh = await author_and_open(api, prefix, ids, users)
            snapshot.update(fresh)

    monkeypatch.setattr(SocraticService, "evaluate_feedback", staticmethod(delayed_provider))
    proxy_url = os.environ.get("SOCRATIC_PROXY_TEST_URL")
    await verify(tcp_client, 5 if proxy_url else 1)
    if proxy_url:
        async with AsyncClient(base_url=proxy_url, timeout=5, trust_env=False) as proxy_client:
            await verify(proxy_client, 5)


@pytest.mark.asyncio
async def test_student_can_discard_a_selection_without_ai_or_submitting(socratic_api, monkeypatch):
    api, _, prefix, _, users, _ = socratic_api
    student = auth(users["student"])
    provider = asyncio.Event()

    async def unexpected_provider(payload):
        provider.set()

    monkeypatch.setattr(SocraticService, "evaluate_feedback", staticmethod(unexpected_provider))
    selectable = await api.get(f"{prefix}/sections/1/selectable-text", headers=student)
    assert selectable.status_code == 200
    source = selectable.json()["text"]
    assert "Dữ liệu đọc lặp lại" in source
    invalid = await api.post(
        f"{prefix}/sessions", headers=student, json={"section_index": 1, "selected_text": "Văn bản ngoài nguồn."},
    )
    assert invalid.status_code == 422
    first = await api.post(
        f"{prefix}/sessions", headers=student, json={"section_index": 1, "selected_text": "Dữ liệu đọc lặp lại"},
    )
    assert first.status_code == 200
    session_id = first.json()["id"]
    new_selection = {"section_index": 1, "selected_text": "có thể được đưa vào bộ đệm"}
    conflict = await api.post(f"{prefix}/sessions", headers=student, json=new_selection)
    assert conflict.status_code == 409
    assert conflict.json()["detail"]["session_id"] == session_id
    discarded = await api.patch(f"{prefix}/sessions/{session_id}", headers=student, json={"action": "discard"})
    assert discarded.status_code == 200
    assert discarded.json()["state"] == "CLOSED"
    opened = await api.post(f"{prefix}/sessions", headers=student, json=new_selection)
    assert opened.status_code == 200 and opened.json()["id"] != session_id
    assert not provider.is_set()


@pytest.mark.asyncio
async def test_expired_pending_turn_in_hidden_material_cannot_block_another_course(socratic_api):
    api, sessions, prefix, ids, users, _ = socratic_api
    _, snapshot = await author_and_open(api, prefix, ids, users)
    previous_session = UUID(snapshot["id"])
    target_ids = {key: uuid4() for key in ("module", "material", "objective")}
    async with sessions.begin() as db:
        # The accepted transaction is retained even when the client never
        # starts reading the SSE body after committing its submission.
        service = SocraticService(db, ids["course"], ids["material"], users["student"])
        turn_id, should_evaluate = await service.accept_turn(
            previous_session, SocraticTurnInput.model_validate(turn_input(snapshot)),
        )
        assert should_evaluate
        turn = await db.get(SocraticTurn, turn_id)
        turn.feedback_started_at = datetime.now(UTC) - timedelta(seconds=31)
        source = await db.scalar(
            sql_text("UPDATE learning.learning_materials SET is_published=false WHERE id=:mid RETURNING file_url"),
            {"mid": ids["material"]},
        )
        for role in ("teacher", "student"):
            await db.execute(
                sql_text("INSERT INTO course.course_enrollments (course_id,user_id,contextual_role,enrollment_status) "
                         "VALUES (:course,:user,:role,'ACTIVE')"),
                {"course": ids["exam_course"], "user": users[role], "role": "INSTRUCTOR" if role == "teacher" else "STUDENT"},
            )
        await db.execute(
            sql_text("INSERT INTO course.learning_objectives (id,course_id,code,description) "
                     "VALUES (:id,:course,'LO1','Fixture')"),
            {"id": target_ids["objective"], "course": ids["exam_course"]},
        )
        await db.execute(
            sql_text("INSERT INTO learning.modules (id,course_id,title,is_published) VALUES (:id,:course,'Module',true)"),
            {"id": target_ids["module"], "course": ids["exam_course"]},
        )
        await db.execute(
            sql_text("INSERT INTO learning.learning_materials (id,module_id,title,material_type,file_url,is_published) "
                     "VALUES (:id,:module,'Second reading','DOCUMENT',:source,true)"),
            {"id": target_ids["material"], "module": target_ids["module"], "source": source},
        )

    student = auth(users["student"])
    old = await api.post(f"{prefix}/sessions/{previous_session}/recover", headers=student)
    assert old.status_code == 404
    target_prefix = f"/api/v1/courses/{ids['exam_course']}/learning/materials/{target_ids['material']}/socratic"
    _, target = await author_and_open(api, target_prefix, target_ids, users)
    path = f"{target_prefix}/sessions/{target['id']}/stream"
    events = parse_events(await api.post(path, headers=student, json=turn_input(target)))
    assert events[0][0] == "accepted"
    assert events[-1][0] == "done"
    async with sessions() as db:
        old_turn = await db.get(SocraticTurn, turn_id)
        assert old_turn.student_message == ANSWER
        assert old_turn.feedback_status == "unavailable"


@pytest.mark.asyncio
async def test_exam_in_another_course_blocks_socratic_and_stops_feedback_mid_stream(
    socratic_api, tcp_client, monkeypatch,
):
    _, sessions, prefix, ids, users, _ = socratic_api
    client = tcp_client
    _, snapshot = await author_and_open(client, prefix, ids, users)
    session_path = f"{prefix}/sessions/{snapshot['id']}"
    stream_path = f"{session_path}/stream"
    student = auth(users["student"])
    calls = []
    active_exam = await start_fixture_exam(
        sessions, course_id=ids["exam_course"], user_id=users["student"], mode="CONTROLLED",
    )
    await start_fixture_exam(sessions, course_id=ids["course"], user_id=users["student"], mode="PRACTICE")

    assessment_started = asyncio.Event()
    resume_assessment = asyncio.Event()

    async def pause_assessment(payload):
        calls.append(payload)
        assessment_started.set()
        await resume_assessment.wait()

    monkeypatch.setattr(SocraticService, "evaluate_feedback", staticmethod(pause_assessment))
    body = turn_input(snapshot)
    for response in (
        await client.get(session_path, headers=student),
        await client.post(stream_path, headers=student, json=body),
    ):
        assert response.status_code == 403, response.text
        assert response.json()["detail"]["code"] == "E-13"
    assert not calls

    await expire_fixture_exam(sessions, active_exam)
    async with client.stream("POST", stream_path, headers=student, json=body) as response:
        assert response.status_code == 200
        assert response.headers["x-accel-buffering"] == "no"
        lines = response.aiter_lines()
        try:
            # Read the first wire event while the provider cannot return yet.
            assert await asyncio.wait_for(anext(lines), 5) == "event: accepted"
            assert (await asyncio.wait_for(anext(lines), 5)).startswith("data: ")
            await asyncio.wait_for(assessment_started.wait(), 5)
            midstream_exam = await start_fixture_exam(
                sessions, course_id=ids["exam_course"], user_id=users["student"], mode="REMOTE_PROCTORED",
            )
        finally:
            resume_assessment.set()
        remaining = [line async for line in lines if line]
        assert len(remaining) == 2
        assert remaining[0] == "event: error"
        assert json.loads(remaining[1].removeprefix("data: "))["code"] == "E-13"
    assert len(calls) == 1

    async with sessions.begin() as db:
        turn = await db.scalar(select(SocraticTurn).where(SocraticTurn.request_id == UUID(body["request_id"])))
        assert turn.student_message == ANSWER
        turn.feedback_started_at = datetime.now(UTC) - timedelta(seconds=31)
    await expire_fixture_exam(sessions, midstream_exam)
    recovered = await client.post(f"{session_path}/recover", headers=student)
    assert recovered.status_code == 200, recovered.text
    assert recovered.json()["turns"][0]["student_message"] == ANSWER
    assert len(calls) == 1
