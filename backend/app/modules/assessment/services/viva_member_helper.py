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

"""Helper functions for group Viva member sessions and transcript sealing."""

from datetime import datetime, timedelta, timezone
import hashlib
import json
import uuid
from typing import Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.assessment.exceptions import (
    VivaAnswerWordCountException,
    VivaQuestionMismatchException,
    VivaSessionCompletedException,
    VivaSessionNotActiveException,
    VivaSessionPreparingException,
    VivaTimeoutException,
    VivaTimeoutNotReachedException,
)
from app.modules.assessment.models import Assignment, AssignmentSubmission, VivaMemberSession, VivaTranscript
from app.modules.assessment.schemas import (
    VivaAnswerSubmitRequest,
    VivaAnswerSubmitResponse,
    VivaQuestionSchema,
    VivaStartResponse,
    VivaTimeoutRequest,
)
from app.modules.system.models import OutboxEvent


async def enqueue_member_notification(db: AsyncSession, session: VivaMemberSession, event_type: str) -> None:
    """Enqueue an outbox notification event for a Viva member session."""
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


def seal_transcript(transcript: VivaTranscript, status: str, sealed_at: datetime) -> None:
    """Seal an individual VivaTranscript with a SHA-256 evidence checksum."""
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


def seal_member_session(session: VivaMemberSession, status: str, sealed_at: datetime) -> None:
    """Seal a group VivaMemberSession with a SHA-256 evidence checksum."""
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


async def finish_group_submission_if_all_sealed(db: AsyncSession, submission_id: uuid.UUID) -> None:
    """Mark the parent submission VIVA_COMPLETED once every member session is sealed."""
    pending = await db.scalar(select(VivaMemberSession.id).where(
        VivaMemberSession.submission_id == submission_id,
        VivaMemberSession.status.notin_(("COMPLETED", "EXPIRED")),
    ).limit(1))
    if pending is None:
        submission = await db.get(AssignmentSubmission, submission_id)
        if submission:
            submission.status = "VIVA_COMPLETED"


async def start_member_session(db: AsyncSession, session: VivaMemberSession) -> VivaStartResponse:
    """Start or resume a group member Viva session, returning explicit status on FAILED/HUMAN_REVIEW."""
    if session.status in {"COMPLETED", "EXPIRED"}:
        raise VivaSessionCompletedException()
    if session.status in {"FAILED", "HUMAN_REVIEW"}:
        return VivaStartResponse(
            session_id=session.id, submission_id=session.submission_id,
            total_questions=session.question_count or 0, total_duration_seconds=0,
            remaining_seconds=0, current_question_index=0, question=None,
            status=session.status, violation_logs=session.violation_logs or [],
        )
    if session.status not in {"READY", "IN_PROGRESS"}:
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
        seal_member_session(session, "EXPIRED", now)
        await enqueue_member_notification(db, session, "assessment.viva_member_expired")
        await finish_group_submission_if_all_sealed(db, session.submission_id)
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


async def submit_member_answer(
    db: AsyncSession, session: VivaMemberSession, payload: VivaAnswerSubmitRequest
) -> VivaAnswerSubmitResponse:
    """Record a group member Viva answer and seal if final question."""
    qa_data = dict(session.questions_answers or {})
    answers = dict(qa_data.get("answers", {}))
    if payload.question_id in answers:
        previous = answers[payload.question_id]
        if previous.get("answer_text") != payload.answer_text:
            raise VivaQuestionMismatchException()
        if session.status in {"COMPLETED", "EXPIRED"}:
            return VivaAnswerSubmitResponse(
                session_id=session.id, is_completed=True, next_question=None,
                status=session.status, message="Câu trả lời đã được niêm phong.",
            )
    if session.status != "IN_PROGRESS":
        raise VivaSessionNotActiveException()
    now = datetime.now(timezone.utc)
    if not session.deadline_at or now >= session.deadline_at:
        seal_member_session(session, "EXPIRED", now)
        await finish_group_submission_if_all_sealed(db, session.submission_id)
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
    seal_member_session(session, "COMPLETED", now)
    await enqueue_member_notification(db, session, "assessment.viva_member_completed")
    await finish_group_submission_if_all_sealed(db, session.submission_id)
    await db.commit()
    return VivaAnswerSubmitResponse(
        session_id=session.id, is_completed=True, next_question=None,
        status="COMPLETED", message="Phiên vấn đáp cá nhân đã được niêm phong.",
    )


async def timeout_member_session(
    db: AsyncSession, member_session: VivaMemberSession, payload: Optional[VivaTimeoutRequest] = None
) -> VivaAnswerSubmitResponse:
    """Seal a timed-out group member Viva session, auto-saving partial answer if eligible."""
    if member_session.status in {"COMPLETED", "EXPIRED"}:
        return VivaAnswerSubmitResponse(
            session_id=member_session.id, is_completed=True, next_question=None,
            status=member_session.status, message="Phiên vấn đáp cá nhân đã được niêm phong.",
        )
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
            answers[payload.question_id] = {
                "answer_text": payload.answer_text.strip(),
                "time_spent_seconds": payload.time_spent_seconds,
                "submitted_at": now.isoformat(),
                "auto_saved_on_timeout": True,
            }
            qa_data["answers"] = answers
            member_session.questions_answers = qa_data
    seal_member_session(member_session, "EXPIRED", now)
    await enqueue_member_notification(db, member_session, "assessment.viva_member_expired")
    await finish_group_submission_if_all_sealed(db, member_session.submission_id)
    await db.commit()
    return VivaAnswerSubmitResponse(
        session_id=member_session.id, is_completed=True, next_question=None,
        status="EXPIRED", message="Hết thời gian; câu trả lời dở dang đã được tự lưu và niêm phong.",
    )
