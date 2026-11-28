# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Assigned reasoning exercises and Socratic dialogue during document reading."""

import unicodedata
from datetime import UTC, datetime, timedelta
from hashlib import sha256
from uuid import UUID

from app.core.exceptions import ValidationFormatException
from app.modules.ai_gateway.service import AIGatewayService
from app.modules.course.enums import ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.examination.public_api import ExaminationPublicService
from app.modules.learning.exceptions import (
    LearningMaterialNotFoundException,
    ModuleLockedException,
    SocraticConflict,
    SocraticRateLimit,
)
from app.modules.learning.models import (
    LearningMaterial,
    SocraticExercise,
    SocraticSession,
    SocraticTurn,
)
from app.modules.learning.repository import LearningRepository
from app.modules.learning.schemas import (
    SocraticAssignedStart,
    SocraticExerciseInput,
    SocraticExercisePatch,
    SocraticSelectedStart,
    SocraticSessionPatch,
    SocraticTurnInput,
)
from app.modules.learning.service import LearningMaterialService
from sqlalchemy import func, select, tuple_, update
from sqlalchemy.ext.asyncio import AsyncSession

AWAITING_INITIAL = "AWAITING_INITIAL"
FEEDBACK_PENDING = "FEEDBACK_PENDING"
AWAITING_FOLLOW_UP = "AWAITING_FOLLOW_UP"
CLOSED = "CLOSED"
PENDING_TIMEOUT = timedelta(seconds=30)
SELECTION_TTL = timedelta(minutes=30)
SELECTION_OPENING = "Theo em, ý chính của đoạn này áp dụng được trong tình huống nào? Hãy nêu một lý do."
SELECTION_CRITERIA = [
    {
        "id": "application", "label": "Vận dụng",
        "description": "Nêu một tình huống phù hợp với ý chính của đoạn đọc.",
        "hint": "Em thử chọn một tình huống gần gũi có đặc điểm giống đoạn đang đọc được không?",
    },
    {
        "id": "reasoning", "label": "Lập luận",
        "description": "Giải thích điểm tương đồng giữa tình huống và khái niệm.",
        "hint": "Chi tiết nào trong đoạn đọc giúp em giải thích lựa chọn của mình?",
    },
]
FALLBACK = "Em thử chỉ ra một chi tiết trong tài liệu và dùng chi tiết đó để giải thích lựa chọn của mình nhé."
REFUSAL = "Mình có thể giúp em tự phân tích. Em đã xác định được dữ kiện nào và vì sao dữ kiện đó liên quan?"
WRAP_UP = "Em hãy đối chiếu lập luận vừa viết với dữ kiện trong đề và tự kiểm tra xem còn giả định nào cần làm rõ."
ACKNOWLEDGEMENT = "Em đã nêu được cách vận dụng và căn cứ cho lập luận. Hãy thử tự kiểm tra xem lập luận còn đúng khi điều kiện thay đổi không."
OBSERVATION_STATUSES = {"demonstrated", "partial", "not_demonstrated"}


def _now() -> datetime:
    return datetime.now(UTC)


def normalize_socratic_text(value: str) -> str:
    return " ".join(unicodedata.normalize("NFC", value).split())


def select_socratic_feedback(result, criteria, message: str, turn_index: int):
    """Select authored guidance and accept observations grounded in the answer only."""
    fallback = (WRAP_UP if turn_index == 2 else FALLBACK, None, "unavailable", turn_index == 1)
    if not isinstance(result, dict) or type(result.get("asks_for_solution")) is not bool:
        return fallback
    if result["asks_for_solution"]:
        return (REFUSAL, None, "ready", turn_index == 1)
    entries = result.get("observations")
    if not isinstance(entries, list) or len(entries) != len(criteria):
        return fallback
    expected = {criterion["id"]: criterion for criterion in criteria}
    observations = {}
    answer = normalize_socratic_text(message)
    for entry in entries:
        if not isinstance(entry, dict):
            return fallback
        criterion_id = entry.get("criterion_id")
        status = entry.get("status")
        quote = entry.get("evidence")
        if (
            not isinstance(criterion_id, str) or criterion_id not in expected
            or criterion_id in observations or not isinstance(status, str)
            or status not in OBSERVATION_STATUSES
        ):
            return fallback
        if quote is not None and (
            not isinstance(quote, str) or len(quote) > 300 or not normalize_socratic_text(quote)
            or normalize_socratic_text(quote) not in answer
        ):
            return fallback
        if status == "demonstrated" and not quote:
            return fallback
        observations[criterion_id] = {"criterion_id": criterion_id, "status": status, "quote": quote}

    ordered = [observations[item["id"]] for item in criteria]
    incomplete = next((item for item in ordered if item["status"] != "demonstrated"), None)
    if turn_index == 2:
        return (WRAP_UP, ordered, "ready", False)
    if incomplete:
        return (expected[incomplete["criterion_id"]]["hint"], ordered, "ready", True)
    return (ACKNOWLEDGEMENT, ordered, "ready", False)


