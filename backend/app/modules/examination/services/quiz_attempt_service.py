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

from datetime import datetime, timedelta, timezone
import hmac
import inspect
from typing import Optional
import uuid
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.public_api import CoursePublicService
from app.modules.examination.enums import GradeReleasePolicy, LateEntryPolicy, QuizStatus, SecurityMode, SubmissionStatus
from app.modules.examination.exceptions import (
    ExamClosedException, ExaminationForbiddenException, ExaminationNotFoundException,
    ExaminationStateException, InsufficientQuestionsException, InvalidPasscodeException,
)
from app.modules.examination.models import Quiz, QuizSubmission
from app.modules.examination.repository import ExaminationRepository
from app.modules.examination.schemas import (
    ActiveSessionResponse, AttemptStartRequest, AttemptStartResponse, SubmitAttemptRequest, SubmitAttemptResponse,
)
from app.modules.examination.security_rules import (
    assert_within_grace_period, compute_effective_deadline, hash_exam_passcode, is_within_grace_period, verify_exam_passcode,
)
from app.modules.examination.snapshot import build_attempt_question_snapshots
from app.modules.examination.services.helpers import _ensure_utc, _to_attempt_question_response, resolve_grade_release_window
from app.modules.system.models import User

class QuizAttemptServiceMixin:
    db: AsyncSession
    repo: ExaminationRepository
    course_api: CoursePublicService
    course_api: CoursePublicService

    async def start_attempt(
        self,
        quiz_id: uuid.UUID,
        payload: AttemptStartRequest,
        actor: User,
        client_ip: Optional[str] = None,
        now: Optional[datetime] = None,
    ) -> AttemptStartResponse:
        """
        Idempotent exam entry (T2-P-M4-03):
        - Enforces course membership, PUBLISHED status, exam window, and room passcode.
          IP range filtering is intentionally outside the current product contract.
        - Resumes an active IN_PROGRESS attempt if not yet expired (`resumed = True`).
        - Otherwise enforces `max_attempts`, freezes Tier-2 shuffled snapshot (`BR-EXAM-02`),
          and computes server-locked `expires_at` (`BR-08`).
        """
        quiz = await self.repo.get_quiz_by_id(quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")

        await self._assert_course_member(quiz.course_id, actor)

        # Attendance eligibility is an explicit, course-configured policy.  The
        # default is advisory; denial only occurs when the instructor enabled
        # enforcement in attendance.course_policies (BR-ATT-06).
        policy = None
        policy_result = self.db.execute(text("""
            SELECT exam_ban_enabled, absence_threshold_percent, count_excused_as_present
            FROM attendance.course_policies WHERE course_id=:course
        """), {"course": quiz.course_id})
        if inspect.isawaitable(policy_result):
            policy_result = await policy_result
            mapped = policy_result.mappings()
            policy = mapped.first() if hasattr(mapped, "first") else None
        if policy and policy["exam_ban_enabled"]:
            stats = (await self.db.execute(text("""
                SELECT COUNT(*) FILTER (WHERE s.status='CLOSED') AS total,
                       COUNT(*) FILTER (WHERE s.status='CLOSED' AND
                         (r.status IN ('PRESENT','LATE') OR
                          (r.status='ABSENT_EXCUSED' AND :count_excused))) AS attended
                FROM attendance.sessions s
                LEFT JOIN attendance.records r ON r.session_id=s.id AND r.student_id=:student
                WHERE s.course_id=:course
            """), {"course": quiz.course_id, "student": actor.id,
                   "count_excused": policy["count_excused_as_present"]})).mappings().one()
            total, attended = int(stats["total"] or 0), int(stats["attended"] or 0)
            absence_pct = 0 if total == 0 else ((total - attended) * 100 / total)
            if absence_pct > float(policy["absence_threshold_percent"]):
                raise ExaminationStateException(
                    "Bạn chưa đủ điều kiện dự thi theo chính sách chuyên cần của học phần.",
                    code="E-EXAM-BANNED",
                )

        slot_lock = getattr(type(self.repo), "lock_quiz_attempt_slot", None)
        if slot_lock is not None:
            await self.repo.lock_quiz_attempt_slot(quiz.id, actor.id)

        if quiz.status == QuizStatus.DRAFT.value:
            raise ExaminationStateException("Kỳ thi hiện đang ở trạng thái bản nháp, chưa được xuất bản.", code="E-EXAM-DRAFT")
        if quiz.status != QuizStatus.PUBLISHED.value:
            raise ExamClosedException("Kỳ thi đã đóng hoặc không mở cho phép làm bài.")

        current_time = _ensure_utc(now or datetime.now(timezone.utc))
        avail_from = _ensure_utc(quiz.available_from)
        avail_until = _ensure_utc(quiz.available_until)
        entry_deadline = avail_until + timedelta(minutes=getattr(quiz, "late_entry_minutes", None) or 0)
        if current_time < avail_from or current_time >= entry_deadline:
            raise ExamClosedException("Ngoai khung gio mo de thi cho phep.")

        # Check for an existing IN_PROGRESS submission (Idempotent Resume Exam) BEFORE passcode check
        existing = await self.repo.get_in_progress_submission(quiz.id, actor.id)
        if existing is not None:
            exp_utc = (
                _ensure_utc(existing.expires_at)
                if existing.expires_at is not None
                else avail_until
            )
            attempt_mode = getattr(existing, "tutor_security_mode", None) or quiz.security_mode
            in_grace = attempt_mode != SecurityMode.PRACTICE.value and is_within_grace_period(current_time, exp_utc)
            if current_time < exp_utc or in_grace:
                attempt_qs = await self.repo.list_attempt_questions(existing.id)
                remaining = max(0, int((exp_utc - current_time).total_seconds()))
                return AttemptStartResponse(
                    submission_id=existing.id,
                    quiz_id=quiz.id,
                    attempt_number=existing.attempt_number,
                    resumed=True,
                    status=SubmissionStatus(existing.status),
                    started_at=existing.started_at,
                    expires_at=exp_utc,
                    remaining_seconds=remaining,
                    seq_num=existing.seq_num,
                    student_answers=dict(existing.student_answers or {}),
                    flagged_questions=list(existing.flagged_questions or []),
                    security_mode=SecurityMode(quiz.security_mode),
                    strict_mode_enabled=bool(getattr(quiz, "strict_mode_enabled", True)),
                    is_ai_locked=attempt_mode != SecurityMode.PRACTICE.value,
                    questions=[_to_attempt_question_response(aq) for aq in attempt_qs],
                )
            # Previous in-progress attempt expired -> auto-grade it before opening a new one
            old_qs = await self.repo.list_attempt_questions(existing.id)
            old_score, _, _ = self._evaluate_submission(
                old_qs, dict(existing.student_answers or {})
            )
            existing.submitted_at = exp_utc
            existing.auto_score = old_score
            existing.final_score = old_score
            existing.status = SubmissionStatus.TIMED_OUT.value
            await self.db.flush()

        # Verify passcode only when starting a new attempt (resuming active IN_PROGRESS skips passcode)
        if quiz.passcode_hash or quiz.passcode:
            provided = (payload.passcode or "").strip()
            valid = await verify_exam_passcode(quiz.passcode_hash, provided)
            if not quiz.passcode_hash and quiz.passcode:
                valid = bool(provided) and hmac.compare_digest(provided.upper(), quiz.passcode.upper())
                if valid:
                    quiz.passcode_hash = await hash_exam_passcode(quiz.passcode)
                    quiz.passcode = None
            if not provided or not valid:
                raise InvalidPasscodeException()

        # Check attempt quota against max_attempts
        used_attempts = await self.repo.count_user_attempts(quiz.id, actor.id)
        if used_attempts >= quiz.max_attempts:
            raise ExaminationStateException(
                f"Bạn đã sử dụng hết {quiz.max_attempts} lượt làm bài cho phép.",
                code="E-EXAM-MAX-ATTEMPTS",
            )

        tier1_questions = await self.repo.list_quiz_questions(quiz.id)
        if not tier1_questions:
            raise InsufficientQuestionsException(
                detail="De thi chua co cau hoi Snapshot de bat dau lam bai.",
                requested=1,
                available=0,
            )

        expires_at = compute_effective_deadline(
            started_at=current_time,
            time_limit_mins=quiz.time_limit_mins,
            available_until=avail_until,
            late_entry_minutes=getattr(quiz, "late_entry_minutes", None) or 0,
            late_entry_policy=getattr(quiz, "late_entry_policy", None) or LateEntryPolicy.SHRINK_TO_CLOSE.value,
        )

        if hasattr(self.repo, "lock_tutor_actor"):
            await self.repo.lock_tutor_actor(actor.id)

        submission = QuizSubmission(
            quiz_id=quiz.id,
            user_id=actor.id,
            attempt_number=used_attempts + 1,
            started_at=current_time,
            expires_at=expires_at,
            seq_num=0,
            student_answers={},
            flagged_questions=[],
            client_ip=client_ip,
            tab_blur_count=0,
            fullscreen_exit_count=0,
            violation_logs=[],
            status=SubmissionStatus.IN_PROGRESS.value,
            tutor_security_mode=quiz.security_mode,
        )
        await self.repo.create_submission(submission)
        if quiz.security_mode != SecurityMode.PRACTICE.value and hasattr(self.repo, "advance_tutor_epoch"):
            await self.repo.advance_tutor_epoch(actor.id)
        await self.repo.append_attempt_activity(
            submission.id, "STARTED", actor_id=actor.id,
            metadata={"attempt_number": submission.attempt_number},
        )

        tier2_questions = build_attempt_question_snapshots(
            quiz_questions=tier1_questions,
            submission_id=submission.id,
            shuffle_questions=quiz.shuffle_questions,
            shuffle_options=quiz.shuffle_options,
        )
        await self.repo.bulk_create_attempt_questions(tier2_questions)

        remaining = max(0, int((expires_at - current_time).total_seconds()))
        return AttemptStartResponse(
            submission_id=submission.id,
            quiz_id=quiz.id,
            attempt_number=submission.attempt_number,
            resumed=False,
            status=SubmissionStatus(submission.status),
            started_at=submission.started_at,
            expires_at=expires_at,
            remaining_seconds=remaining,
            seq_num=submission.seq_num,
            student_answers={},
            flagged_questions=[],
            security_mode=SecurityMode(quiz.security_mode),
            strict_mode_enabled=bool(getattr(quiz, "strict_mode_enabled", True)),
            is_ai_locked=quiz.security_mode != SecurityMode.PRACTICE.value,
            questions=[_to_attempt_question_response(aq) for aq in tier2_questions],
        )


    async def submit_attempt(
        self,
        submission_id: uuid.UUID,
        payload: Optional[SubmitAttemptRequest],
        actor: User,
        now: Optional[datetime] = None,
    ) -> SubmitAttemptResponse:
        """Finalize attempt, auto-score with scoring.py (BR-13), and emit Outbox event."""
        if hasattr(self.repo, "lock_tutor_actor"):
            await self.repo.lock_tutor_actor(actor.id)
        get_locked_submission = getattr(type(self.repo), "get_submission_by_id_for_update", None)
        if get_locked_submission is not None:
            submission = await self.repo.get_submission_by_id_for_update(submission_id)
        else:
            submission = await self.repo.get_submission_by_id(submission_id)
        if submission is None:
            raise ExaminationNotFoundException("Khong tim thay phien lam bai.")
        if submission.user_id != actor.id:
            raise ExaminationForbiddenException("Ban khong phai chu so huu phien lam bai nay.")
        quiz = None
        if hasattr(self.repo, "get_quiz_by_id"):
            res = self.repo.get_quiz_by_id(submission.quiz_id)
            if hasattr(res, "__await__"):
                quiz = await res
            elif isinstance(res, Quiz):
                quiz = res
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")

        current_time = _ensure_utc(now or datetime.now(timezone.utc))
        if submission.status != SubmissionStatus.IN_PROGRESS.value:
            release_info = resolve_grade_release_window(
                policy=quiz.grade_release_policy,
                submitted_at=submission.submitted_at or submission.started_at,
                available_until=quiz.available_until,
                grades_published_at=quiz.grades_published_at,
                now=current_time,
            )
            grades_visible = release_info.grades_visible and not (
                submission.is_flagged and not submission.review_decision
            )
            return SubmitAttemptResponse(
                submission_id=submission.id,
                quiz_id=quiz.id,
                status=SubmissionStatus(submission.status),
                submitted_at=submission.submitted_at or submission.started_at,
                grades_visible=grades_visible,
                auto_score=submission.auto_score if grades_visible else None,
                final_score=submission.final_score if grades_visible else None,
            )

        if submission.expires_at is not None:
            assert_within_grace_period(current_time, submission.expires_at)

        if payload is not None:
            if payload.answers is not None:
                submission.student_answers = payload.answers
            if payload.flagged_questions is not None:
                submission.flagged_questions = payload.flagged_questions

        attempt_qs = await self.repo.list_attempt_questions(submission.id)
        score, _, outcomes = self._evaluate_submission(
            attempt_qs, dict(submission.student_answers or {})
        )

        submission.submitted_at = current_time
        submission.auto_score = score
        submission.final_score = score
        submission.status = SubmissionStatus.AUTO_GRADED.value
        await self.db.flush()
        await self.repo.append_attempt_activity(
            submission.id, "SUBMITTED", actor_id=actor.id,
            metadata={"seq_num": submission.seq_num},
        )

        best_score = await self.repo.get_best_score_for_user(quiz.id, actor.id)
        await self.repo.enqueue_outbox_event(
            event_type="examination.quiz_completed",
            aggregate_type="QuizSubmission",
            aggregate_id=submission.id,
            payload={
                "course_id": str(quiz.course_id),
                "quiz_id": str(quiz.id),
                "submission_id": str(submission.id),
                "user_id": str(actor.id),
                "attempt_number": submission.attempt_number,
                "auto_score": float(score),
                "final_score": float(score),
                "best_score": float(best_score if best_score is not None else score),
                "submitted_at": current_time.isoformat(),
                "question_outcomes": outcomes,
            },
        )

        release_info = resolve_grade_release_window(
            policy=quiz.grade_release_policy,
            submitted_at=submission.submitted_at,
            available_until=quiz.available_until,
            grades_published_at=quiz.grades_published_at,
            now=current_time,
        )
        grades_visible = release_info.grades_visible and not (
            submission.is_flagged and not submission.review_decision
        )
        if grades_visible and quiz.grade_release_policy == GradeReleasePolicy.IMMEDIATE.value:
            await self._emit_grade_revision(
                quiz, submission,
                actor_id=actor.id,
                reason="Đồng bộ điểm tức thì khi nộp bài (IMMEDIATE)",
            )
        return SubmitAttemptResponse(
            submission_id=submission.id,
            quiz_id=quiz.id,
            status=SubmissionStatus(submission.status),
            submitted_at=current_time,
            grades_visible=grades_visible,
            auto_score=submission.auto_score if grades_visible else None,
            final_score=submission.final_score if grades_visible else None,
        )


    async def get_active_session(
        self,
        quiz_id: uuid.UUID,
        actor: User,
        now: Optional[datetime] = None,
    ) -> ActiveSessionResponse:
        """Return whether the current user has an active IN_PROGRESS session on `quiz_id` (E-13)."""
        quiz = await self.repo.get_quiz_by_id(quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")

        await self._assert_course_member(quiz.course_id, actor)
        current_time = _ensure_utc(now or datetime.now(timezone.utc))

        sub = await self.repo.get_in_progress_submission(quiz.id, actor.id)
        if sub is None:
            return ActiveSessionResponse(
                has_active_session=False,
                quiz_id=quiz.id,
            )

        exp_utc = (
            _ensure_utc(sub.expires_at)
            if sub.expires_at is not None
            else _ensure_utc(quiz.available_until)
        )
        attempt_mode = getattr(sub, "tutor_security_mode", None) or quiz.security_mode
        in_grace = attempt_mode != SecurityMode.PRACTICE.value and is_within_grace_period(current_time, exp_utc)
        if current_time >= exp_utc and not in_grace:
            return ActiveSessionResponse(
                has_active_session=False,
                quiz_id=quiz.id,
            )

        return ActiveSessionResponse(
            has_active_session=True,
            quiz_id=quiz.id,
            submission_id=sub.id,
            expires_at=exp_utc,
        )
