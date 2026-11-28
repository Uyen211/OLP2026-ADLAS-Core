# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Course-scoped tutor and permission-checked conversation history."""

import asyncio
import json
import os
import re
import unicodedata
from hashlib import sha256
from html.parser import HTMLParser
from typing import Annotated
from uuid import UUID, uuid4

from app.core.database import AsyncSessionLocal, get_db
from app.core.exceptions import ADLASException
from app.modules.ai_gateway.service import AIGatewayService
from app.modules.course.enums import ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.examination.public_api import ExaminationPublicService
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.learning.service import LearningModuleService
from app.modules.learning.tutor_index_cli import MODEL, managed_path, revision
from fastapi import APIRouter, Depends, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

CurrentActor = Annotated[CurrentUser, Depends(get_current_user)]
Session = Annotated[AsyncSession, Depends(get_db)]

router = APIRouter(prefix="/api/v1/courses/{course_id}/learning/tutor", tags=["Socratic Tutor"])
_NO_CACHE = {"Cache-Control": "no-store"}
_STOP_WORDS = {"cho", "toi", "minh", "la", "cua", "co", "gi", "ve", "nhu", "tai", "sao", "em", "ban", "cac", "nhung", "thi", "bai", "nay", "truoc", "doan", "day", "hay", "mot", "va", "trong"}
_DEFAULT = {"text": "Mình chưa có đủ dẫn chứng trong học liệu bạn được mở. Bạn muốn làm rõ khái niệm nào hoặc đang đọc bài nào?"}
_INTERRUPTED = {"code": "E-TUTOR-INTERRUPTED", "message": "Lượt hỏi đã gián đoạn. Bạn có thể gửi lại."}
_REFUSAL = {
    "code": "E-TUTOR-01",
    "text": "Mình có thể giúp bạn chia bài thành từng bước. Hãy xác định đầu vào và kết quả cần đạt trước. Bạn muốn tự thử bước nào?",
}


class TutorContext(BaseModel):
    request_id: UUID
    module_id: UUID | None = None
    material_id: UUID | None = None
    section_index: int | None = Field(None, ge=1)


class TutorQuestion(TutorContext):
    conversation_id: UUID
    question: str = Field(min_length=1, max_length=2000)


class SyllabusText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)


def terms(value: str) -> set[str]:
    value = unicodedata.normalize("NFD", value.casefold().replace("đ", "d"))
    plain = "".join(char for char in value if not unicodedata.combining(char))
    return set(re.findall(r"\w{2,}", plain)) - _STOP_WORDS


def frame(kind, value):
    return f"event: {kind}\ndata: {json.dumps(value, ensure_ascii=False)}\n\n"


def json_value(value):
    return json.loads(value) if isinstance(value, str) else value


