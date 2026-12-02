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

"""Business logic service for Examination Context (T2-P-M4-01 & T2-P-M4-02)."""

from copy import deepcopy
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import hmac
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple
import uuid
import inspect
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.enums import BloomLevel, ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.examination.enums import (
    GradeReleasePolicy,
    LateEntryPolicy,
    QuestionType,
    QuizStatus,
    RegradeScope,
    RegradeStatus,
    SecurityMode,
    SubmissionStatus,
)
from app.modules.examination.exceptions import (
    ExamClosedException,
    ExaminationForbiddenException,
    ExaminationNotFoundException,
    ExaminationStateException,
    ExaminationValidationException,
    InsufficientQuestionsException,
    InvalidPasscodeException,
    RegradeWindowExpiredException,
)
from app.modules.examination.models import (
    Question,
    QuestionBank,
    QuestionFolder,
    Quiz,
    QuizAttemptQuestion,
    QuizQuestion,
    QuizRegrade,
    QuizSubmission,
    ManualScoreAdjustment,
)
from app.modules.examination.repository import ExaminationRepository
from app.modules.system.models import UserNotification
from app.modules.examination.schemas import (
    ActiveSessionResponse,
    AttemptQuestionResponse,
    AttemptResultResponse,
    AttemptReviewSummaryResponse,
    ExamMonitorStudentResponse,
    AttemptStartRequest,
    AttemptStartResponse,
    AutosaveRequest,
    AutosaveResponse,
    DrawRuleSchema,
    ExtractionBatchSaveRequest,
    ExtractionPreviewResponse,
    FinalizeReviewRequest,
    ForceStopAttemptRequest,
    ForceStopAttemptResponse,
    PasscodeRegenerateResponse,
    PublishGradesResponse,
    QuestionBankCreate,
    QuestionBankResponse,
    QuestionCreate,
    QuestionDeleteResponse,
    QuestionFolderCreate,
    QuestionFolderResponse,
    QuestionFolderStatsItem,
    QuestionFolderStatsResponse,
    QuestionOptionSchema,
    QuestionResponse,
    QuestionUpdate,
    QuizCreate,
    QuizDetailResponse,
    QuizMatrixRuleSchema,
    QuizQuestionSnapshotResponse,
    QuizSettingsUpdate,
    QuizSummaryResponse,
    RegradeCreateRequest,
    RegradeReviewRequest,
    RegradeReviewResponse,
    ManualScoreAdjustmentRequest,
    ManualScoreAdjustmentResponse,
    RegradeSummaryResponse,
    ResultQuestionAnalysis,
    SubmitAttemptRequest,
    SubmitAttemptResponse,
    ViolationRecordRequest,
    ViolationRecordResponse,
    _validate_question_options,
)
from app.modules.examination.scoring import (
    compute_quiz_score_scale_10,
    score_question_from_snapshot,
)
from app.modules.examination.security_rules import (
    assert_within_grace_period,
    compute_effective_deadline,
    generate_passcode,
    hash_exam_passcode,
    verify_exam_passcode,
    validate_exam_window,
)
from app.modules.examination.extractor_service import QuestionExtractorService
from app.modules.examination.snapshot import (
    DrawRule,
    MatrixRule,
    build_attempt_question_snapshots,
    build_quiz_question_snapshots,
    normalize_options_snapshot,
    sanitize_options_for_student,
    select_questions_by_draw_rules,
    select_questions_by_matrix,
)
from app.modules.system.models import User

REGRADE_WINDOW_HOURS = 48

from app.modules.examination.services.helpers import (
    GradeReleaseWindow, _ensure_utc, resolve_grade_release_window, _normalize_selected_keys,
    _apply_regrade_key_update, _to_attempt_question_response, _to_regrade_summary,
    _is_system_admin, _serialize_options, _validate_security_and_attempts,
    _to_question_response, _to_quiz_summary, _to_quiz_question_response,
)

