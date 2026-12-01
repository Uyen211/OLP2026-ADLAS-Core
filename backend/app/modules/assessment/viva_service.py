# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Viva Sandbox engine managing isolated sessions, countdown timers, and integrity audit trails."""

from datetime import datetime, timedelta, timezone
import hashlib
import json
from typing import Optional
import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.modules.assessment.exceptions import (
    VivaAnswerWordCountException,
    VivaQuestionMismatchException,
    VivaSessionCompletedException,
    VivaSessionNotFoundException,
    VivaSessionPreparingException,
    VivaSessionNotActiveException,
    VivaTimeoutException,
    VivaTimeoutNotReachedException,
)
from app.modules.assessment.models import Assignment, AssignmentSubmission, VivaMemberSession, VivaTranscript
from app.modules.system.models import OutboxEvent
from app.modules.assessment.schemas import (
    VivaAnswerSubmitRequest,
    VivaAnswerSubmitResponse,
    VivaQuestionSchema,
    VivaStartResponse,
    VivaTimeoutRequest,
)


class VivaSandboxService:
    """Service governing Viva Sandbox examination lifecycle, paste locks, and blur logs."""

    @staticmethod
    async def _enqueue_member_notification(db: AsyncSession, session: VivaMemberSession, event_type: str) -> None:
        submission = await db.get(AssignmentSubmission, session.submission_id)
        assignment_id = getattr(submission, "assignment_id", None) if submission else None
        assignment = await db.get(Assignment, assignment_id) if assignment_id else None
        if submission is None or assignment is None:
            return
        db.add(OutboxEvent(
            event_type=event_type, aggregate_type="VivaMemberSession", aggregate_id=session.id,
            payload={
                "course_id": str(assignment.course_id), "assignment_id": str(assignment.id),
                "submission_id": str(submission.id), "user_id": str(session.student_id),
                "version": session.submission_version,
            }, status="PENDING",
        ))

    @staticmethod
    def _seal_transcript(transcript: VivaTranscript, status: str, sealed_at: datetime) -> None:
        transcript.status = status
        transcript.completed_at = sealed_at
        transcript.sealed_at = sealed_at
        evidence = {
            "transcript_id": str(transcript.id),
            "submission_id": str(transcript.submission_id),
            "questions_answers": transcript.questions_answers or {},
            "violation_logs": transcript.violation_logs or [],
            "started_at": transcript.started_at.isoformat() if transcript.started_at else None,
            "duration_seconds": transcript.duration_seconds,
            "current_question_index": transcript.current_question_index,
            "status": status,
            "completed_at": sealed_at.isoformat(),
            "sealed_at": sealed_at.isoformat(),
        }
        canonical = json.dumps(evidence, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        transcript.evidence_checksum = hashlib.sha256(canonical.encode("utf-8")).hexdigest()

    @staticmethod
    def _seal_member_session(session: VivaMemberSession, status: str, sealed_at: datetime) -> None:
        session.status = status
        session.completed_at = sealed_at
        session.sealed_at = sealed_at
        evidence = {
            "session_id": str(session.id), "submission_id": str(session.submission_id),
            "student_id": str(session.student_id), "submission_version": session.submission_version,
            "questions_answers": session.questions_answers or {}, "violation_logs": session.violation_logs or [],
            "started_at": session.started_at.isoformat() if session.started_at else None,
            "deadline_at": session.deadline_at.isoformat() if session.deadline_at else None,
            "status": status, "sealed_at": sealed_at.isoformat(),
        }
        canonical = json.dumps(evidence, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        session.evidence_checksum = hashlib.sha256(canonical.encode("utf-8")).hexdigest()

    async def _finish_group_submission_if_all_sealed(self, db: AsyncSession, submission_id: uuid.UUID) -> None:
        pending = await db.scalar(select(VivaMemberSession.id).where(
            VivaMemberSession.submission_id == submission_id,
            VivaMemberSession.status.notin_(("COMPLETED", "EXPIRED")),
        ).limit(1))
        if pending is None:
            submission = await db.get(AssignmentSubmission, submission_id)
            if submission:
                submission.status = "VIVA_COMPLETED"

    async def _start_member_session(self, db: AsyncSession, session: VivaMemberSession) -> VivaStartResponse:
        if session.status in {"COMPLETED", "EXPIRED"}:
            raise VivaSessionCompletedException()
        if session.status != "READY" and session.status != "IN_PROGRESS":
            raise VivaSessionPreparingException()
        now = datetime.now(timezone.utc)
        qa_data = dict(session.questions_answers or {})
        total = session.question_count
        questions = qa_data.get("questions", [])
        if not 1 <= total <= 10 or len(questions) != total:
            raise VivaSessionPreparingException()
        duration = total * 300
        if session.status == "READY":
            session.status = "IN_PROGRESS"
            session.started_at = now
            session.deadline_at = now + timedelta(seconds=duration)
            qa_data["current_index"] = int(qa_data.get("current_index", 1))
            session.questions_answers = qa_data
            submission = await db.get(AssignmentSubmission, session.submission_id)
            if submission:
                submission.status = "IN_VIVA"
            await db.commit()
        if session.deadline_at is None or now >= session.deadline_at:
            self._seal_member_session(session, "EXPIRED", now)
            await self._enqueue_member_notification(db, session, "assessment.viva_member_expired")
            await self._finish_group_submission_if_all_sealed(db, session.submission_id)
            await db.commit()
            raise VivaTimeoutException()
        current = int(qa_data.get("current_index", 1))
        if not 1 <= current <= total:
            raise VivaSessionNotActiveException()
        return VivaStartResponse(
            session_id=session.id, submission_id=session.submission_id,
            total_questions=total, total_duration_seconds=duration,
            remaining_seconds=max(0, int((session.deadline_at - now).total_seconds())),
            current_question_index=current,
            question=VivaQuestionSchema(**questions[current - 1]),
            status=session.status, violation_logs=session.violation_logs or [],
        )

    async def _submit_member_answer(self, db: AsyncSession, session: VivaMemberSession, payload: VivaAnswerSubmitRequest) -> VivaAnswerSubmitResponse:
        qa_data = dict(session.questions_answers or {})
        answers = dict(qa_data.get("answers", {}))
        if payload.question_id in answers:
            previous = answers[payload.question_id]
            if previous.get("answer_text") != payload.answer_text:
                raise VivaQuestionMismatchException()
            if session.status in {"COMPLETED", "EXPIRED"}:
                return VivaAnswerSubmitResponse(session_id=session.id, is_completed=True, next_question=None, status=session.status, message="Câu trả lời đã được niêm phong.")
        if session.status != "IN_PROGRESS":
            raise VivaSessionNotActiveException()
        now = datetime.now(timezone.utc)
        if not session.deadline_at or now >= session.deadline_at:
            self._seal_member_session(session, "EXPIRED", now)
            await self._finish_group_submission_if_all_sealed(db, session.submission_id)
            await db.commit()
            raise VivaTimeoutException()
        current = int(qa_data.get("current_index", 1))
        questions = qa_data.get("questions", [])
        expected = questions[current - 1].get("id") if 1 <= current <= len(questions) else None
        if expected and payload.question_id != expected:
            raise VivaQuestionMismatchException()
        if len(payload.answer_text.strip().split()) < 50:
            raise VivaAnswerWordCountException(word_count=len(payload.answer_text.strip().split()), min_words=50)
        answers[payload.question_id] = {
            "answer_text": payload.answer_text,
            "time_spent_seconds": payload.time_spent_seconds,
            "submitted_at": now.isoformat(),
        }
        qa_data["answers"] = answers
        if current < session.question_count:
            qa_data["current_index"] = current + 1
            session.questions_answers = qa_data
            await db.commit()
            return VivaAnswerSubmitResponse(
                session_id=session.id, is_completed=False,
                next_question=VivaQuestionSchema(**questions[current]), status="IN_PROGRESS",
                message="Đã lưu câu trả lời; chuyển sang câu tiếp theo.",
            )
        session.questions_answers = qa_data
        self._seal_member_session(session, "COMPLETED", now)
        await self._enqueue_member_notification(db, session, "assessment.viva_member_completed")
        await self._finish_group_submission_if_all_sealed(db, session.submission_id)
        await db.commit()
        return VivaAnswerSubmitResponse(session_id=session.id, is_completed=True, next_question=None, status="COMPLETED", message="Phiên vấn đáp cá nhân đã được niêm phong.")

    async def start_session(
        self,
        db: AsyncSession,
        submission_id: uuid.UUID,
        user_id: uuid.UUID
    ) -> VivaStartResponse:
        """Initialize or resume an active Viva defense session."""
        member_session = await db.scalar(select(VivaMemberSession).where(
            VivaMemberSession.submission_id == submission_id,
            VivaMemberSession.student_id == user_id,
        ).with_for_update())
        if member_session:
            return await self._start_member_session(db, member_session)
        stmt = (
            select(VivaTranscript)
            .where(VivaTranscript.submission_id == submission_id)
            .options(selectinload(VivaTranscript.submission))
            .with_for_update()
        )
        res = await db.execute(stmt)
        transcript = res.scalar_one_or_none()
        if not transcript:
            raise VivaSessionNotFoundException(str(submission_id))

        if transcript.submission.user_id != user_id:
            raise VivaSessionNotFoundException(str(submission_id))

        if transcript.status in {"COMPLETED", "TIMEOUT"}:
            raise VivaSessionCompletedException()

        if transcript.status == "PREPARING":
            raise VivaSessionPreparingException()

        now = datetime.now(timezone.utc)
        qa_data = dict(transcript.questions_answers)
        total_questions = qa_data.get("total_questions", 3)
        total_duration_seconds = total_questions * 300  # N x 5 minutes
        questions = qa_data.get("questions", [])
        if not 1 <= total_questions <= 10 or len(questions) != total_questions:
            raise VivaSessionPreparingException()

        if transcript.status == "READY":
            transcript.status = "IN_PROGRESS"
            transcript.started_at = now
            transcript.duration_seconds = total_duration_seconds
            transcript.current_question_index = int(qa_data.get("current_index", 1))
            transcript.submission.status = "IN_VIVA"
            await db.commit()
        elif transcript.status != "IN_PROGRESS":
            raise VivaSessionNotActiveException()

        # Check time-out
        elapsed = (now - transcript.started_at).total_seconds()
        if elapsed >= total_duration_seconds:
            self._seal_transcript(transcript, "TIMEOUT", now)
            transcript.submission.status = "VIVA_COMPLETED"
            await db.commit()
            raise VivaTimeoutException()

        remaining_seconds = max(0, int(total_duration_seconds - elapsed))
        curr_idx = qa_data.get("current_index", 1)
        if not 1 <= curr_idx <= total_questions:
            raise VivaSessionNotActiveException()
        transcript.current_question_index = curr_idx
        active_q_raw = questions[curr_idx - 1]
        active_question = VivaQuestionSchema(**active_q_raw)

        return VivaStartResponse(
            session_id=transcript.id,
            submission_id=submission_id,
            total_questions=total_questions,
            total_duration_seconds=total_duration_seconds,
            remaining_seconds=remaining_seconds,
            current_question_index=curr_idx,
            question=active_question,
            status=transcript.status,
            violation_logs=transcript.violation_logs or []
        )

    async def submit_answer(
        self,
        db: AsyncSession,
        submission_id: uuid.UUID,
        user_id: uuid.UUID,
        payload: VivaAnswerSubmitRequest
    ) -> VivaAnswerSubmitResponse:
        """Validate word count (>= 50 words) and record typed answer sequentially."""
        member_session = await db.scalar(select(VivaMemberSession).where(
            VivaMemberSession.submission_id == submission_id,
            VivaMemberSession.student_id == user_id,
        ).with_for_update())
        if member_session:
            return await self._submit_member_answer(db, member_session, payload)
        stmt = (
            select(VivaTranscript)
            .where(VivaTranscript.submission_id == submission_id)
            .options(selectinload(VivaTranscript.submission))
            .with_for_update()
        )
        res = await db.execute(stmt)
        transcript = res.scalar_one_or_none()
        if not transcript or transcript.submission.user_id != user_id:
            raise VivaSessionNotFoundException(str(submission_id))

        qa_data = dict(transcript.questions_answers)
        answers = dict(qa_data.get("answers", {}))
        if payload.question_id in answers:
            saved = answers[payload.question_id]
            if saved.get("answer_text") != payload.answer_text:
                raise VivaQuestionMismatchException()
            if transcript.status in {"COMPLETED", "TIMEOUT"}:
                return VivaAnswerSubmitResponse(
                    session_id=transcript.id, is_completed=True, next_question=None,
                    status=transcript.status, message="Viva answer was already accepted and sealed.",
                )
            next_index = int(qa_data.get("current_index", 1))
            questions = qa_data.get("questions", [])
            next_q = VivaQuestionSchema(**questions[next_index - 1]) if 1 <= next_index <= len(questions) else None
            return VivaAnswerSubmitResponse(
                session_id=transcript.id, is_completed=next_q is None, next_question=next_q,
                status=transcript.status, message="Viva answer was already accepted.",
            )
        if transcript.status in {"COMPLETED", "TIMEOUT"}:
            raise VivaSessionCompletedException()
        if transcript.status != "IN_PROGRESS":
            raise VivaSessionNotActiveException()

        now = datetime.now(timezone.utc)
        total_questions = qa_data.get("total_questions", 3)
        total_duration_seconds = transcript.duration_seconds or total_questions * 300

        # Enforce countdown deadline
        elapsed = (now - transcript.started_at).total_seconds()
        if elapsed >= total_duration_seconds:
            self._seal_transcript(transcript, "TIMEOUT", now)
            transcript.submission.status = "VIVA_COMPLETED"
            await db.commit()
            raise VivaTimeoutException()

        # Enforce sequential question matching
        curr_idx = qa_data.get("current_index", 1)
        questions = qa_data.get("questions", [])
        if questions and curr_idx <= len(questions):
            expected_q_id = questions[curr_idx - 1].get("id")
            if expected_q_id and payload.question_id != expected_q_id:
                raise VivaQuestionMismatchException()

        # Enforce Minimum 50 words (BR-VIVA / E-1)
        words = payload.answer_text.strip().split()
        if len(words) < 50:
            raise VivaAnswerWordCountException(word_count=len(words), min_words=50)

        # Record answer
        answers[payload.question_id] = {
            "answer_text": payload.answer_text,
            "time_spent_seconds": payload.time_spent_seconds,
            "submitted_at": now.isoformat()
        }
        qa_data["answers"] = answers

        if curr_idx < total_questions:
            if curr_idx >= len(questions):
                raise VivaSessionNotActiveException()
            qa_data["current_index"] = curr_idx + 1
            transcript.questions_answers = qa_data
            transcript.current_question_index = curr_idx + 1
            await db.commit()

            questions = qa_data.get("questions", [])
            next_q_raw = questions[curr_idx]
            next_q = VivaQuestionSchema(**next_q_raw)

            return VivaAnswerSubmitResponse(
                session_id=transcript.id,
                is_completed=False,
                next_question=next_q,
                status="IN_PROGRESS",
                message="Answer recorded successfully. Proceed to the next question."
            )
        else:
            # Final Question Answered -> Complete and Seal
            transcript.questions_answers = qa_data
            self._seal_transcript(transcript, "COMPLETED", now)
            transcript.submission.status = "VIVA_COMPLETED"
            await db.commit()

            return VivaAnswerSubmitResponse(
                session_id=transcript.id,
                is_completed=True,
                next_question=None,
                status="COMPLETED",
                message="Viva defense session completed and sealed for grading."
            )

    async def record_security_violation(
        self,
        db: AsyncSession,
        submission_id: uuid.UUID,
        user_id: uuid.UUID,
        violation_type: str,
        details: dict
    ) -> bool:
        """Log integrity violations such as PASTE_ATTEMPT (E-9) or WINDOW_BLUR (E-VIVA-01)."""
        member_session = await db.scalar(select(VivaMemberSession).where(
            VivaMemberSession.submission_id == submission_id,
            VivaMemberSession.student_id == user_id,
        ).with_for_update())
        if member_session:
            if member_session.status != "IN_PROGRESS" or member_session.sealed_at is not None:
                return False
            now = datetime.now(timezone.utc)
            if not member_session.deadline_at or now >= member_session.deadline_at:
                self._seal_member_session(member_session, "EXPIRED", now)
                await self._enqueue_member_notification(db, member_session, "assessment.viva_member_expired")
                await self._finish_group_submission_if_all_sealed(db, submission_id)
                await db.commit()
                return False
            logs = list(member_session.violation_logs or [])
            logs.append({"type": violation_type, "timestamp": now.isoformat(), "sequence": len(logs) + 1, "details": details or {}})
            member_session.violation_logs = logs
            await db.commit()
            return True
        stmt = (
            select(VivaTranscript)
            .where(VivaTranscript.submission_id == submission_id)
            .options(selectinload(VivaTranscript.submission))
            .with_for_update()
        )
        res = await db.execute(stmt)
        transcript = res.scalar_one_or_none()
        if not transcript or transcript.submission.user_id != user_id:
            return False

        if transcript.status != "IN_PROGRESS" or transcript.sealed_at is not None:
            return False
        duration = transcript.duration_seconds or int((transcript.questions_answers or {}).get("total_questions", 3)) * 300
        if transcript.started_at and duration:
            now = datetime.now(timezone.utc)
            if (now - transcript.started_at).total_seconds() >= duration:
                self._seal_transcript(transcript, "TIMEOUT", now)
                transcript.submission.status = "VIVA_COMPLETED"
                await db.commit()
                return False
        logs = list(transcript.violation_logs or [])
        logs.append({
            "type": violation_type,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "sequence": len(logs) + 1,
            "details": details or {}
        })
        transcript.violation_logs = logs
        await db.commit()
        return True

    async def timeout_session(
        self,
        db: AsyncSession,
        submission_id: uuid.UUID,
        user_id: uuid.UUID,
        payload: Optional[VivaTimeoutRequest] = None
    ) -> VivaAnswerSubmitResponse:
        """Finalize and seal a Viva session upon countdown expiration (Subflow A-1)."""
        member_session = await db.scalar(select(VivaMemberSession).where(
            VivaMemberSession.submission_id == submission_id,
            VivaMemberSession.student_id == user_id,
        ).with_for_update())
        if member_session:
            if member_session.status in {"COMPLETED", "EXPIRED"}:
                return VivaAnswerSubmitResponse(session_id=member_session.id, is_completed=True, next_question=None, status=member_session.status, message="Phiên vấn đáp cá nhân đã được niêm phong.")
            if member_session.status != "IN_PROGRESS":
                raise VivaSessionNotActiveException()
            now = datetime.now(timezone.utc)
            if not member_session.deadline_at or now < member_session.deadline_at:
                raise VivaTimeoutNotReachedException()
            qa_data = dict(member_session.questions_answers or {})
            if payload and payload.question_id and payload.answer_text and payload.answer_text.strip():
                answers = dict(qa_data.get("answers", {}))
                current = int(qa_data.get("current_index", 1))
                questions = qa_data.get("questions", [])
                expected_id = questions[current - 1].get("id") if 1 <= current <= len(questions) else None
                if payload.question_id == expected_id and payload.question_id not in answers:
                    answers[payload.question_id] = {"answer_text": payload.answer_text.strip(), "time_spent_seconds": payload.time_spent_seconds, "submitted_at": now.isoformat(), "auto_saved_on_timeout": True}
                    qa_data["answers"] = answers
                    member_session.questions_answers = qa_data
            self._seal_member_session(member_session, "EXPIRED", now)
            await self._enqueue_member_notification(db, member_session, "assessment.viva_member_expired")
            await self._finish_group_submission_if_all_sealed(db, submission_id)
            await db.commit()
            return VivaAnswerSubmitResponse(session_id=member_session.id, is_completed=True, next_question=None, status="EXPIRED", message="Hết thời gian; câu trả lời dở dang đã được tự lưu và niêm phong.")
        stmt = (
            select(VivaTranscript)
            .where(VivaTranscript.submission_id == submission_id)
            .options(selectinload(VivaTranscript.submission))
            .with_for_update()
        )
        res = await db.execute(stmt)
        transcript = res.scalar_one_or_none()
        if not transcript or transcript.submission.user_id != user_id:
            raise VivaSessionNotFoundException(str(submission_id))

        if transcript.status in {"COMPLETED", "TIMEOUT"}:
            return VivaAnswerSubmitResponse(
                session_id=transcript.id,
                is_completed=True,
                next_question=None,
                status=transcript.status,
                message="Viva defense session has already been sealed."
            )

        now = datetime.now(timezone.utc)
        if transcript.status != "IN_PROGRESS":
            raise VivaSessionNotActiveException()
        duration = transcript.duration_seconds or int((transcript.questions_answers or {}).get("total_questions", 3)) * 300
        if not transcript.started_at or (now - transcript.started_at).total_seconds() < duration:
            raise VivaTimeoutNotReachedException()
        qa_data = dict(transcript.questions_answers)
        if payload and payload.question_id and payload.answer_text and payload.answer_text.strip():
            answers = dict(qa_data.get("answers", {}))
            current_index = int(qa_data.get("current_index", 1))
            questions = qa_data.get("questions", [])
            expected_id = questions[current_index - 1].get("id") if 1 <= current_index <= len(questions) else None
            if payload.question_id == expected_id and payload.question_id not in answers:
                answers[payload.question_id] = {
                    "answer_text": payload.answer_text.strip(),
                    "time_spent_seconds": payload.time_spent_seconds,
                    "submitted_at": now.isoformat(),
                    "auto_saved_on_timeout": True,
                }
                qa_data["answers"] = answers
                transcript.questions_answers = qa_data

        self._seal_transcript(transcript, "TIMEOUT", now)
        transcript.submission.status = "VIVA_COMPLETED"
        await db.commit()

        return VivaAnswerSubmitResponse(
            session_id=transcript.id,
            is_completed=True,
            next_question=None,
            status="TIMEOUT",
            message="Viva time limit expired. Partial answers have been automatically sealed."
        )