class Tutor:
    def __init__(self, db, course_id, user_id):
        self.db, self.course_id, self.user_id = db, course_id, user_id
        self.params = {"course": course_id, "user": user_id}
        self.exam = ExaminationPublicService(db)
        self.course = CoursePublicService(db)

    async def authorize(self):
        await self.course.assert_course_role(self.course_id, self.user_id, [ContextualRole.STUDENT])

    async def guard(self):
        await self.authorize()
        await self.exam.assert_socratic_allowed(self.user_id)

    async def execute(self, query, **params):
        return await self.db.execute(text(query), {**self.params, **params})

    async def sources(self):
        await self.authorize()
        learning = LearningModuleService(self.db)
        modules = await learning.list_modules(self.course_id, self.user_id)
        allowed = {}
        suggested = None
        for module in modules:
            if module.is_locked:
                continue
            if suggested is None and not await learning.repo.is_module_completed_by_user(module.id, self.user_id):
                suggested = module
            for material in module.materials:
                path = managed_path(material.file_url or "")
                if not path:
                    continue
                try:
                    rev = await asyncio.to_thread(revision, path)
                except OSError:
                    continue
                blocked = set(await learning.repo.get_unpassed_blocking_checkpoints(material.id, self.user_id))
                checkpoints = await learning.repo.list_checkpoints(material.id) if blocked else []
                cutoff = min((item.section_index or 1 for item in checkpoints if item.id in blocked), default=None)
                allowed[str(material.id)] = {
                    "rev": rev, "cutoff": cutoff, "module": str(module.id), "title": material.title,
                }
        parser = SyllabusText()
        parser.feed(await self.course.get_tutor_syllabus(self.course_id, self.user_id))
        syllabus = " ".join(parser.parts).strip()
        syllabus_revision = sha256(syllabus.encode()).hexdigest()
        return allowed, syllabus, syllabus_revision, suggested or next((m for m in modules if not m.is_locked), None)

    @staticmethod
    def visible(ref, allowed, syllabus_revision):
        if ref["id"] == "syllabus":
            return ref["rev"] == syllabus_revision
        material = allowed.get(ref["id"])
        return (material is not None and material["rev"] == ref["rev"]
                and (material["cutoff"] is None or ref["position"] <= material["cutoff"]))

    async def conversation(self, *, create=False):
        if create:
            await self.execute("DELETE FROM learning.tutor_conversations WHERE user_id=:user AND course_id=:course AND expires_at <= now()")
            await self.execute("""
                INSERT INTO learning.tutor_conversations (id, user_id, course_id, expires_at)
                VALUES (:id,:user,:course,
                    (date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') + interval '1 day')
                    AT TIME ZONE 'Asia/Ho_Chi_Minh')
                ON CONFLICT (user_id,course_id) DO NOTHING
            """, id=uuid4())
        return (await self.execute("""
            SELECT id, expires_at FROM learning.tutor_conversations
            WHERE user_id=:user AND course_id=:course AND expires_at > now()
        """)).mappings().first()

    async def snapshot(self, *, create=False, context=None):
        row = await self.conversation(create=create)
        allowed, _, syllabus_rev, module = await self.sources()
        turns = []
        if row:
            results = (await self.execute("""
                SELECT request_id, question, status, answer, dependencies
                FROM learning.tutor_turns WHERE conversation_id=:id
                ORDER BY created_at DESC, request_id DESC LIMIT 40
            """, id=row["id"])).mappings().all()
            for result in reversed(results):
                item = dict(result)
                refs = json_value(item.pop("dependencies"))
                item["answer"] = json_value(item["answer"]) if all(
                    self.visible(ref, allowed, syllabus_rev) for ref in refs
                ) else None
                item["request_id"] = str(item["request_id"])
                turns.append(item)
        scope = allowed.get(str(context.material_id)) if context and context.material_id else None
        title = scope["title"] if scope else module.title if module else None
        return {
            "conversation_id": str(row["id"]) if row else None,
            "expires_at": row["expires_at"] if row else None,
            "turns": turns,
            "suggestions": [f"Giúp mình ôn lại nội dung chính của {title}.",
                            f"Cho mình một câu hỏi gợi mở về {title}."] if title else [],
        }

    async def check_epoch(self, epoch):
        await self.guard()
        if await self.exam.tutor_epoch(self.user_id) != epoch:
            raise ADLASException(code=_INTERRUPTED["code"], detail=_INTERRUPTED["message"],
                                 status_code=409)

    async def rank(self, query, context, vector, approved_sources=None, *, review=False):
        allowed, syllabus, syllabus_rev, module = await self.sources()
        if approved_sources is not None:
            allowed = {key: data for key, data in allowed.items()
                       if f"{key}:{data['rev']}" in approved_sources}
            if f"syllabus:{syllabus_rev}" not in approved_sources:
                syllabus = ""
        rows = (await self.execute("""
            WITH allowed AS (
              SELECT key, value FROM jsonb_each(CAST(:allowed AS jsonb))
            )
            SELECT material_id, chunk_index, heading_title, content, metadata,
                CASE WHEN metadata->>'model' = :model AND embedding IS NOT NULL
                     THEN embedding <=> CAST(:vector AS vector) END AS distance
            FROM learning.document_chunks JOIN allowed ON material_id = CAST(key AS uuid)
            WHERE metadata->>'tutor_revision' = value->>'rev'
              AND ((value->>'cutoff') IS NULL OR
                   (metadata->>'position')::int <= (value->>'cutoff')::int)
        """, allowed=json.dumps(allowed), vector=json.dumps(vector) if vector else None, model=MODEL)).mappings()
        tokens = terms(query)
        ranked = []
        material_context = allowed.get(str(context.material_id))
        module_id = str(context.module_id) if context.module_id else None
        if material_context and (
            (module_id and module_id != material_context["module"])
            or (context.section_index and material_context["cutoff"] is not None
                and context.section_index > material_context["cutoff"])
        ):
            material_context = None
        if material_context:
            module_id = material_context["module"]
        elif module_id not in {source["module"] for source in allowed.values()}:
            module_id = str(module.id) if module else None
        for row in rows:
            meta = json_value(row["metadata"])
            material_id = str(row["material_id"])
            source = allowed[material_id]
            position = meta["position"]
            lexical = len(terms(row["content"] + " " + source["title"]) & tokens)
            distance = row["distance"]
            semantic = distance is not None and distance <= 0.40
            if not lexical and not semantic:
                continue
            bonus = 0.2 if source["module"] == module_id else 0
            if material_context and material_id == str(context.material_id):
                bonus += 0.2 if not context.section_index or context.section_index == position else 0.1
            ref = {"id": material_id, "rev": source["rev"], "position": position,
                   "chunk": row["chunk_index"], "title": source["title"], "heading": row["heading_title"]}
            ranked.append((lexical + (1 - distance if semantic else 0) + bonus, ref, row["content"]))
        words = syllabus.split()
        for offset in range(0, len(words), 350):
            passage = " ".join(words[offset:offset + 350])
            score = len(terms(passage) & tokens)
            if score:
                ranked.append((score, {"id": "syllabus", "rev": syllabus_rev, "position": 1,
                                       "chunk": offset, "title": "Đề cương môn học"}, passage))
        ranked.sort(key=lambda item: (-item[0], item[1]["id"], item[1]["chunk"]))
        if review:
            passages = []
            for topic in REVIEW_TOPICS:
                candidates = [(ref, content) for _, ref, content in ranked if topic in terms(content)]
                best = next(
                    (item for item in candidates if topic in terms(item[0].get("heading") or "")),
                    candidates[0] if candidates else None,
                )
                if best and best not in passages:
                    passages.append(best)
            return passages
        selected, counts = [], {}
        for _, ref, content in ranked:
            count = counts.get(ref["id"], 0)
            if count < 2:
                selected.append((ref, content))
                counts[ref["id"]] = count + 1
            if len(selected) == 5:
                break
        return selected


