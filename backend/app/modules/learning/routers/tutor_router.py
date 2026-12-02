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

"""FastAPI router for course-scoped AI Socratic Tutor."""

import json
import os
import re
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import AsyncSessionLocal, get_db
from app.core.exceptions import ADLASException
from app.modules.ai_gateway.service import AIGatewayService
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.learning.services.tutor_service import (
    _NO_CACHE,
    Tutor,
    TutorContext,
    TutorQuestion,
    frame,
    guidance,
    requested_review,
    review_guidance,
)

CurrentActor = Annotated[CurrentUser, Depends(get_current_user)]
Session = Annotated[AsyncSession, Depends(get_db)]

router = APIRouter(prefix="/api/v1/courses/{course_id}/learning/tutor", tags=["Socratic Tutor"])


@router.post("/open")
async def open_tutor(course_id: UUID, data: TutorContext, response: Response, current: CurrentActor, db: Session):
    tutor = Tutor(db, course_id, current.user.id)
    await tutor.authorize()
    await tutor.exam.reject_tutor_access(tutor.user_id, "open", data.request_id)
    await tutor.guard()
    response.headers.update(_NO_CACHE)
    return await tutor.snapshot(create=True, context=data)


@router.get("/conversation")
async def read_tutor(course_id: UUID, response: Response, current: CurrentActor, db: Session):
    tutor = Tutor(db, course_id, current.user.id)
    await tutor.guard()
    response.headers.update(_NO_CACHE)
    snapshot = await tutor.snapshot()
    await tutor.guard()
    return snapshot


@router.delete("/conversation", status_code=204)
async def delete_tutor(course_id: UUID, current: CurrentActor, db: Session):
    tutor = Tutor(db, course_id, current.user.id)
    await tutor.exam.lock_tutor_actor(tutor.user_id)
    await tutor.guard()
    await tutor.execute("DELETE FROM learning.tutor_conversations WHERE user_id=:user AND course_id=:course")
    return Response(status_code=204, headers=_NO_CACHE)


