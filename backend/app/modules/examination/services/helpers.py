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
from app.modules.examination.passcode_cipher import decrypt_exam_passcode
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


@dataclass(frozen=True)
class GradeReleaseWindow:
    """Resolved visibility and 48-hour regrade deadline for a quiz submission (BR-REG-02)."""

    grades_visible: bool
    release_timestamp: Optional[datetime]
    regrade_deadline: Optional[datetime]
    can_request_regrade: bool


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def resolve_grade_release_window(
    policy: str,
    submitted_at: Optional[datetime],
    available_until: datetime,
    grades_published_at: Optional[datetime],
    now: Optional[datetime] = None,
) -> GradeReleaseWindow:
    """
    Resolve grade visibility and the 48-hour regrade deadline per `grade_release_policy`:
    - IMMEDIATE   -> submitted_at
    - AFTER_CLOSE -> available_until
    - MANUAL      -> grades_published_at (must be non-null)
    """
    current = _ensure_utc(now or datetime.now(timezone.utc))
    release_ts: Optional[datetime] = None

    if policy == GradeReleasePolicy.IMMEDIATE.value:
        release_ts = _ensure_utc(submitted_at) if submitted_at is not None else None
    elif policy == GradeReleasePolicy.AFTER_CLOSE.value:
        release_ts = _ensure_utc(available_until)
    elif policy == GradeReleasePolicy.MANUAL.value:
        release_ts = (
            _ensure_utc(grades_published_at) if grades_published_at is not None else None
        )

    if release_ts is None:
        return GradeReleaseWindow(
            grades_visible=False,
            release_timestamp=None,
            regrade_deadline=None,
            can_request_regrade=False,
        )

    grades_visible = current >= release_ts
    regrade_deadline = release_ts + timedelta(hours=REGRADE_WINDOW_HOURS)
    can_request = grades_visible and current <= regrade_deadline
    return GradeReleaseWindow(
        grades_visible=grades_visible,
        release_timestamp=release_ts,
        regrade_deadline=regrade_deadline,
        can_request_regrade=can_request,
    )


def _normalize_selected_keys(raw_answer: Any) -> List[str]:
    if raw_answer is None:
        return []
    if isinstance(raw_answer, str):
        cleaned = raw_answer.strip().upper()
        return [cleaned] if cleaned else []
    if isinstance(raw_answer, Iterable):
        return [str(x).strip().upper() for x in raw_answer if str(x).strip()]
    return []


def _apply_regrade_key_update(
    options_snapshot: Sequence[Dict[str, Any]],
    correct_option_ids: Optional[Sequence[str]],
    award_full_question_credit: bool,
) -> List[Dict[str, Any]]:
    """
    Produce a new options_snapshot list with updated `is_correct` flags while preserving
    each student's shuffled order and display keys A-B-C-D.
    Matches against each option's stable `id` (or `key` fallback).
    """
    updated = deepcopy(list(options_snapshot))
    if award_full_question_credit:
        for opt in updated:
            opt["is_correct"] = True
        return updated

    target_ids = {str(x).strip() for x in (correct_option_ids or []) if str(x).strip()}
    for opt in updated:
        opt_id = str(opt.get("id") or "").strip()
        opt_key = str(opt.get("key") or "").strip()
        opt["is_correct"] = (opt_id in target_ids) or (opt_key in target_ids)
    return updated


def _to_attempt_question_response(aq: QuizAttemptQuestion) -> AttemptQuestionResponse:
    return AttemptQuestionResponse(
        id=aq.id,
        question_order=aq.question_order,
        question_type=QuestionType(aq.question_type),
        question_text=aq.question_text,
        options_snapshot=sanitize_options_for_student(aq.options_snapshot or []),
        default_points=aq.default_points,
    )


def _to_regrade_summary(regrade: QuizRegrade) -> RegradeSummaryResponse:
    return RegradeSummaryResponse(
        id=regrade.id,
        submission_id=regrade.submission_id,
        attempt_question_id=regrade.attempt_question_id,
        student_reason=regrade.student_reason,
        evidence_url=regrade.evidence_url,
        regrade_scope=RegradeScope(regrade.regrade_scope),
        status=RegradeStatus(regrade.status),
        old_score=regrade.old_score,
        new_score=regrade.new_score,
        reviewer_feedback=regrade.reviewer_feedback,
        reviewed_by=regrade.reviewed_by,
        reviewed_at=regrade.reviewed_at,
        created_at=regrade.created_at,
    )