REVIEW_TOPICS = ("chunking", "embedding", "pgvector")
_REVIEW_LABELS = dict(zip(REVIEW_TOPICS, ("Chunking", "Embedding", "pgvector"), strict=True))


def requested_review(question: str) -> bool:
    tokens = terms(question)
    return {"chuong", "chunking", "pgvector"} <= tokens and bool(
        {"on", "tom", "tong"} & tokens
    )


def review_guidance(sources, selected):
    fallback = {"text": "Mình chưa có đủ dẫn chứng để tóm tắt cả Chunking, Embedding và pgvector. Bạn có thể thử lại."}
    if not selected:
        return fallback
    if selected.get("asks_for_solution") is True:
        return _REFUSAL
    items = selected.get("review")
    follow_up = selected.get("follow_up")
    if (not isinstance(items, dict) or not isinstance(follow_up, str)
            or not follow_up.strip().endswith("?") or len(follow_up) > 500):
        return fallback
    lines, citations = [], []
    for topic in REVIEW_TOPICS:
        item = items.get(topic)
        if not isinstance(item, dict):
            return fallback
        index, quote, explanation = (item.get(key) for key in ("index", "quote", "explanation"))
        if type(index) is int and index == -1 and _tutor_text(explanation):
            lines.append(f"{_REVIEW_LABELS[topic]} ({_GENERAL_LABEL}): {explanation.strip()}")
            continue
        if type(index) is not int or not 0 <= index < len(sources):
            return fallback
        ref, content = sources[index]
        if (topic not in terms(content) or not isinstance(quote, str) or not quote.strip()
                or len(quote.split()) > 35 or " ".join(quote.split()) not in " ".join(content.split())
                or not isinstance(explanation, str) or not explanation.strip()
                or len(explanation) > 500 or "```" in explanation):
            return fallback
        lines.append(f"{_REVIEW_LABELS[topic]}: {explanation.strip()}")
        citation = {key: ref[key] for key in ("id", "position", "title")}
        if citation not in citations:
            citations.append(citation)
    result = {"text": "\n\n".join([*lines, follow_up.strip()]), "sources": citations}
    if citations:
        result["source"] = citations[0]
    return result