def serialize_socratic_turn(turn: SocraticTurn, *, instructor: bool = False) -> dict:
    result = {
        "id": turn.id,
        "turn_index": turn.turn_index,
        "student_message": turn.student_message,
        "submitted_at": turn.submitted_at,
        "response_text": turn.response_text,
        "feedback_status": turn.feedback_status,
        "responded_at": turn.responded_at,
    }
    if instructor:
        result["criterion_observations"] = turn.criterion_observations
    return result


class SocraticService:
    def __init__(self, db: AsyncSession, course_id: UUID, material_id: UUID, user_id: UUID):
        self.db = db
        self.course_id = course_id
        self.material_id = material_id
        self.user_id = user_id
        self.repo = LearningRepository(db)
        self.course = CoursePublicService(db)

    async def _material(self, allowed: list[ContextualRole], *, lock: bool = False):
        role = await self.course.assert_course_role(self.course_id, self.user_id, allowed)
        if role == ContextualRole.STUDENT:
            await self.assert_exam_allowed()
        material = await self.repo.get_material(self.material_id, for_update=lock)
        if not material:
            raise LearningMaterialNotFoundException()
        module = await self.repo.get_module(material.module_id, include_materials=False)
        if not module or module.course_id != self.course_id:
            raise LearningMaterialNotFoundException()
        if role == ContextualRole.STUDENT:
            await LearningMaterialService(self.db, self.repo).get_material_file_path(
                self.course_id, self.material_id, self.user_id, mark_completed=False,
            )
        return material, role

    async def assert_exam_allowed(self):
        await ExaminationPublicService(self.db).assert_socratic_allowed(self.user_id)

    async def _cutoff(self) -> int | None:
        blocked = await self.repo.get_unpassed_blocking_checkpoints(self.material_id, self.user_id)
        if not blocked:
            return None
        checkpoints = await self.repo.list_checkpoints(self.material_id)
        blocked_ids = set(blocked)
        return min((item.section_index or 1 for item in checkpoints if item.id in blocked_ids), default=None)

    async def _assert_position(self, section_index: int):
        cutoff = await self._cutoff()
        if cutoff is not None and section_index > cutoff:
            raise ModuleLockedException("Hoàn thành câu hỏi bắt buộc trước khi mở vị trí này.")

    async def _user_lock(self):
        lock_key = int.from_bytes(sha256(b"socratic-user:" + self.user_id.bytes).digest()[:8], "big", signed=True)
        await self.db.execute(select(func.pg_advisory_xact_lock(lock_key)))

    async def _source(self, material: LearningMaterial, section_index: int):
        title, text = await LearningMaterialService(self.db, self.repo).get_socratic_source(
            self.course_id, self.material_id, self.user_id, section_index,
        )
        normalized = normalize_socratic_text(text)
        revision = sha256(
            f"{material.file_url}\n{material.material_type}\n{normalized or title}".encode()
        ).hexdigest()
        return title, text, revision

    async def _exercise(self, exercise_id: UUID, *, lock: bool = False) -> SocraticExercise:
        query = select(SocraticExercise).where(
            SocraticExercise.id == exercise_id, SocraticExercise.material_id == self.material_id,
        )
        if lock:
            query = query.with_for_update().execution_options(populate_existing=True)
        exercise = await self.db.scalar(query)
        if not exercise:
            raise LearningMaterialNotFoundException("Không tìm thấy câu hỏi vận dụng.")
        return exercise

    async def _session_record(self, session_id: UUID, *, lock: bool = False) -> SocraticSession:
        query = select(SocraticSession).where(
            SocraticSession.id == session_id, SocraticSession.material_id == self.material_id,
            SocraticSession.user_id == self.user_id,
        )
        if lock:
            query = query.with_for_update().execution_options(populate_existing=True)
        session = await self.db.scalar(query)
        if not session:
            raise LearningMaterialNotFoundException("Không tìm thấy phiên Socratic.")
        return session

    async def _turns(self, session_id: UUID) -> list[SocraticTurn]:
        return list(await self.db.scalars(
            select(SocraticTurn).where(SocraticTurn.session_id == session_id).order_by(SocraticTurn.turn_index)
        ))

    @staticmethod
    def _exercise_view(exercise: SocraticExercise, *, instructor: bool) -> dict:
        data = {key: getattr(exercise, key) for key in (
            "id", "section_index", "lo_id", "question_text", "revision",
        )}
        if instructor:
            data.update(criteria=exercise.criteria, archived_at=exercise.archived_at)
        return data

    async def list_exercises(self) -> list[dict]:
        _, role = await self._material([ContextualRole.STUDENT, ContextualRole.INSTRUCTOR])
        query = select(SocraticExercise).where(SocraticExercise.material_id == self.material_id).order_by(
            SocraticExercise.section_index, SocraticExercise.created_at,
        )
        if role == ContextualRole.INSTRUCTOR:
            return [self._exercise_view(item, instructor=True) for item in await self.db.scalars(query)]

        cutoff = await self._cutoff()
        query = query.where(SocraticExercise.archived_at.is_(None))
        if cutoff is not None:
            query = query.where(SocraticExercise.section_index <= cutoff)
        exercises = list(await self.db.scalars(query))
        if not exercises:
            return []
        sessions = await self.db.execute(
            select(SocraticSession.exercise_id, SocraticSession.id, SocraticTurn.id)
            .outerjoin(SocraticTurn, (SocraticTurn.session_id == SocraticSession.id) & (SocraticTurn.turn_index == 1))
            .where(
                SocraticSession.exercise_id.in_([exercise.id for exercise in exercises]),
                SocraticSession.user_id == self.user_id,
            )
        )
        submitted = {exercise_id: (session_id, turn_id is not None) for exercise_id, session_id, turn_id in sessions}
        return [
            {**self._exercise_view(item, instructor=False),
             "session_id": submitted.get(item.id, (None, False))[0],
             "submitted": submitted.get(item.id, (None, False))[1]}
            for item in exercises
        ]

    async def _objective(self, lo_id: UUID):
        objectives = await self.course.get_learning_objectives(self.course_id)
        objective = next((item for item in objectives if item.id == lo_id), None)
        if not objective:
            raise ValidationFormatException("Chuẩn đầu ra không thuộc môn học.")
        return objective

    async def _assert_free_section(self, section_index: int, *, exercise_id: UUID | None = None):
        query = select(SocraticExercise.id).where(
            SocraticExercise.material_id == self.material_id, SocraticExercise.section_index == section_index,
            SocraticExercise.archived_at.is_(None),
        )
        if exercise_id:
            query = query.where(SocraticExercise.id != exercise_id)
        if await self.db.scalar(query.limit(1)):
            raise SocraticConflict("Trang hoặc mục này đã có câu hỏi vận dụng.")

    async def save_exercise(
        self, data: SocraticExerciseInput | SocraticExercisePatch, exercise_id: UUID | None = None,
    ) -> dict:
        material, _ = await self._material([ContextualRole.INSTRUCTOR], lock=True)
        exercise = await self._exercise(exercise_id, lock=True) if exercise_id else None
        values = data.model_dump(exclude_unset=True)
        if exercise:
            submitted = await self.db.scalar(
                select(SocraticTurn.id).join(SocraticSession).where(SocraticSession.exercise_id == exercise.id).limit(1)
            )
            if exercise.archived_at or submitted:
                raise SocraticConflict("Câu hỏi đã lưu trữ hoặc đã có bài nộp. Hãy lưu trữ và tạo câu mới.")
            values = {
                **{key: getattr(exercise, key) for key in ("section_index", "lo_id", "question_text", "criteria")},
                **values,
            }
        checked = SocraticExerciseInput.model_validate(values)
        await self._assert_free_section(checked.section_index, exercise_id=exercise_id)
        await self._objective(checked.lo_id)
        await self._source(material, checked.section_index)
        if exercise:
            for field, value in checked.model_dump().items():
                setattr(exercise, field, value)
            exercise.revision += 1
            exercise.updated_at = _now()
        else:
            exercise = SocraticExercise(material_id=self.material_id, created_by=self.user_id, **checked.model_dump())
            self.db.add(exercise)
        await self.db.flush()
        return self._exercise_view(exercise, instructor=True)

    async def archive_exercise(self, exercise_id: UUID) -> dict:
        await self._material([ContextualRole.INSTRUCTOR], lock=True)
        exercise = await self._exercise(exercise_id, lock=True)
        if exercise.archived_at is None:
            now = _now()
            exercise.archived_at = exercise.updated_at = now
            await self.db.execute(
                update(SocraticSession)
                .where(SocraticSession.exercise_id == exercise_id, SocraticSession.state == AWAITING_FOLLOW_UP)
                .values(state=CLOSED, closed_at=now)
            )
        return self._exercise_view(exercise, instructor=True)

    async def submissions(self, exercise_id: UUID, limit: int, cursor: str | None) -> dict:
        await self._material([ContextualRole.INSTRUCTOR])
        await self._exercise(exercise_id)
        base = (
            select(SocraticSession, SocraticTurn.submitted_at)
            .join(SocraticTurn, (SocraticTurn.session_id == SocraticSession.id) & (SocraticTurn.turn_index == 1))
            .where(SocraticSession.exercise_id == exercise_id)
        )
        people = {person.user_id: person.full_name for person in await self.course.list_active_students(self.course_id)}
        total = await self.db.scalar(select(func.count()).select_from(base.subquery()))
        active = await self.db.scalar(select(func.count()).select_from(
            base.where(SocraticSession.user_id.in_(people)).subquery()
        )) if people else 0
        if cursor:
            try:
                timestamp, key = cursor.split("|", maxsplit=1)
                cursor_time = datetime.fromisoformat(timestamp)
                if cursor_time.tzinfo is None:
                    raise ValueError
                cursor_id = UUID(key)
            except ValueError as exc:
                raise ValidationFormatException("Con trỏ danh sách bài nộp không hợp lệ.") from exc
            base = base.where(tuple_(SocraticTurn.submitted_at, SocraticSession.id) < (cursor_time, cursor_id))
        rows = (await self.db.execute(
            base.order_by(SocraticTurn.submitted_at.desc(), SocraticSession.id.desc()).limit(limit + 1)
        )).all()
        displayed = rows[:limit]
        items = []
        if displayed:
            turns = await self.db.scalars(select(SocraticTurn).where(
                SocraticTurn.session_id.in_([session.id for session, _ in displayed]),
            ).order_by(SocraticTurn.turn_index))
            by_session = {}
            for turn in turns:
                by_session.setdefault(turn.session_id, []).append(serialize_socratic_turn(turn, instructor=True))
            items = [
                {
                    "session_id": session.id, "user_id": session.user_id, "full_name": people.get(session.user_id),
                    "submitted_at": timestamp, "confidence_level": session.confidence_level,
                    "exercise_revision": session.exercise_revision,
                    "lo": session.prompt_snapshot.get("lo"), "turns": by_session.get(session.id, []),
                }
                for session, timestamp in displayed
            ]
        next_cursor = f"{displayed[-1][1].isoformat()}|{displayed[-1][0].id}" if len(rows) > limit else None
        return {"items": items, "total_submissions": total, "active_students": len(people),
                "active_submissions": active, "next_cursor": next_cursor}

    async def selectable_text(self, section_index: int) -> dict:
        material, _ = await self._material([ContextualRole.STUDENT])
        await self._assert_position(section_index)
        _, text, _ = await self._source(material, section_index)
        return {"text": text}

    async def snapshot(self, session: SocraticSession) -> dict:
        prompt = session.prompt_snapshot
        return {
            "id": session.id, "exercise_revision": session.exercise_revision,
            "source_revision": session.source_revision, "opening_text": prompt["opening_text"],
            "selected_text": prompt.get("selected_text"), "state": session.state,
            "confidence_level": session.confidence_level,
            "turns": [serialize_socratic_turn(turn) for turn in await self._turns(session.id)],
        }

    async def get_session(self, session_id: UUID) -> dict:
        await self._material([ContextualRole.STUDENT])
        session = await self._session_record(session_id)
        await self._assert_position(session.section_index)
        return await self.snapshot(session)

    async def start(self, data: SocraticAssignedStart | SocraticSelectedStart) -> dict:
        await self._user_lock()
        material, _ = await self._material([ContextualRole.STUDENT], lock=True)
        if isinstance(data, SocraticAssignedStart):
            session = await self._start_assigned(material, data.exercise_id)
        else:
            session = await self._start_selection(material, data)
        await self.db.flush()
        return await self.snapshot(session)

    async def _start_assigned(self, material: LearningMaterial, exercise_id: UUID) -> SocraticSession:
        exercise = await self._exercise(exercise_id, lock=True)
        existing = await self.db.scalar(select(SocraticSession).where(
            SocraticSession.user_id == self.user_id, SocraticSession.exercise_id == exercise_id,
        ).with_for_update())
        if existing and existing.state != AWAITING_INITIAL:
            await self._assert_position(existing.section_index)
            return existing
        if exercise.archived_at:
            raise SocraticConflict("Câu hỏi vận dụng đã được lưu trữ.")
        await self._assert_position(exercise.section_index)
        title, text, source_revision = await self._source(material, exercise.section_index)
        objective = await self._objective(exercise.lo_id)
        prompt = {
            "opening_text": exercise.question_text, "criteria": exercise.criteria,
            "source_title": title, "context": text[:4000],
            "lo": {"id": str(objective.id), "code": objective.code, "description": objective.description},
        }
        session = existing or SocraticSession(
            user_id=self.user_id, material_id=self.material_id, exercise_id=exercise_id, mode="ASSIGNED",
        )
        session.section_index = exercise.section_index
        session.exercise_revision = exercise.revision
        session.source_revision = source_revision
        session.prompt_snapshot = prompt
        if not existing:
            self.db.add(session)
        return session

    async def _start_selection(self, material: LearningMaterial, data: SocraticSelectedStart) -> SocraticSession:
        await self._assert_position(data.section_index)
        title, text, source_revision = await self._source(material, data.section_index)
        selected = normalize_socratic_text(data.selected_text)
        if not selected or selected not in normalize_socratic_text(text):
            raise ValidationFormatException("Đoạn được chọn không khớp với văn bản của trang hoặc mục này.")
        now = _now()
        existing = await self.db.scalar(select(SocraticSession).where(
            SocraticSession.user_id == self.user_id, SocraticSession.material_id == self.material_id,
            SocraticSession.section_index == data.section_index, SocraticSession.mode == "SELECTED_TEXT",
            SocraticSession.state != CLOSED,
        ).with_for_update())
        if existing:
            if existing.state == AWAITING_INITIAL and existing.created_at <= now - SELECTION_TTL:
                self._close(existing)
                await self.db.flush()
            elif existing.prompt_snapshot.get("selected_text") == selected and (
                existing.state != AWAITING_INITIAL or existing.source_revision == source_revision
            ):
                return existing
            else:
                raise SocraticConflict("Hãy kết thúc hoặc bỏ phiên của đoạn trước.", session_id=str(existing.id))
        recent = await self.db.scalar(select(func.count()).select_from(SocraticSession).where(
            SocraticSession.user_id == self.user_id, SocraticSession.mode == "SELECTED_TEXT",
            SocraticSession.created_at > now - timedelta(hours=1),
        ))
        if recent >= 5:
            raise SocraticRateLimit()
        session = SocraticSession(
            user_id=self.user_id, material_id=self.material_id, section_index=data.section_index,
            mode="SELECTED_TEXT", source_revision=source_revision,
            prompt_snapshot={"opening_text": SELECTION_OPENING, "selected_text": selected,
                             "source_title": title, "context": selected, "criteria": SELECTION_CRITERIA},
        )
        self.db.add(session)
        return session

    async def accept_turn(self, session_id: UUID, data: SocraticTurnInput) -> tuple[UUID, bool]:
        await self._user_lock()
        material, _ = await self._material([ContextualRole.STUDENT], lock=True)
        await self._expire_pending_turns()
        read_session = await self._session_record(session_id)
        exercise = await self._exercise(read_session.exercise_id, lock=True) if read_session.exercise_id else None
        session = await self._session_record(session_id, lock=True)
        await self._assert_position(session.section_index)
        turns = await self._turns(session.id)
        for turn in turns:
            if turn.request_id == data.request_id:
                if (
                    turn.turn_index != data.turn_index or turn.student_message != data.message
                    or data.exercise_revision != session.exercise_revision or data.source_revision != session.source_revision
                ):
                    raise SocraticConflict("Mã yêu cầu đã được dùng cho nội dung khác.")
                if turn.feedback_status == "pending":
                    raise SocraticConflict("Bài đã nộp và đang chờ phản hồi.", session_id=str(session.id), state=session.state)
                return turn.id, False
        expected_state = AWAITING_INITIAL if data.turn_index == 1 else AWAITING_FOLLOW_UP
        if session.state != expected_state or len(turns) != data.turn_index - 1 or (exercise and exercise.archived_at):
            raise SocraticConflict("Phiên không còn nhận lượt trả lời này.", session_id=str(session.id), state=session.state)
        if (
            data.exercise_revision != session.exercise_revision or data.source_revision != session.source_revision
            or (exercise and exercise.revision != session.exercise_revision)
        ):
            raise SocraticConflict("Câu hỏi đã thay đổi. Hãy tải lại trước khi gửi.", reason="revision_changed")
        if data.turn_index == 1:
            if session.mode == "SELECTED_TEXT" and session.created_at <= _now() - SELECTION_TTL:
                raise SocraticConflict("Phiên đoạn trích đã hết hạn. Hãy chọn lại đoạn.", reason="revision_changed")
            _, _, revision = await self._source(material, session.section_index)
            if revision != session.source_revision:
                raise SocraticConflict("Nguồn học liệu đã thay đổi. Hãy xem lại trước khi gửi.", reason="revision_changed")
        pending = await self.db.execute(
            select(SocraticSession.id, SocraticSession.material_id).where(
                SocraticSession.user_id == self.user_id, SocraticSession.state == FEEDBACK_PENDING,
            ).limit(1)
        )
        outstanding = pending.first()
        if outstanding:
            raise SocraticConflict(
                "Bạn đang có một lượt chờ phản hồi. Hãy mở lại phiên đó trước khi tiếp tục.",
                session_id=str(outstanding[0]), material_id=str(outstanding[1]), state=FEEDBACK_PENDING,
            )
        turn = SocraticTurn(
            session_id=session.id, turn_index=data.turn_index, request_id=data.request_id,
            student_message=data.message, feedback_status="pending", feedback_started_at=_now(),
        )
        self.db.add(turn)
        session.state = FEEDBACK_PENDING
        await self.db.flush()
        return turn.id, True

    async def _expire_pending_turns(self):
        # Owned, abandoned work can expire even if its source is no longer
        # readable. This path never loads the source or returns its transcript.
        cutoff = _now() - PENDING_TIMEOUT
        query = (
            select(SocraticSession)
            .join(SocraticTurn, SocraticTurn.session_id == SocraticSession.id)
            .where(
                SocraticSession.user_id == self.user_id,
                SocraticSession.state == FEEDBACK_PENDING,
                SocraticTurn.feedback_status == "pending",
                SocraticTurn.feedback_started_at <= cutoff,
            )
            .order_by(SocraticSession.id)
            .with_for_update(of=SocraticSession)
            .execution_options(populate_existing=True)
        )
        expired = list((await self.db.scalars(query)).unique())
        for session in expired:
            turn = (await self._turns(session.id))[-1]
            if session.state != FEEDBACK_PENDING or turn.feedback_status != "pending":
                continue
            self._record_feedback(session, None, turn, None)
            self._close(session)
        if expired:
            await self.db.flush()

    @staticmethod
    def _close(session: SocraticSession):
        session.state = CLOSED
        session.closed_at = _now()

    async def change_session(self, session_id: UUID, data: SocraticSessionPatch) -> dict:
        await self._material([ContextualRole.STUDENT], lock=True)
        session = await self._session_record(session_id, lock=True)
        await self._assert_position(session.section_index)
        turns = await self._turns(session.id)
        if data.action == "set_confidence":
            if session.state != CLOSED or not turns:
                raise SocraticConflict("Chỉ có thể đánh giá mức tự tin sau khi kết thúc phiên.")
            if session.confidence_level is not None and session.confidence_level != data.confidence_level:
                raise SocraticConflict("Mức tự tin của phiên này đã được lưu.")
            session.confidence_level = data.confidence_level
        elif data.action == "discard":
            if session.mode != "SELECTED_TEXT" or turns or session.state not in (AWAITING_INITIAL, CLOSED):
                raise SocraticConflict("Chỉ có thể bỏ phiên đoạn trích chưa nộp bài.")
            if session.state != CLOSED:
                self._close(session)
        elif session.state == AWAITING_FOLLOW_UP:
            self._close(session)
        elif session.state != CLOSED or not turns:
            raise SocraticConflict("Chờ ghi nhận phản hồi trước khi kết thúc phiên.")
        return await self.snapshot(session)

    async def _feedback_records(self, session_id: UUID, *, lock: bool = False):
        await self._material([ContextualRole.STUDENT], lock=lock)
        current = await self._session_record(session_id)
        exercise = await self._exercise(current.exercise_id, lock=lock) if current.exercise_id else None
        session = await self._session_record(session_id, lock=lock)
        await self._assert_position(session.section_index)
        return session, exercise, await self._turns(session.id)

    @staticmethod
    def _record_feedback(session, exercise, turn, result):
        if session.state != FEEDBACK_PENDING or turn.feedback_status != "pending":
            return
        response, observations, status, follows = select_socratic_feedback(
            result, session.prompt_snapshot["criteria"], turn.student_message, turn.turn_index,
        )
        turn.response_text = response
        turn.criterion_observations = observations
        turn.feedback_status = status
        turn.responded_at = _now()
        if follows and not (exercise and exercise.archived_at):
            session.state = AWAITING_FOLLOW_UP
        else:
            SocraticService._close(session)

    async def recover(self, session_id: UUID) -> dict:
        session, exercise, turns = await self._feedback_records(session_id, lock=True)
        if turns and session.state == FEEDBACK_PENDING:
            turn = turns[-1]
            if turn.feedback_status == "pending" and turn.feedback_started_at <= _now() - PENDING_TIMEOUT:
                self._record_feedback(session, exercise, turn, None)
        return await self.snapshot(session)

    async def prepare_feedback(self, session_id: UUID, turn_id: UUID) -> tuple[dict, dict | None]:
        session, _, turns = await self._feedback_records(session_id)
        turn = next((item for item in turns if item.id == turn_id), None)
        if not turn:
            raise LearningMaterialNotFoundException("Không tìm thấy lượt Socratic.")
        payload = None
        if turn.feedback_status == "pending":
            prompt = session.prompt_snapshot
            payload = {
                "question": prompt["opening_text"],
                "criteria": [{key: item[key] for key in ("id", "label", "description")} for item in prompt["criteria"]],
                "source": prompt["context"],
                "answer": turn.student_message,
            }
            if turn.turn_index == 2:
                payload["source"] = payload["source"][:1900]
                payload["previous_answer"] = turns[0].student_message
                payload["previous_hint"] = turns[0].response_text
        return serialize_socratic_turn(turn), payload

    async def complete_feedback(self, session_id: UUID, turn_id: UUID, result: dict | None) -> tuple[dict, str]:
        session, exercise, turns = await self._feedback_records(session_id, lock=True)
        turn = next((item for item in turns if item.id == turn_id), None)
        if not turn:
            raise LearningMaterialNotFoundException("Không tìm thấy lượt Socratic.")
        if turn.feedback_status == "pending":
            self._record_feedback(session, exercise, turn, result)
        return serialize_socratic_turn(turn), session.state

    @staticmethod
    async def evaluate_feedback(payload: dict) -> dict | None:
        return await AIGatewayService().assess_socratic(payload)