@router.post("/turns/stream")
async def send_tutor(course_id: UUID, data: TutorQuestion, current: CurrentActor, db: Session):
    question = data.question.strip()
    if not question:
        raise ADLASException("E-TUTOR-INPUT", "Nhập câu hỏi trước khi gửi.", 422)
    tutor = Tutor(db, course_id, current.user.id)
    await tutor.authorize()
    await tutor.exam.reject_tutor_access(tutor.user_id, "send", data.request_id)
    await tutor.guard()
    conv = await tutor.conversation()
    if not conv or conv["id"] != data.conversation_id:
        raise ADLASException("E-TUTOR-CONFLICT", "Hội thoại đã thay đổi.", 409)
    keys = {"id": conv["id"], "request": data.request_id}
    existing = (
        await tutor.execute(
            "SELECT question FROM learning.tutor_turns WHERE conversation_id=:id AND request_id=:request",
            **keys,
        )
    ).scalar_one_or_none()
    if existing is not None and existing != question:
        raise ADLASException("E-TUTOR-CONFLICT", "Mã yêu cầu đã được dùng.", 409)
    if existing is None:
        await tutor.execute(
            """
            UPDATE learning.tutor_turns SET status='interrupted'
            WHERE status='pending' AND created_at < now() - interval '30 sec'
              AND conversation_id IN (SELECT id FROM learning.tutor_conversations WHERE user_id=:user)
            """
        )
        available = (
            await tutor.execute(
                """
                SELECT EXISTS(SELECT 1 FROM learning.tutor_turns t JOIN learning.tutor_conversations c
                ON c.id=t.conversation_id WHERE c.user_id=:user AND t.status='pending' AND c.expires_at > now())
                """
            )
        ).scalar_one()
        if available:
            raise ADLASException("E-TUTOR-CONFLICT", "Đang xử lý một lượt hỏi.", 409)
        count = (
            await tutor.execute(
                """
                SELECT count(*) FROM learning.tutor_requests WHERE user_id=:user
                  AND created_at >= now() - interval '15 min'
                """
            )
        ).scalar_one()
        if count >= 20:
            raise ADLASException("E-TUTOR-QUOTA", "Bạn đã đạt giới hạn câu hỏi. Hãy thử lại sau.", 429)
        fresh = await tutor.execute(
            """
            INSERT INTO learning.tutor_requests(user_id, request_id) VALUES (:user,:request)
            ON CONFLICT DO NOTHING RETURNING request_id
            """,
            **keys,
        )
        if fresh.scalar_one_or_none() is None:
            raise ADLASException("E-TUTOR-CONFLICT", "Mã yêu cầu đã được dùng.", 409)
        await tutor.execute(
            """
            INSERT INTO learning.tutor_turns(conversation_id, request_id, question, status)
            VALUES (:id,:request,:question,'pending')
            """,
            **keys,
            question=question,
        )
    epoch = await tutor.exam.tutor_epoch(tutor.user_id)
    await db.commit()

    async def stream():
        from app.modules.learning import tutor as _facade

        yield frame("accepted", {"request_id": str(data.request_id)})
        try:
            if existing is None:
                async with _facade.AsyncSessionLocal() as work:
                    worker = Tutor(work, course_id, tutor.user_id)
                    await worker.check_epoch(epoch)
                    prior = (
                        await worker.execute(
                            """
                            SELECT question FROM learning.tutor_turns WHERE conversation_id=:id
                            AND request_id<>:request ORDER BY created_at DESC LIMIT 2
                            """,
                            **keys,
                        )
                    ).scalars().all()
                    follow_up = re.search(
                        r"(đoạn này|ví dụ trên|ý vừa rồi|chỗ đó|nói thêm|tại sao vậy)",
                        question.casefold(),
                    )
                    query = " ".join([question, *prior]) if follow_up else question
                    gateway = _facade.AIGatewayService()
                    use_provider = os.environ.get("TUTOR_EXTERNAL_AI") == "1"
                    demo_questions = os.environ.get("TUTOR_DEMO_QUESTIONS")
                    demo_sources = os.environ.get("TUTOR_DEMO_SOURCES")
                    demo_restricted = demo_questions is not None or demo_sources is not None
                    if demo_restricted:
                        approved_sources = set(json.loads(demo_sources or "[]"))
                        use_provider = use_provider and bool(approved_sources)
                        if demo_questions is not None:
                            approved_questions = set(json.loads(demo_questions or "[]"))
                            use_provider = use_provider and question in approved_questions
                            prior = [item for item in prior if item in approved_questions]
                            query = " ".join([question, *prior]) if follow_up else question
                    else:
                        approved_sources = None
                    vector = await gateway.tutor_embedding(query) if use_provider else None
                    await worker.check_epoch(epoch)
                    review = requested_review(question)
                    try:
                        sources = await worker.rank(
                            query + " chunking embedding pgvector" if review else query,
                            data,
                            vector,
                            approved_sources if use_provider else None,
                            review=review,
                        )
                        refs = [ref for ref, _ in sources]
                        allowed, _, syllabus_rev, _ = await worker.sources()
                    except SQLAlchemyError:
                        raise ADLASException(
                            "E-TUTOR-RETRIEVAL", "Gia sư chưa thể tra cứu học liệu. Bạn có thể thử lại sau.", 503
                        ) from None
                    sources_changed = not all(worker.visible(ref, allowed, syllabus_rev) for ref in refs)
                    if sources_changed:
                        sources, refs = [], []
                    await worker.check_epoch(epoch)
                    selected = None
                    if use_provider and not sources_changed:
                        passages = [part for _, part in sources]
                        if review:
                            selected = await gateway.tutor_select_evidence(question, passages, review=True)
                        else:
                            selected = await gateway.tutor_select_evidence(question, passages, list(reversed(prior)))
                    if sources_changed:
                        answer = {"text": "Quyền hoặc phiên bản học liệu đã thay đổi. Bạn có thể gửi lại câu hỏi."}
                    elif not use_provider and demo_restricted:
                        answer = {"text": "Demo chỉ gửi câu hỏi giả lập đã duyệt tới Gemini. Hãy chọn một câu thử đã được duyệt."}
                    elif review and selected and "review" in selected:
                        answer = review_guidance(sources, selected)
                    else:
                        answer = guidance(question, sources, selected)
                    await worker.exam.lock_tutor_actor(worker.user_id)
                    await worker.check_epoch(epoch)
                    allowed, _, syllabus_rev, _ = await worker.sources()
                    if not all(worker.visible(ref, allowed, syllabus_rev) for ref in refs):
                        answer, refs = {"text": "Quyền hoặc phiên bản học liệu đã thay đổi. Bạn có thể gửi lại câu hỏi."}, []
                    await worker.execute(
                        """
                        UPDATE learning.tutor_turns SET status='ready', answer=CAST(:answer AS jsonb),
                            dependencies=CAST(:refs AS jsonb)
                        WHERE conversation_id=:id AND request_id=:request AND status='pending'
                          AND EXISTS(SELECT 1 FROM learning.tutor_conversations
                                     WHERE id=:id AND expires_at > now())
                        """,
                        **keys,
                        answer=json.dumps(answer),
                        refs=json.dumps(refs),
                    )
                    await worker.execute(
                        """
                        DELETE FROM learning.tutor_turns WHERE conversation_id=:id AND request_id IN (
                          SELECT request_id FROM learning.tutor_turns WHERE conversation_id=:id
                          ORDER BY created_at DESC, request_id DESC OFFSET 40)
                        """,
                        **keys,
                    )
                    await work.commit()
            async with _facade.AsyncSessionLocal() as finish:
                reader = Tutor(finish, course_id, tutor.user_id)
                await reader.check_epoch(epoch)
                snapshot = await reader.snapshot()
                await reader.check_epoch(epoch)
                turn = next((item for item in snapshot["turns"] if item["request_id"] == str(data.request_id)), None)
                if turn and turn["answer"]:
                    yield frame("result", turn)
            yield frame("done", {})
        except ADLASException as error:
            if existing is None:
                async with _facade.AsyncSessionLocal.begin() as cleanup:
                    await Tutor(cleanup, course_id, tutor.user_id).execute(
                        """
                        UPDATE learning.tutor_turns SET status='interrupted', answer=NULL, dependencies='[]'
                        WHERE conversation_id=:id AND request_id=:request
                        """,
                        **keys,
                    )
            yield frame("error", error.detail)

    return StreamingResponse(
        stream(),
        media_type="text/event-stream",
        headers={**_NO_CACHE, "X-Accel-Buffering": "no"},
    )