class QuizRegradeServiceMixin:
    db: AsyncSession
    repo: ExaminationRepository
    course_api: CoursePublicService

    async def create_regrade_request(
        self,
        submission_id: uuid.UUID,
        payload: RegradeCreateRequest,
        actor: User,
        now: Optional[datetime] = None,
    ) -> RegradeSummaryResponse:
        """Create a per-question regrade request within 48h of grade release (E-REG-01)."""
        submission = await self.repo.get_submission_by_id(submission_id)
        if submission is None:
            raise ExaminationNotFoundException("Khong tim thay bai lam.")
        if submission.user_id != actor.id:
            raise ExaminationForbiddenException("Chi thi sinh nop bai moi duoc gui don phuc khao.")
        if submission.status == SubmissionStatus.IN_PROGRESS.value:
            raise ExaminationStateException("Bai thi chua duoc nop, khong the phuc khao.")

        quiz = None
        if hasattr(self.repo, "get_quiz_by_id"):
            res = self.repo.get_quiz_by_id(submission.quiz_id)
            if hasattr(res, "__await__"):
                quiz = await res
            elif isinstance(res, Quiz):
                quiz = res
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")
        if quiz.security_mode == SecurityMode.PRACTICE.value:
            raise ExaminationStateException("Khong ho tro phuc khao doi voi bai luyen tap (Practice).")

        current_time = _ensure_utc(now or datetime.now(timezone.utc))
        release_info = resolve_grade_release_window(
            policy=quiz.grade_release_policy,
            submitted_at=submission.submitted_at,
            available_until=quiz.available_until,
            grades_published_at=quiz.grades_published_at,
            now=current_time,
        )
        if not release_info.grades_visible or release_info.regrade_deadline is None:
            raise ExaminationStateException(
                "Diem thi chua duoc cong bo, chua the gui don phuc khao."
            )
        if current_time > release_info.regrade_deadline:
            raise RegradeWindowExpiredException()

        aq = await self.repo.get_attempt_question_by_id(payload.attempt_question_id)
        if aq is None or aq.submission_id != submission.id:
            raise ExaminationNotFoundException(
                "Cau hoi can phuc khao khong thuoc bai lam nay."
            )

        existing = await self.repo.get_regrade_by_submission_and_question(
            submission.id,
            payload.attempt_question_id,
        )
        if existing is not None:
            raise ExaminationStateException(
                "Ban da gui don phuc khao cho cau hoi nay trong bai thi."
            )

        old_score = (
            submission.final_score
            if submission.final_score is not None
            else (submission.auto_score or Decimal("0.0"))
        )
        regrade = QuizRegrade(
            submission_id=submission.id,
            attempt_question_id=payload.attempt_question_id,
            student_reason=payload.student_reason,
            evidence_url=payload.evidence_url,
            regrade_scope=RegradeScope.SINGLE_STUDENT.value,
            status=RegradeStatus.PENDING.value,
            old_score=old_score,
            created_at=current_time,
        )
        await self.repo.create_regrade(regrade)
        submission.status = SubmissionStatus.REGRADE_PENDING.value
        await self.db.flush()

        return _to_regrade_summary(regrade)

    async def list_quiz_regrades(
        self,
        quiz_id: uuid.UUID,
        actor: User,
        status_filter: Optional[str] = None,
    ) -> List[RegradeSummaryResponse]:
        quiz = await self.repo.get_quiz_by_id(quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")
        await self._assert_instructor(quiz.course_id, actor)
        regrades = await self.repo.list_regrades_by_quiz(quiz.id, status_filter=status_filter)
        return [_to_regrade_summary(r) for r in regrades]


    async def review_regrade_request(
        self,
        regrade_id: uuid.UUID,
        payload: RegradeReviewRequest,
        actor: User,
        now: Optional[datetime] = None,
    ) -> RegradeReviewResponse:
        """
        Review a regrade request (T2-P-M4-04):
        - Rejects cleanly without altering scores.
        - Approves `SINGLE_STUDENT` by adjusting the target student's score and emitting Outbox.
        - Appeals can only change the requesting student's score.
        """
        regrade = await self.repo.get_regrade_by_id(regrade_id)
        if regrade is None:
            raise ExaminationNotFoundException("Khong tim thay don phuc khao.")
        if regrade.status != RegradeStatus.PENDING.value:
            raise ExaminationStateException("Don phuc khao nay da duoc xu ly truoc do.")

        submission = await self.repo.get_submission_by_id(regrade.submission_id)
        if submission is None:
            raise ExaminationNotFoundException("Khong tim thay bai lam lien ket.")
        quiz = None
        if hasattr(self.repo, "get_quiz_by_id"):
            res = self.repo.get_quiz_by_id(submission.quiz_id)
            if hasattr(res, "__await__"):
                quiz = await res
            elif isinstance(res, Quiz):
                quiz = res
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")

        await self._assert_instructor(quiz.course_id, actor)
        current_time = _ensure_utc(now or datetime.now(timezone.utc))

        if payload.regrade_scope != RegradeScope.SINGLE_STUDENT:
            raise ExaminationValidationException(
                detail="Phuc khao chi duoc xu ly cho mot sinh vien; khong ho tro cham lai ca lop.",
                field="regrade_scope",
            )

        # Case 1: Rejected
        if not payload.approved:
            regrade.status = RegradeStatus.REJECTED.value
            regrade.reviewer_feedback = payload.reviewer_feedback
            regrade.reviewed_by = actor.id
            regrade.reviewed_at = current_time
            await self.db.flush()

            sub_regrades = await self.repo.list_regrades_by_submission(submission.id)
            if not any(r.status == RegradeStatus.PENDING.value for r in sub_regrades):
                submission.status = SubmissionStatus.REGRADE_RESOLVED.value
                await self.db.flush()

            return RegradeReviewResponse(
                regrade=_to_regrade_summary(regrade),
                affected_submissions_count=0,
                closed_pending_regrades_count=0,
            )

        # Case 2: Approved — SINGLE_STUDENT
        if payload.regrade_scope == RegradeScope.SINGLE_STUDENT:
            if payload.new_score is None:
                raise ExaminationValidationException(
                    detail="Vui long cung cap diem so moi (new_score) khi duyet phuc khao ca nhan.",
                    field="new_score",
                )
            old_score = (
                submission.final_score
                if submission.final_score is not None
                else (submission.auto_score if submission.auto_score is not None else Decimal("0.0"))
            )
            regrade.regrade_scope = RegradeScope.SINGLE_STUDENT.value
            regrade.status = RegradeStatus.APPROVED.value
            regrade.new_score = payload.new_score
            regrade.reviewer_feedback = payload.reviewer_feedback
            regrade.reviewed_by = actor.id
            regrade.reviewed_at = current_time
            submission.final_score = payload.new_score
            await self.db.flush()

            sub_regrades = await self.repo.list_regrades_by_submission(submission.id)
            if not any(r.status == RegradeStatus.PENDING.value for r in sub_regrades):
                submission.status = SubmissionStatus.REGRADE_RESOLVED.value
                await self.db.flush()

            sub_qs = await self.repo.list_attempt_questions(submission.id)
            _, _, sub_outcomes = self._evaluate_submission(
                sub_qs, dict(submission.student_answers or {}),
                dict(getattr(submission, "manual_scores", None) or {}),
            )
            await self.repo.enqueue_outbox_event(
                event_type="examination.quiz_regraded",
                aggregate_type="QuizRegrade",
                aggregate_id=regrade.id,
                payload={
                    "course_id": str(quiz.course_id),
                    "quiz_id": str(quiz.id),
                    "regrade_id": str(regrade.id),
                    "regrade_scope": RegradeScope.SINGLE_STUDENT.value,
                    "affected_submissions": [
                        {
                            "submission_id": str(submission.id),
                            "user_id": str(submission.user_id),
                            "old_score": float(old_score),
                            "new_score": float(payload.new_score),
                            "question_outcomes": sub_outcomes,
                        }
                    ],
                },
            )
            await self._emit_grade_revision(
                quiz, submission, source_type="MANUAL", source_ref=regrade.id,
            )
            self.db.add(UserNotification(
                recipient_id=submission.user_id,
                course_id=quiz.course_id,
                event_type="EXAM_APPEAL_DECIDED",
                title="Yêu cầu phúc khảo đã được chấp thuận",
                body=f"Điểm bài thi được cập nhật từ {old_score} lên {payload.new_score}.",
                target_type="EXAM_SUBMISSION",
                target_id=submission.id,
                target_url=f"/courses/{quiz.course_id}/exams/{quiz.id}/result?submissionId={submission.id}",
                dedupe_key=f"exam-appeal-approved:{regrade.id}",
                payload={"regrade_id": str(regrade.id), "feedback": payload.reviewer_feedback,
                         "old_score": str(old_score), "new_score": str(payload.new_score)},
            ))
            return RegradeReviewResponse(
                regrade=_to_regrade_summary(regrade),
                affected_submissions_count=1,
                closed_pending_regrades_count=0,
            )

        raise ExaminationValidationException(
            detail="Phuc khao chi duoc xu ly cho mot sinh vien.",
            field="regrade_scope",
        )

    # ------------------------------------------------------------------
    # TV3 Extensions: Folder Stats, Violations & Alert Timeline Review
    # ------------------------------------------------------------------
