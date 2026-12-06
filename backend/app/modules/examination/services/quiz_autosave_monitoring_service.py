# A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

from datetime import datetime, timezone
from decimal import Decimal
from typing import List, Optional
import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.public_api import CoursePublicService
from app.modules.examination.enums import QuizStatus, SubmissionStatus
from app.modules.examination.exceptions import (
    ExamClosedException, ExaminationForbiddenException, ExaminationNotFoundException, ExaminationStateException,
)
from app.modules.examination.models import Quiz
from app.modules.examination.repository import ExaminationRepository
from app.modules.examination.schemas import (
    AttemptReviewSummaryResponse, AutosaveRequest, AutosaveResponse, ExamMonitorStudentResponse,
    FinalizeReviewRequest, ForceStopAttemptRequest, ForceStopAttemptResponse,
    ViolationRecordRequest, ViolationRecordResponse,
)
from app.modules.examination.security_rules import assert_within_grace_period
from app.modules.examination.services.helpers import _ensure_utc
from app.modules.system.models import User

class QuizAutosaveMonitoringServiceMixin:
    db: AsyncSession
    repo: ExaminationRepository
    course_api: CoursePublicService
    course_api: CoursePublicService

    async def autosave_attempt(
        self,
        submission_id: uuid.UUID,
        payload: AutosaveRequest,
        actor: User,
        now: Optional[datetime] = None,
    ) -> AutosaveResponse:
        """Monotonic `seq_num` autosave ingestion with 5-minute grace period (BR-AUTOSAVE-02)."""
        submission = await self.repo.get_submission_by_id(submission_id)
        if submission is None:
            raise ExaminationNotFoundException("Khong tim thay phien lam bai.")
        if submission.user_id != actor.id:
            raise ExaminationForbiddenException("Ban khong phai chu so huu phien lam bai nay.")
        if submission.status != SubmissionStatus.IN_PROGRESS.value:
            raise ExamClosedException("Phien lam bai da duoc nop hoac ket thuc.")

        current_time = _ensure_utc(now or datetime.now(timezone.utc))
        if submission.expires_at is not None:
            assert_within_grace_period(current_time, submission.expires_at)

        safe_violation_event = payload.violation_event
        if isinstance(safe_violation_event, dict) and safe_violation_event.get("type") == "AI_TUTOR_BLOCKED":
            safe_violation_event = None
        accepted = await self.repo.apply_autosave_if_newer(
            submission_id=submission.id,
            incoming_seq_num=payload.seq_num,
            student_answers=payload.answers,
            flagged_questions=payload.flagged_questions,
            tab_blur_delta=payload.tab_blur_delta,
            fullscreen_exit_delta=payload.fullscreen_exit_delta,
            violation_event=safe_violation_event,
        )

        refreshed = await self.repo.get_submission_by_id(submission.id)
        assert refreshed is not None
        if accepted:
            await self.db.refresh(refreshed)
            await self.repo.append_attempt_activity(
                submission.id, "AUTOSAVED", actor_id=actor.id,
                metadata={"seq_num": refreshed.seq_num},
            )

        quiz = None
        if hasattr(self.repo, "get_quiz_by_id"):
            res = self.repo.get_quiz_by_id(submission.quiz_id)
            if hasattr(res, "__await__"):
                quiz = await res
            elif isinstance(res, Quiz):
                quiz = res
        if quiz and quiz.strict_mode_enabled:
            if refreshed.strike_count >= quiz.max_strikes and not refreshed.is_flagged:
                refreshed.is_flagged = True
                await self.db.flush()

        exp_utc = (
            _ensure_utc(refreshed.expires_at)
            if refreshed.expires_at is not None
            else current_time
        )
        remaining = max(0, int((exp_utc - current_time).total_seconds()))
        return AutosaveResponse(
            submission_id=refreshed.id,
            accepted=accepted,
            seq_num=refreshed.seq_num,
            remaining_seconds=remaining,
            tab_blur_count=refreshed.tab_blur_count,
            fullscreen_exit_count=refreshed.fullscreen_exit_count,
            strike_count=getattr(refreshed, "strike_count", 0) or 0,
            is_flagged=bool(getattr(refreshed, "is_flagged", False)),
        )


    async def force_stop_attempt(
        self,
        submission_id: uuid.UUID,
        payload: ForceStopAttemptRequest,
        actor: User,
        now: Optional[datetime] = None,
    ) -> ForceStopAttemptResponse:
        """Close one active attempt from the server using its last persisted autosave."""
        submission = await self.repo.get_submission_by_id_for_update(submission_id)
        if submission is None:
            raise ExaminationNotFoundException("Khong tim thay phien lam bai.")
        quiz = await self.repo.get_quiz_by_id(submission.quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")
        await self._assert_instructor(quiz.course_id, actor)
        if submission.status != SubmissionStatus.IN_PROGRESS.value:
            raise ExaminationStateException("Chi co the dung phien thi dang lam.")
        attempt_qs = await self.repo.list_attempt_questions(submission.id)
        score, _, outcomes = self._evaluate_submission(
            attempt_qs, dict(submission.student_answers or {}),
            dict(getattr(submission, "manual_scores", None) or {}),
        )
        stopped_at = _ensure_utc(now or datetime.now(timezone.utc))
        submission.submitted_at = stopped_at
        submission.auto_score = score
        submission.final_score = score
        submission.status = SubmissionStatus.FORCE_STOPPED.value
        await self.db.flush()
        await self.repo.append_attempt_activity(
            submission.id, "FORCE_STOPPED", actor_id=actor.id,
            reason=payload.reason.strip(),
            metadata={"seq_num": submission.seq_num, "question_outcomes": outcomes},
        )
        await self.repo.enqueue_outbox_event(
            event_type="examination.attempt.stopped",
            aggregate_type="QuizSubmission",
            aggregate_id=submission.id,
            payload={"course_id": str(quiz.course_id), "quiz_id": str(quiz.id),
                     "submission_id": str(submission.id), "user_id": str(submission.user_id),
                     "actor_id": str(actor.id), "stopped_at": stopped_at.isoformat(),
                     "recipient_ids": [str(submission.user_id)],
                     "target_id": str(submission.id),
                     "target_url": f"/courses/{quiz.course_id}/exams/{quiz.id}/result?submissionId={submission.id}"},
        )
        return ForceStopAttemptResponse(
            submission_id=submission.id,
            status=SubmissionStatus.FORCE_STOPPED,
            submitted_at=stopped_at,
            auto_score=score,
            final_score=score,
        )


    async def record_attempt_violation(
        self,
        submission_id: uuid.UUID,
        payload: ViolationRecordRequest,
        actor: User,
    ) -> ViolationRecordResponse:
        """Record strict mode proctoring violation and trigger 3-strikes flag (T2-P-M4-03)."""
        submission = await self.repo.get_submission_by_id(submission_id)
        if submission is None:
            raise ExaminationNotFoundException("Khong tim thay phien lam bai.")
        if submission.user_id != actor.id and not _is_system_admin(actor):
            raise ExaminationForbiddenException("Ban khong phai chu so huu phien lam bai nay.")
        if submission.status != SubmissionStatus.IN_PROGRESS.value:
            raise ExamClosedException("Phien lam bai da ket thuc.")

        quiz = None
        if hasattr(self.repo, "get_quiz_by_id"):
            res = self.repo.get_quiz_by_id(submission.quiz_id)
            if hasattr(res, "__await__"):
                quiz = await res
            elif isinstance(res, Quiz):
                quiz = res

        max_strikes = getattr(quiz, "max_strikes", 3) if quiz else 3
        if max_strikes is None or max_strikes < 1:
            max_strikes = 3

        current_strikes = (getattr(submission, "strike_count", 0) or 0) + 1
        submission.strike_count = current_strikes
        if current_strikes >= max_strikes:
            submission.is_flagged = True

        log_event = {
            "type": payload.violation_type,
            "client_ts": payload.client_ts or datetime.now(timezone.utc).isoformat(),
            "strike": current_strikes,
        }
        logs = list(submission.violation_logs_json or [])
        logs.append(log_event)
        submission.violation_logs_json = logs
        submission.violation_logs = logs
        await self.repo.append_attempt_activity(
            submission.id, "VIOLATION", actor_id=actor.id,
            metadata={"violation_type": payload.violation_type, "strike": current_strikes},
        )

        await self.db.flush()
        return ViolationRecordResponse(
            strike_count=submission.strike_count,
            max_strikes=max_strikes,
            is_flagged=submission.is_flagged,
        )

    async def list_quiz_attempts(
        self,
        quiz_id: uuid.UUID,
        flagged_only: bool,
        actor: User,
    ) -> List[AttemptReviewSummaryResponse]:
        """List attempts for a quiz (Alert Timeline review) (T2-P-M4-04)."""
        quiz = await self.repo.get_quiz_by_id(quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")
        await self._assert_instructor(quiz.course_id, actor)

        records = await self.repo.list_quiz_submissions_with_users(quiz_id, flagged_only=flagged_only)
        results: List[AttemptReviewSummaryResponse] = []
        for sub, u in records:
            full_name = u.full_name.strip() if u and u.full_name else None
            results.append(
                AttemptReviewSummaryResponse(
                    id=sub.id,
                    quiz_id=sub.quiz_id,
                    user_id=sub.user_id,
                    student_name=full_name or "Sinh vien",
                    student_email=u.email if u else None,
                    attempt_number=sub.attempt_number,
                    strike_count=getattr(sub, "strike_count", 0) or 0,
                    is_flagged=getattr(sub, "is_flagged", False) or False,
                    auto_score=sub.auto_score,
                    final_score=sub.final_score,
                    status=sub.status,
                    review_decision=getattr(sub, "review_decision", None),
                    instructor_note=getattr(sub, "instructor_note", None),
                    violation_logs=list(getattr(sub, "violation_logs_json", None) or getattr(sub, "violation_logs", None) or []),
                    activity_timeline=await self.repo.list_attempt_activity(sub.id),
                    started_at=sub.started_at,
                    submitted_at=sub.submitted_at,
                )
            )
        return results

    async def get_quiz_monitor(self, quiz_id: uuid.UUID, actor: User) -> List[ExamMonitorStudentResponse]:
        """Merge the course roster with each student's most recent attempt."""
        attempts = await self.list_quiz_attempts(quiz_id, flagged_only=False, actor=actor)
        quiz = await self.repo.get_quiz_by_id(quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Không tìm thấy kỳ thi.")
        roster = await self.course_public.list_active_students(quiz.course_id)
        latest: dict[uuid.UUID, AttemptReviewSummaryResponse] = {}
        for attempt in attempts:
            previous = latest.get(attempt.user_id)
            if previous is None or attempt.attempt_number > previous.attempt_number:
                latest[attempt.user_id] = attempt
        results = []
        for student in roster:
            attempt = latest.get(student.user_id)
            timeline = attempt.activity_timeline if attempt else []
            last_ack = max((event.occurred_at for event in timeline
                            if event.event_type == "AUTOSAVED"), default=None)
            last_activity = max((event.occurred_at for event in timeline), default=None)
            results.append(ExamMonitorStudentResponse(
                user_id=student.user_id, user_code=student.user_code, full_name=student.full_name,
                status=attempt.status if attempt else "NOT_STARTED", attempt=attempt,
                last_ack_at=last_ack, last_activity_at=last_activity,
            ))
        return results

    async def finalize_attempt_review(
        self,
        submission_id: uuid.UUID,
        payload: FinalizeReviewRequest,
        actor: User,
    ) -> AttemptReviewSummaryResponse:
        """Instructor reviews flagged attempt or grades essay questions (T2-P-M4-04)."""
        get_locked_submission = getattr(type(self.repo), "get_submission_by_id_for_update", None)
        if get_locked_submission is not None:
            submission = await self.repo.get_submission_by_id_for_update(submission_id)
        else:
            submission = await self.repo.get_submission_by_id(submission_id)
        if submission is None:
            raise ExaminationNotFoundException("Khong tim thay phien lam bai.")

        quiz = await self.repo.get_quiz_by_id(submission.quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")
        await self._assert_instructor(quiz.course_id, actor)

        if submission.status == SubmissionStatus.FINALIZED.value:
            raise ExaminationStateException("Bai thi da duoc chot diem; khong the chot lai lan nua.")

        decision = payload.review_decision.upper()
        if decision not in ("ACCEPTED", "INVALIDATED"):
            raise ExaminationValidationException("review_decision phai la ACCEPTED hoac INVALIDATED.")

        attempt_questions = await self.repo.list_attempt_questions(submission.id)
        essay_questions = [aq for aq in attempt_questions if aq.question_type == QuestionType.ESSAY.value]
        if decision == "INVALIDATED":
            if not submission.is_flagged:
                raise ExaminationStateException("Chi bai thi co canh bao vi pham moi can phan quyet huy.")
            submission.final_score = Decimal("0.00")
            submission.manual_scores = {}
            submission.review_decision = "INVALIDATED"
        else:
            essay_ids = {str(aq.id) for aq in essay_questions}
            supplied_ids = set(payload.essay_scores)
            if supplied_ids - essay_ids:
                raise ExaminationValidationException("essay_scores chua cau tu luan khong thuoc bai thi.")
            if essay_ids - supplied_ids:
                raise ExaminationValidationException("Can cham diem day du cac cau tu luan truoc khi chot bai.")
            normalized_scores: Dict[str, str] = {}
            for aq in essay_questions:
                score = Decimal(str(payload.essay_scores[str(aq.id)]))
                if not score.is_finite() or score < 0 or score > aq.default_points:
                    raise ExaminationValidationException("Diem tu luan phai nam trong khoang 0 den diem toi da cua cau.")
                normalized_scores[str(aq.id)] = str(score)
            submission.manual_scores = normalized_scores
            if payload.essay_feedbacks:
                submission.essay_feedbacks = {
                    str(k): str(v).strip()[:2000]
                    for k, v in payload.essay_feedbacks.items()
                    if str(k) in essay_ids and str(v or "").strip()
                }
            if essay_questions:
                final_score, _, _ = self._evaluate_submission(
                    attempt_questions, dict(submission.student_answers or {}), normalized_scores
                )
                submission.final_score = final_score
            else:
                submission.final_score = submission.auto_score or Decimal("0.00")
            submission.review_decision = "ACCEPTED"

        submission.instructor_note = payload.instructor_note
        submission.status = SubmissionStatus.FINALIZED.value
        await self.db.flush()

        best_score = await self.repo.get_best_score_for_user(quiz.id, submission.user_id)
        await self.repo.enqueue_outbox_event(
            event_type="examination.quiz_review_finalized",
            aggregate_type="QuizSubmission",
            aggregate_id=submission.id,
            payload={
                "course_id": str(quiz.course_id),
                "quiz_id": str(quiz.id),
                "submission_id": str(submission.id),
                "user_id": str(submission.user_id),
                "review_decision": submission.review_decision,
                "final_score": float(submission.final_score),
                "best_score": float(best_score if best_score is not None else submission.final_score),
            },
        )
        await self._emit_grade_revision(quiz, submission)

        u_stmt = select(User).where(User.id == submission.user_id)
        u_res = await self.db.execute(u_stmt)
        u = u_res.scalar_one_or_none()
        full_name = u.full_name.strip() if u and u.full_name else None

        return AttemptReviewSummaryResponse(
            id=submission.id,
            quiz_id=submission.quiz_id,
            user_id=submission.user_id,
            student_name=full_name or "Sinh vien",
            student_email=u.email if u else None,
            attempt_number=getattr(submission, "attempt_number", 1) or 1,
            strike_count=getattr(submission, "strike_count", 0) or 0,
            is_flagged=getattr(submission, "is_flagged", False) or False,
            auto_score=submission.auto_score,
            final_score=submission.final_score,
            status=submission.status,
            review_decision=submission.review_decision,
            instructor_note=submission.instructor_note,
            violation_logs=list(submission.violation_logs_json or submission.violation_logs or []),
            started_at=getattr(submission, "started_at", None) or datetime.now(timezone.utc),
            submitted_at=submission.submitted_at,
        )