_GENERAL_LABEL = "Kiến thức bổ sung ngoài học liệu"
_NO_SOURCE_NOTE = "Mình chưa tìm thấy nội dung này trong học liệu của môn. Phần dưới đây dựa trên kiến thức chung."


def _tutor_text(value):
    return value.strip() if isinstance(value, str) and 0 < len(value.strip()) <= 500 and "```" not in value else ""


def guidance(question, sources, selected):
    if re.search(r"\b(lam ho|giai ho|viet ho|dap an|code hoan chinh|loi giai hoan chinh)\b",
                 "".join(c for c in unicodedata.normalize("NFD", question.lower().replace("đ", "d"))
                         if not unicodedata.combining(c))):
        return _REFUSAL
    if not selected:
        result = {"text": "Gia sư chưa nhận được phản hồi từ Gemini. Bạn có thể thử lại sau."}
        if sources:
            result["source"] = {key: sources[0][0][key] for key in ("id", "position", "title")}
        return result
    if selected.get("asks_for_solution") is True:
        return _REFUSAL
    index = selected.get("index")
    general = _tutor_text(selected.get("general_explanation"))
    example = _tutor_text(selected.get("example"))
    follow_up = _tutor_text(selected.get("follow_up"))
    if not follow_up.endswith("?"):
        return _DEFAULT
    parts = []
    if type(index) is int and 0 <= index < len(sources):
        ref, content = sources[index]
        quote = _tutor_text(selected.get("quote"))
        explanation = _tutor_text(selected.get("explanation"))
        if quote and len(quote.split()) <= 35 and " ".join(quote.split()) in " ".join(content.split()) and explanation:
            citation = {key: ref[key] for key in ("id", "position", "title")}
            parts.append({"kind": "grounded", "text": explanation, "source": citation})
    if general:
        parts.append({"kind": "general", "text": general})
    if not parts:
        return {"text": "Gia sư chưa xác minh được căn cứ cho lời giải thích. Bạn có thể hỏi cụ thể hơn hoặc thử lại."}
    lines = []
    for part in parts:
        if part["kind"] == "general":
            lines.append(_GENERAL_LABEL if len(parts) > 1 else _NO_SOURCE_NOTE)
        lines.append(part["text"])
    if example:
        lines.append(f"Ví dụ minh họa: {example}")
    lines.append(follow_up)
    result = {"text": "\n\n".join(lines), "parts": parts}
    if parts[0]["kind"] == "grounded":
        result["source"] = parts[0]["source"]
    return result


@router.post("/open")
async def open_tutor(course_id: UUID, data: TutorContext, response: Response,
                     current: CurrentActor, db: Session):
    tutor = Tutor(db, course_id, current.user.id)
    await tutor.authorize()
    await tutor.exam.reject_tutor_access(tutor.user_id, "open", data.request_id)
    await tutor.guard()
    response.headers.update(_NO_CACHE)
    return await tutor.snapshot(create=True, context=data)