def _is_system_admin(actor: User) -> bool:
    return (getattr(actor, "system_role", "") or "").upper() == "ADMIN"


def _serialize_options(options: List[QuestionOptionSchema]) -> List[Dict[str, Any]]:
    raw = [
        {
            "id": opt.id or opt.key,
            "key": opt.key,
            "text": opt.text,
            "is_correct": opt.is_correct,
        }
        for opt in options
    ]
    return normalize_options_snapshot(raw)


def _validate_security_and_attempts(
    security_mode: SecurityMode,
    max_attempts: int,
) -> None:
    if max_attempts < 1:
        raise ExaminationValidationException(
            detail="So luot lam bai toi da phai lon hon hoac bang 1.",
            field="max_attempts",
        )
    if security_mode != SecurityMode.PRACTICE and max_attempts > 1:
        raise ExaminationValidationException(
            detail="Che do thi that (CONTROLLED / REMOTE_PROCTORED) chi cho phep toi da 1 luot thi.",
            field="max_attempts",
        )


def _to_question_response(q: Question) -> QuestionResponse:
    return QuestionResponse(
        id=q.id,
        bank_id=q.bank_id,
        folder_id=q.folder_id,
        lo_id=q.lo_id,
        bloom_level=BloomLevel(q.bloom_level),
        difficulty=q.difficulty or "medium",
        source_ref=q.source_ref,
        question_text=q.question_text,
        question_type=QuestionType(q.question_type),
        default_points=q.default_points,
        options=list(q.options or []),
        explanation=q.explanation,
        is_active=q.is_active,
        deleted_at=q.deleted_at,
        created_at=q.created_at,
        updated_at=q.updated_at,
    )


def _to_quiz_summary(
    quiz: Quiz,
    question_count: int,
    include_sensitive: bool,
    has_essay: bool = False,
    grade_category: Optional[str] = None,
    weight_percent: Optional[float] = None,
) -> QuizSummaryResponse:
    decrypted_passcode = (
        decrypt_exam_passcode(getattr(quiz, "passcode_encrypted", None))
        if include_sensitive
        else None
    )
    return QuizSummaryResponse(
        id=quiz.id,
        course_id=quiz.course_id,
        title=quiz.title,
        status=QuizStatus(quiz.status),
        time_limit_mins=quiz.time_limit_mins,
        available_from=quiz.available_from,
        available_until=quiz.available_until,
        late_entry_minutes=getattr(quiz, "late_entry_minutes", None) or 0,
        late_entry_policy=getattr(quiz, "late_entry_policy", None) or LateEntryPolicy.SHRINK_TO_CLOSE.value,
        security_mode=SecurityMode(quiz.security_mode),
        strict_mode_enabled=bool(getattr(quiz, "strict_mode_enabled", True)),
        max_attempts=quiz.max_attempts,
        grade_release_policy=GradeReleasePolicy(quiz.grade_release_policy),
        grades_published_at=quiz.grades_published_at,
        has_passcode=bool(quiz.passcode_hash or quiz.passcode),
        passcode=decrypted_passcode,
        shuffle_questions=quiz.shuffle_questions,
        shuffle_options=quiz.shuffle_options,
        snapshot_mode=quiz.snapshot_mode,
        question_count=question_count,
        has_essay=has_essay,
        grade_group_id=getattr(quiz, "grade_group_id", None),
        grade_category=grade_category,
        weight_percent=weight_percent,
        grade_multiplier=getattr(quiz, "grade_multiplier", None) or Decimal("1.00"),
        created_at=quiz.created_at,
        updated_at=quiz.updated_at,
    )


def _to_quiz_question_response(
    qq: QuizQuestion,
    include_answers: bool,
) -> QuizQuestionSnapshotResponse:
    options = (
        list(qq.options_snapshot or [])
        if include_answers
        else sanitize_options_for_student(qq.options_snapshot or [])
    )
    return QuizQuestionSnapshotResponse(
        id=qq.id,
        question_id=qq.question_id,
        lo_id=qq.lo_id,
        question_order=qq.question_order,
        question_type=QuestionType(qq.question_type),
        question_text_snapshot=qq.question_text_snapshot,
        options_snapshot=options,
        explanation_snapshot=qq.explanation_snapshot if include_answers else None,
        default_points=qq.default_points,
    )
