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

"""Socratic exercise management mixin and shared helpers."""

import unicodedata
from datetime import UTC, datetime, timedelta
from hashlib import sha256
from uuid import UUID

from sqlalchemy import func, select, tuple_, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ValidationFormatException
from app.modules.course.enums import ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.examination.public_api import ExaminationPublicService
from app.modules.learning.exceptions import (
    LearningMaterialNotFoundException,
    ModuleLockedException,
    SocraticConflict,
)
from app.modules.learning.models import (
    LearningMaterial,
    SocraticExercise,
    SocraticSession,
    SocraticTurn,
)
from app.modules.learning.repository import LearningRepository
from app.modules.learning.schemas import (
    SocraticExerciseInput,
    SocraticExercisePatch,
)
from app.modules.learning.service import LearningMaterialService

AWAITING_INITIAL = "AWAITING_INITIAL"
FEEDBACK_PENDING = "FEEDBACK_PENDING"
AWAITING_FOLLOW_UP = "AWAITING_FOLLOW_UP"
CLOSED = "CLOSED"
MAX_TURNS = 3
PENDING_TIMEOUT = timedelta(seconds=30)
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
    """Select grounded dynamic feedback when valid, otherwise fall back safely."""
    fallback = (WRAP_UP if turn_index >= MAX_TURNS else FALLBACK, None, "unavailable", turn_index < MAX_TURNS)
    if not isinstance(result, dict) or type(result.get("asks_for_solution")) is not bool:
        return fallback
    if result["asks_for_solution"]:
        return (REFUSAL, None, "ready", turn_index < MAX_TURNS)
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
            not isinstance(criterion_id, str)
            or criterion_id not in expected
            or criterion_id in observations
            or not isinstance(status, str)
            or status not in OBSERVATION_STATUSES
        ):
            return fallback
        if quote is not None and (
            not isinstance(quote, str)
            or len(quote) > 300
            or not normalize_socratic_text(quote)
            or normalize_socratic_text(quote) not in answer
        ):
            return fallback
        if status == "demonstrated" and not quote:
            return fallback
        observations[criterion_id] = {"criterion_id": criterion_id, "status": status, "quote": quote}

    ordered = [observations[item["id"]] for item in criteria]
    incomplete = next((item for item in ordered if item["status"] != "demonstrated"), None)
    raw_feedback = result.get("feedback")
    feedback_text = raw_feedback.strip() if isinstance(raw_feedback, str) else ""
    raw_follow_up = result.get("follow_up_question")
    follow_up_text = raw_follow_up.strip() if isinstance(raw_follow_up, str) else ""

    if turn_index >= MAX_TURNS or not incomplete:
        if feedback_text:
            return (feedback_text, ordered, "ready", False)
        return (WRAP_UP if turn_index >= MAX_TURNS else ACKNOWLEDGEMENT, ordered, "ready", False)

    if feedback_text:
        next_prompt = follow_up_text or expected[incomplete["criterion_id"]]["hint"]
        combined = f"{feedback_text}\n\n{next_prompt}" if next_prompt and next_prompt not in feedback_text else feedback_text
        return (combined, ordered, "ready", True)
    return (expected[incomplete["criterion_id"]]["hint"], ordered, "ready", True)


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


class SocraticExerciseMixin:
    """Exercise CRUD, visibility, and instructor submission listing for SocraticService."""

    db: AsyncSession
    course_id: UUID
    material_id: UUID
    user_id: UUID
    repo: LearningRepository
    course: CoursePublicService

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
        positions: list[int] = []
        blocked = await self.repo.get_unpassed_blocking_checkpoints(self.material_id, self.user_id)
        if blocked:
            checkpoints = await self.repo.list_checkpoints(self.material_id)
            blocked_ids = set(blocked)
            positions.extend(item.section_index or 1 for item in checkpoints if item.id in blocked_ids)
        required_socratic = await self.repo.get_unpassed_required_socratic_sections(self.material_id, self.user_id)
        if required_socratic:
            positions.extend(required_socratic)
        return min(positions, default=None)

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
            "id", "section_index", "lo_id", "bloom_level", "is_required", "question_text", "revision",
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
            {
                **self._exercise_view(item, instructor=False),
                "session_id": submitted.get(item.id, (None, False))[0],
                "submitted": submitted.get(item.id, (None, False))[1],
            }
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
            SocraticExercise.material_id == self.material_id,
            SocraticExercise.section_index == section_index,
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
                **{key: getattr(exercise, key) for key in (
                    "section_index", "lo_id", "bloom_level", "is_required", "question_text", "criteria",
                )},
                **values,
            }
        checked = SocraticExerciseInput.model_validate(values)
        await self._assert_free_section(checked.section_index, exercise_id=exercise_id)
        await self._objective(checked.lo_id)
        await self._source(material, checked.section_index)
        dumped = checked.model_dump()
        dumped["bloom_level"] = checked.bloom_level.value
        if exercise:
            for field, value in dumped.items():
                setattr(exercise, field, value)
            exercise.revision += 1
            exercise.updated_at = _now()
        else:
            exercise = SocraticExercise(material_id=self.material_id, created_by=self.user_id, **dumped)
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
        active = await self.db.scalar(
            select(func.count()).select_from(base.where(SocraticSession.user_id.in_(people)).subquery())
        ) if people else 0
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
            turns = await self.db.scalars(
                select(SocraticTurn)
                .where(SocraticTurn.session_id.in_([session.id for session, _ in displayed]))
                .order_by(SocraticTurn.turn_index)
            )
            by_session: dict[UUID, list[dict]] = {}
            for turn in turns:
                by_session.setdefault(turn.session_id, []).append(serialize_socratic_turn(turn, instructor=True))
            items = [
                {
                    "session_id": session.id,
                    "user_id": session.user_id,
                    "full_name": people.get(session.user_id),
                    "submitted_at": timestamp,
                    "confidence_level": session.confidence_level,
                    "exercise_revision": session.exercise_revision,
                    "lo": session.prompt_snapshot.get("lo"),
                    "turns": by_session.get(session.id, []),
                }
                for session, timestamp in displayed
            ]
        next_cursor = f"{displayed[-1][1].isoformat()}|{displayed[-1][0].id}" if len(rows) > limit else None
        return {
            "items": items,
            "total_submissions": total,
            "active_students": len(people),
            "active_submissions": active,
            "next_cursor": next_cursor,
        }