@router.get("/conversation")
async def read_tutor(course_id: UUID, response: Response,
                     current: CurrentActor, db: Session):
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
    existing = (await tutor.execute("""
        SELECT question FROM learning.tutor_turns WHERE conversation_id=:id AND request_id=:request
    """, **keys)).scalar_one_or_none()
    if existing is not None and existing != question:
        raise ADLASException("E-TUTOR-CONFLICT", "Mã yêu cầu đã được dùng.", 409)
    if existing is None:
        await tutor.execute("""
            UPDATE learning.tutor_turns SET status='interrupted'
            WHERE status='pending' AND created_at < now() - interval '30 sec'
              AND conversation_id IN (SELECT id FROM learning.tutor_conversations WHERE user_id=:user)
        """)
        available = (await tutor.execute("""
            SELECT EXISTS(SELECT 1 FROM learning.tutor_turns t JOIN learning.tutor_conversations c
            ON c.id=t.conversation_id WHERE c.user_id=:user AND t.status='pending' AND c.expires_at > now())
        """)).scalar_one()
        if available:
            raise ADLASException("E-TUTOR-CONFLICT", "Đang xử lý một lượt hỏi.", 409)
        count = (await tutor.execute("""
            SELECT count(*) FROM learning.tutor_requests WHERE user_id=:user
              AND created_at >= now() - interval '15 min'
        """)).scalar_one()
        if count >= 20:
            raise ADLASException("E-TUTOR-QUOTA", "Bạn đã đạt giới hạn câu hỏi. Hãy thử lại sau.", 429)
        fresh = await tutor.execute("""
            INSERT INTO learning.tutor_requests(user_id, request_id) VALUES (:user,:request)
            ON CONFLICT DO NOTHING RETURNING request_id
        """, **keys)
        if fresh.scalar_one_or_none() is None:
            raise ADLASException("E-TUTOR-CONFLICT", "Mã yêu cầu đã được dùng.", 409)
        await tutor.execute("""
            INSERT INTO learning.tutor_turns(conversation_id, request_id, question, status)
            VALUES (:id,:request,:question,'pending')
        """, **keys, question=question)
    epoch = await tutor.exam.tutor_epoch(tutor.user_id)
    await db.commit()

    async def stream():
        yield frame("accepted", {"request_id": str(data.request_id)})
        try:
            if existing is None:
                async with AsyncSessionLocal() as work:
                    worker = Tutor(work, course_id, tutor.user_id)
                    await worker.check_epoch(epoch)
                    prior = (await worker.execute("""
                        SELECT question FROM learning.tutor_turns WHERE conversation_id=:id
                        AND request_id<>:request ORDER BY created_at DESC LIMIT 2
                    """, **keys)).scalars().all()
                    follow_up = re.search(
                        r"(đoạn này|ví dụ trên|ý vừa rồi|chỗ đó|nói thêm|tại sao vậy)",
                        question.casefold(),
                    )
                    query = " ".join([question, *prior]) if follow_up else question
                    gateway = AIGatewayService()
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
                            data, vector, approved_sources if use_provider else None, review=review,
                        )
                        refs = [ref for ref, _ in sources]
                        allowed, _, syllabus_rev, _ = await worker.sources()
                    except SQLAlchemyError:
                        raise ADLASException(
                            "E-TUTOR-RETRIEVAL", "Gia sư chưa thể tra cứu học liệu. Bạn có thể thử lại sau.", 503,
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
                    await worker.execute("""
                        UPDATE learning.tutor_turns SET status='ready', answer=CAST(:answer AS jsonb),
                            dependencies=CAST(:refs AS jsonb)
                        WHERE conversation_id=:id AND request_id=:request AND status='pending'
                          AND EXISTS(SELECT 1 FROM learning.tutor_conversations
                                     WHERE id=:id AND expires_at > now())
                    """, **keys, answer=json.dumps(answer), refs=json.dumps(refs))
                    await worker.execute("""
                        DELETE FROM learning.tutor_turns WHERE conversation_id=:id AND request_id IN (
                          SELECT request_id FROM learning.tutor_turns WHERE conversation_id=:id
                          ORDER BY created_at DESC, request_id DESC OFFSET 40)
                    """, **keys)
                    await work.commit()
            async with AsyncSessionLocal() as finish:
                reader = Tutor(finish, course_id, tutor.user_id)
                await reader.check_epoch(epoch)
                snapshot = await reader.snapshot()
                await reader.check_epoch(epoch)
                turn = next((item for item in snapshot["turns"]
                             if item["request_id"] == str(data.request_id)), None)
                if turn and turn["answer"]:
                    yield frame("result", turn)
            yield frame("done", {})
        except ADLASException as error:
            if existing is None:
                async with AsyncSessionLocal.begin() as cleanup:
                    await Tutor(cleanup, course_id, tutor.user_id).execute("""
                        UPDATE learning.tutor_turns SET status='interrupted', answer=NULL, dependencies='[]'
                        WHERE conversation_id=:id AND request_id=:request
                    """, **keys)
            yield frame("error", error.detail)

    return StreamingResponse(stream(), media_type="text/event-stream",
                             headers={**_NO_CACHE, "X-Accel-Buffering": "no"})
