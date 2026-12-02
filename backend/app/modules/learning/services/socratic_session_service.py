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

"""Socratic dialogue session lifecycle and feedback service."""

from uuid import UUID
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.ai_gateway.service import AIGatewayService
from app.modules.course.enums import ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.learning.exceptions import (
    LearningMaterialNotFoundException,
    SocraticConflict,
)
from app.modules.learning.models import (
    LearningMaterial,
    SocraticSession,
    SocraticTurn,
)
from app.modules.learning.repository import LearningRepository
from app.modules.learning.schemas import (
    SocraticAssignedStart,
    SocraticSessionPatch,
    SocraticTurnInput,
)
from app.modules.learning.services.socratic_exercise_service import (
    AWAITING_FOLLOW_UP,
    AWAITING_INITIAL,
    CLOSED,
    FEEDBACK_PENDING,
    MAX_TURNS,
    PENDING_TIMEOUT,
    SocraticExerciseMixin,
    _now,
    select_socratic_feedback,
    serialize_socratic_turn,
)


class SocraticService(SocraticExerciseMixin):
    """Manages Socratic exercises, sessions, and bounded-turn AI feedback."""

    def __init__(self, db: AsyncSession, course_id: UUID, material_id: UUID, user_id: UUID):
        self.db = db
        self.course_id = course_id
        self.material_id = material_id
        self.user_id = user_id
        self.repo = LearningRepository(db)
        self.course = CoursePublicService(db)

    async def snapshot(self, session: SocraticSession) -> dict:
        prompt = session.prompt_snapshot
        return {
            "id": session.id,
            "exercise_revision": session.exercise_revision,
            "source_revision": session.source_revision,
            "opening_text": prompt["opening_text"],
            "selected_text": prompt.get("selected_text"),
            "state": session.state,
            "confidence_level": session.confidence_level,
            "turns": [serialize_socratic_turn(turn) for turn in await self._turns(session.id)],
        }

    async def get_session(self, session_id: UUID) -> dict:
        await self._material([ContextualRole.STUDENT])
        session = await self._session_record(session_id)
        await self._assert_position(session.section_index)
        return await self.snapshot(session)

    async def start(self, data: SocraticAssignedStart) -> dict:
        await self._user_lock()
        material, _ = await self._material([ContextualRole.STUDENT], lock=True)
        session = await self._start_assigned(material, data.exercise_id)
        await self.db.flush()
        return await self.snapshot(session)

    async def _start_assigned(self, material: LearningMaterial, exercise_id: UUID) -> SocraticSession:
        exercise = await self._exercise(exercise_id, lock=True)
        existing = await self.db.scalar(
            select(SocraticSession)
            .where(SocraticSession.user_id == self.user_id, SocraticSession.exercise_id == exercise_id)
            .with_for_update()
        )
        if existing and existing.state != AWAITING_INITIAL:
            await self._assert_position(existing.section_index)
            return existing
        if exercise.archived_at:
            raise SocraticConflict("Câu hỏi vận dụng đã được lưu trữ.")
        await self._assert_position(exercise.section_index)
        title, text, source_revision = await self._source(material, exercise.section_index)
        objective = await self._objective(exercise.lo_id)
        prompt = {
            "opening_text": exercise.question_text,
            "criteria": exercise.criteria,
            "source_title": title,
            "context": text[:4000],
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
                    turn.turn_index != data.turn_index
                    or turn.student_message != data.message
                    or data.exercise_revision != session.exercise_revision
                    or data.source_revision != session.source_revision
                ):
                    raise SocraticConflict("Mã yêu cầu đã được dùng cho nội dung khác.")
                if turn.feedback_status == "pending":
                    raise SocraticConflict("Bài đã nộp và đang chờ phản hồi.", session_id=str(session.id), state=session.state)
                return turn.id, False

        expected_state = AWAITING_INITIAL if data.turn_index == 1 else AWAITING_FOLLOW_UP
        if session.state != expected_state or len(turns) != data.turn_index - 1 or (exercise and exercise.archived_at):
            raise SocraticConflict("Phiên không còn nhận lượt trả lời này.", session_id=str(session.id), state=session.state)
        if (
            data.exercise_revision != session.exercise_revision
            or data.source_revision != session.source_revision
            or (exercise and exercise.revision != session.exercise_revision)
        ):
            raise SocraticConflict("Câu hỏi đã thay đổi. Hãy tải lại trước khi gửi.", reason="revision_changed")
        if data.turn_index == 1:
            _, _, revision = await self._source(material, session.section_index)
            if revision != session.source_revision:
                raise SocraticConflict("Nguồn học liệu đã thay đổi. Hãy xem lại trước khi gửi.", reason="revision_changed")

        pending = await self.db.execute(
            select(SocraticSession.id, SocraticSession.material_id)
            .where(SocraticSession.user_id == self.user_id, SocraticSession.state == FEEDBACK_PENDING)
            .limit(1)
        )
        outstanding = pending.first()
        if outstanding:
            raise SocraticConflict(
                "Bạn đang có một lượt chờ phản hồi. Hãy mở lại phiên đó trước khi tiếp tục.",
                session_id=str(outstanding[0]),
                material_id=str(outstanding[1]),
                state=FEEDBACK_PENDING,
            )
        turn = SocraticTurn(
            session_id=session.id,
            turn_index=data.turn_index,
            request_id=data.request_id,
            student_message=data.message,
            feedback_status="pending",
            feedback_started_at=_now(),
        )
        self.db.add(turn)
        session.state = FEEDBACK_PENDING
        await self.db.flush()
        return turn.id, True

    async def _expire_pending_turns(self):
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
                "turn_index": turn.turn_index,
                "max_turns": MAX_TURNS,
            }
            if turn.turn_index > 1:
                payload["source"] = payload["source"][:1900]
                previous_turns = [item for item in turns if item.turn_index < turn.turn_index]
                payload["previous_turns"] = [
                    {
                        "turn_index": item.turn_index,
                        "student_message": item.student_message,
                        "response_text": item.response_text,
                    }
                    for item in previous_turns
                ]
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
