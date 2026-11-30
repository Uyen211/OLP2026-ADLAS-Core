# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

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
) -> QuizSummaryResponse:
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
        passcode=None,
        shuffle_questions=quiz.shuffle_questions,
        shuffle_options=quiz.shuffle_options,
        snapshot_mode=quiz.snapshot_mode,
        question_count=question_count,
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


class ExaminationService:
    """Service layer for Question Banks, Questions, Quiz Snapshots & Room Security."""

    def __init__(
        self,
        db: AsyncSession,
        repo: Optional[ExaminationRepository] = None,
        course_public: Optional[CoursePublicService] = None,
    ):
        self.db = db
        self.repo = repo or ExaminationRepository(db)
        self.course_public = course_public or CoursePublicService(db)

    # ------------------------------------------------------------------
    # Cross-module Authorization Helpers (strictly via CoursePublicService)
    # ------------------------------------------------------------------
    async def _assert_instructor(self, course_id: uuid.UUID, actor: User) -> ContextualRole:
        role = await self.course_public.assert_course_role(
            course_id=course_id,
            user_id=actor.id,
            allowed_roles=(ContextualRole.INSTRUCTOR, ContextualRole.TA),
            is_admin=_is_system_admin(actor),
        )
        return role or ContextualRole.INSTRUCTOR

    async def _assert_course_member(
        self,
        course_id: uuid.UUID,
        actor: User,
    ) -> ContextualRole:
        role = await self.course_public.assert_course_role(
            course_id=course_id,
            user_id=actor.id,
            allowed_roles=(
                ContextualRole.INSTRUCTOR,
                ContextualRole.TA,
                ContextualRole.STUDENT,
            ),
            is_admin=_is_system_admin(actor),
        )
        return role or ContextualRole.STUDENT

    async def _validate_lo_in_course(
        self,
        course_id: uuid.UUID,
        lo_id: Optional[uuid.UUID],
    ) -> None:
        if lo_id is None:
            return
        los = await self.course_public.get_learning_objectives(course_id)
        if not any(lo.id == lo_id for lo in los):
            raise ExaminationValidationException(
                detail="Chuan dau ra (LO) khong ton tai trong mon hoc nay.",
                field="lo_id",
            )

    # ------------------------------------------------------------------
    # Question Folders (TV3 Feature)
    # ------------------------------------------------------------------
    async def create_question_folder(
        self,
        course_id: uuid.UUID,
        payload: QuestionFolderCreate,
        actor: User,
    ) -> QuestionFolderResponse:
        await self._assert_instructor(course_id, actor)
        folder = QuestionFolder(
            course_id=course_id,
            folder_name=payload.folder_name,
            parent_folder_id=payload.parent_folder_id,
            created_by=actor.id,
        )
        await self.repo.create_question_folder(folder)
        return QuestionFolderResponse(
            id=folder.id,
            course_id=folder.course_id,
            folder_name=folder.folder_name,
            parent_folder_id=folder.parent_folder_id,
            created_by=folder.created_by,
            created_at=folder.created_at,
        )

    async def list_question_folders(
        self,
        course_id: uuid.UUID,
        actor: User,
    ) -> List[QuestionFolderResponse]:
        await self._assert_instructor(course_id, actor)
        folders = await self.repo.list_question_folders_by_course(course_id)
        return [
            QuestionFolderResponse(
                id=f.id,
                course_id=f.course_id,
                folder_name=f.folder_name,
                parent_folder_id=f.parent_folder_id,
                created_by=f.created_by,
                created_at=f.created_at,
            )
            for f in folders
        ]

    async def delete_question_folder(
        self,
        folder_id: uuid.UUID,
        actor: User,
    ) -> None:
        folder = await self.repo.get_question_folder_by_id(folder_id)
        if folder is None:
            raise ExaminationNotFoundException("Khong tim thay thu muc cau hoi.")
        await self._assert_instructor(folder.course_id, actor)
        await self.repo.delete_question_folder(folder)

    # ------------------------------------------------------------------
    # 1-Click Extraction & Batch Save (TV3 Feature)
    # ------------------------------------------------------------------
    async def preview_extract_from_text(
        self,
        text: str,
        filename: str = "document.txt",
        course_id: Optional[uuid.UUID] = None,
        actor: Optional[User] = None,
    ) -> ExtractionPreviewResponse:
        if course_id is not None and actor is not None:
            await self._assert_instructor(course_id, actor)
        return await QuestionExtractorService().extract_from_text_ai(text, filename=filename)

    async def preview_extract_from_bytes(
        self,
        content_bytes: bytes,
        filename: str,
        course_id: Optional[uuid.UUID] = None,
        actor: Optional[User] = None,
    ) -> ExtractionPreviewResponse:
        if course_id is not None and actor is not None:
            await self._assert_instructor(course_id, actor)
        max_bytes = 25 * 1024 * 1024
        if len(content_bytes) > max_bytes:
            raise ExaminationValidationException(
                detail="Tep tai len vuot qua gioi han toi da 25 MB (E-7).",
                field="file",
            )
        lower_name = filename.lower()
        if lower_name.endswith(".doc"):
            raise ExaminationValidationException(
                detail="Khong ho tro dinh dang .doc cu. Vui long chuyen sang .docx, .pdf hoac .txt.",
                field="file",
            )
        service = QuestionExtractorService()
        if lower_name.endswith(".docx"):
            return await service.extract_from_docx_bytes_ai(content_bytes, filename=filename)
        elif lower_name.endswith(".pdf"):
            return await service.extract_from_pdf_bytes_ai(content_bytes, filename=filename)
        else:
            return await service.extract_from_text_ai(content_bytes.decode("utf-8", errors="ignore"), filename=filename)

    async def batch_save_extracted_questions(
        self,
        course_id: uuid.UUID,
        payload: ExtractionBatchSaveRequest,
        actor: User,
    ) -> List[QuestionResponse]:
        await self._assert_instructor(course_id, actor)
        bank = await self.repo.get_question_bank_by_id(payload.bank_id)
        if bank is None or bank.course_id != course_id:
            raise ExaminationNotFoundException("Danh muc ngan hang cau hoi khong thuoc mon hoc nay.")

        now = datetime.now(timezone.utc)
        created_questions: List[Question] = []
        for draft in payload.questions:
            raw_type = (draft.question_type or "SINGLE_CHOICE").upper()
            db_type = "ESSAY" if raw_type == "ESSAY" else ("MULTI_SELECT" if raw_type == "MULTI_CHOICE" else "MULTIPLE_CHOICE")
            serialized_options = _serialize_options(draft.options) if db_type != "ESSAY" else []
            bloom = (draft.bloom_level or "UNDERSTAND").upper()
            if bloom not in ("REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE", "EVALUATE", "CREATE"):
                bloom = "UNDERSTAND"

            q = Question(
                bank_id=payload.bank_id,
                folder_id=payload.folder_id,
                bloom_level=bloom,
                difficulty=draft.difficulty,
                source_ref="1-Click Extract AI",
                question_text=draft.prompt,
                question_type=db_type,
                default_points=Decimal("1.00"),
                options=serialized_options,
                explanation=draft.explanation or draft.sample_answer,
                is_active=True,
                created_at=now,
                updated_at=now,
            )
            await self.repo.create_question(q)
            created_questions.append(q)

        return [_to_question_response(q) for q in created_questions]

    # ------------------------------------------------------------------
    # Question Banks (T2-P-M4-01)
    # ------------------------------------------------------------------
    async def list_question_banks(
        self,
        course_id: uuid.UUID,
        actor: User,
    ) -> List[QuestionBankResponse]:
        await self._assert_instructor(course_id, actor)
        banks = await self.repo.list_question_banks_by_course(course_id)
        counts = await self.repo.count_active_questions_by_banks([b.id for b in banks])
        return [
            QuestionBankResponse(
                id=b.id,
                course_id=b.course_id,
                category_name=b.category_name,
                question_count=counts.get(b.id, 0),
                created_at=b.created_at,
            )
            for b in banks
        ]

    async def create_question_bank(
        self,
        course_id: uuid.UUID,
        payload: QuestionBankCreate,
        actor: User,
    ) -> QuestionBankResponse:
        await self._assert_instructor(course_id, actor)
        bank = QuestionBank(
            course_id=course_id,
            category_name=payload.category_name,
        )
        await self.repo.create_question_bank(bank)
        return QuestionBankResponse(
            id=bank.id,
            course_id=bank.course_id,
            category_name=bank.category_name,
            question_count=0,
            created_at=bank.created_at,
        )

    async def delete_question_bank(
        self,
        bank_id: uuid.UUID,
        actor: User,
    ) -> None:
        bank = await self.repo.get_question_bank_by_id(bank_id)
        if bank is None:
            raise ExaminationNotFoundException("Khong tim thay danh muc ngan hang cau hoi.")
        await self._assert_instructor(bank.course_id, actor)
        await self.repo.delete_question_bank(bank)

    # ------------------------------------------------------------------
    # Questions (T2-P-M4-01)
    # ------------------------------------------------------------------
    async def list_questions(
        self,
        course_id: uuid.UUID,
        actor: User,
        bank_id: Optional[uuid.UUID] = None,
        lo_id: Optional[uuid.UUID] = None,
        bloom_level: Optional[str] = None,
        search_query: Optional[str] = None,
    ) -> List[QuestionResponse]:
        await self._assert_instructor(course_id, actor)
        questions = await self.repo.list_questions_by_course(
            course_id=course_id,
            bank_id=bank_id,
            lo_id=lo_id,
            bloom_level=bloom_level,
            search_query=search_query,
            include_inactive=False,
        )
        return [_to_question_response(q) for q in questions]

    async def create_question(
        self,
        course_id: uuid.UUID,
        payload: QuestionCreate,
        actor: User,
    ) -> QuestionResponse:
        await self._assert_instructor(course_id, actor)
        bank = await self.repo.get_question_bank_by_id(payload.bank_id)
        if bank is None or bank.course_id != course_id:
            raise ExaminationNotFoundException(
                "Danh muc ngan hang cau hoi khong ton tai trong mon hoc nay."
            )

        await self._validate_lo_in_course(course_id, payload.lo_id)

        now = datetime.now(timezone.utc)
        question = Question(
            bank_id=payload.bank_id,
            folder_id=payload.folder_id,
            lo_id=payload.lo_id,
            bloom_level=payload.bloom_level.value,
            difficulty=payload.difficulty,
            source_ref=payload.source_ref,
            question_text=payload.question_text,
            question_type=payload.question_type.value,
            default_points=payload.default_points,
            options=_serialize_options(payload.options),
            explanation=payload.explanation,
            is_active=True,
            created_at=now,
            updated_at=now,
        )
        await self.repo.create_question(question)
        return _to_question_response(question)

    async def update_question(
        self,
        question_id: uuid.UUID,
        payload: QuestionUpdate,
        actor: User,
    ) -> QuestionResponse:
        question = await self.repo.get_question_by_id(question_id, include_inactive=False)
        if question is None:
            raise ExaminationNotFoundException("Khong tim thay cau hoi.")

        current_bank = await self.repo.get_question_bank_by_id(question.bank_id)
        if current_bank is None:
            raise ExaminationNotFoundException("Khong tim thay danh muc ngan hang cau hoi.")
        await self._assert_instructor(current_bank.course_id, actor)

        if payload.bank_id is not None and payload.bank_id != question.bank_id:
            target_bank = await self.repo.get_question_bank_by_id(payload.bank_id)
            if target_bank is None or target_bank.course_id != current_bank.course_id:
                raise ExaminationNotFoundException(
                    "Danh muc ngan hang dich khong thuoc cung mon hoc."
                )
            question.bank_id = payload.bank_id

        if payload.lo_id is not None:
            await self._validate_lo_in_course(current_bank.course_id, payload.lo_id)
            question.lo_id = payload.lo_id

        effective_type = payload.question_type or QuestionType(question.question_type)
        if payload.options is not None:
            try:
                _validate_question_options(effective_type, payload.options)
            except ValueError as exc:
                raise ExaminationValidationException(str(exc), field="options") from exc
            question.options = _serialize_options(payload.options)
        elif payload.question_type is not None:
            existing_opts = [
                QuestionOptionSchema(
                    id=str(o.get("id") or o.get("key") or ""),
                    key=str(o.get("key") or ""),
                    text=str(o.get("text") or ""),
                    is_correct=bool(o.get("is_correct", False)),
                )
                for o in (question.options or [])
            ]
            try:
                _validate_question_options(effective_type, existing_opts)
            except ValueError as exc:
                raise ExaminationValidationException(str(exc), field="question_type") from exc

        if payload.folder_id is not None:
            question.folder_id = payload.folder_id
        if payload.difficulty is not None:
            question.difficulty = payload.difficulty.strip().upper()
        if payload.source_ref is not None:
            question.source_ref = payload.source_ref
        if payload.bloom_level is not None:
            question.bloom_level = payload.bloom_level.value
        if payload.question_text is not None:
            question.question_text = payload.question_text
        if payload.question_type is not None:
            question.question_type = payload.question_type.value
        if payload.default_points is not None:
            question.default_points = payload.default_points
        if payload.explanation is not None:
            question.explanation = payload.explanation

        question.updated_at = datetime.now(timezone.utc)
        await self.db.flush()
        return _to_question_response(question)

    async def delete_question(
        self,
        question_id: uuid.UUID,
        actor: User,
    ) -> QuestionDeleteResponse:
        """
        Delete a question while preserving Tier-1 Snapshot referential integrity:
        Soft-deletes (`is_active = False`, `deleted_at = NOW()`) if ever snapshotted into
        `examination.quiz_questions`; physically deletes otherwise.
        """
        question = await self.repo.get_question_by_id(question_id, include_inactive=False)
        if question is None:
            raise ExaminationNotFoundException("Khong tim thay cau hoi.")

        bank = await self.repo.get_question_bank_by_id(question.bank_id)
        if bank is None:
            raise ExaminationNotFoundException("Khong tim thay danh muc ngan hang cau hoi.")
        await self._assert_instructor(bank.course_id, actor)

        soft_deleted = await self.repo.delete_question_respecting_snapshot(question)
        msg = (
            "Cau hoi da tung duoc chup Snapshot vao de thi nen da duoc xoa mem (an khoi ngan hang)."
            if soft_deleted
            else "Da xoa vinh vien cau hoi khoi ngan hang."
        )
        return QuestionDeleteResponse(
            question_id=question_id,
            soft_deleted=soft_deleted,
            message=msg,
        )

    # ------------------------------------------------------------------
    # Quizzes, Tier-1 Snapshots & Security Room Settings (T2-P-M4-01..02)
    # ------------------------------------------------------------------
    async def _draw_questions_from_draw_rules(
        self,
        course_id: uuid.UUID,
        draw_rules_schema: List[DrawRuleSchema],
    ) -> List[Question]:
        rules: List[DrawRule] = []
        pools: List[List[Question]] = []
        for item in draw_rules_schema:
            pool = await self.repo.list_questions_for_draw_rule(
                course_id=course_id,
                folder_id=item.folder_id,
                bank_id=item.bank_id,
                difficulty=item.difficulty,
            )
            rules.append(
                DrawRule(
                    count=item.count,
                    folder_id=item.folder_id,
                    bank_id=item.bank_id,
                    difficulty=item.difficulty,
                )
            )
            pools.append(pool)
        return select_questions_by_draw_rules(rules, pools)

    async def _draw_questions_from_matrix(
        self,
        course_id: uuid.UUID,
        matrix_rules_schema: List[QuizMatrixRuleSchema],
    ) -> List[Question]:
        rules: List[MatrixRule] = []
        pools: List[List[Question]] = []
        for item in matrix_rules_schema:
            bank = await self.repo.get_question_bank_by_id(item.bank_id)
            if bank is None or bank.course_id != course_id:
                raise ExaminationNotFoundException(
                    "Danh muc ngan hang trong ma tran de thi khong thuoc mon hoc nay."
                )
            bloom_val = item.bloom_level.value if item.bloom_level else None
            pool = await self.repo.list_active_questions_for_matrix(
                bank_id=item.bank_id,
                bloom_level=bloom_val,
                lo_id=item.lo_id,
            )
            rules.append(
                MatrixRule(
                    bank_id=item.bank_id,
                    count=item.count,
                    bloom_level=bloom_val,
                    lo_id=item.lo_id,
                )
            )
            pools.append(pool)

        return select_questions_by_matrix(rules, pools)

    async def _draw_questions_by_ids(
        self,
        course_id: uuid.UUID,
        question_ids: List[uuid.UUID],
    ) -> List[Question]:
        selected: List[Question] = []
        seen = set()
        for qid in question_ids:
            if qid in seen:
                continue
            q = await self.repo.get_question_by_id(qid, include_inactive=False)
            if q is None:
                raise InsufficientQuestionsException(
                    detail=f"Cau hoi {qid} khong ton tai hoac da bi xoa.",
                    requested=len(question_ids),
                    available=len(selected),
                )
            bank = await self.repo.get_question_bank_by_id(q.bank_id)
            if bank is None or bank.course_id != course_id:
                raise ExaminationForbiddenException(
                    "Khong the chon cau hoi thuoc mon hoc khac."
                )
            seen.add(qid)
            selected.append(q)
        return selected

    async def list_quizzes(
        self,
        course_id: uuid.UUID,
        actor: User,
    ) -> List[QuizSummaryResponse]:
        role = await self._assert_course_member(course_id, actor)
        is_instructor = role in (ContextualRole.INSTRUCTOR, ContextualRole.TA) or _is_system_admin(actor)

        quizzes = await self.repo.list_quizzes_by_course(course_id)
        results: List[QuizSummaryResponse] = []
        for quiz in quizzes:
            if not is_instructor and quiz.status == QuizStatus.DRAFT.value:
                continue
            q_count = await self.repo.count_quiz_questions(quiz.id)
            results.append(
                _to_quiz_summary(
                    quiz=quiz,
                    question_count=q_count,
                    include_sensitive=is_instructor,
                )
            )
        return results

    async def create_quiz(
        self,
        course_id: uuid.UUID,
        payload: QuizCreate,
        actor: User,
    ) -> QuizDetailResponse:
        await self._assert_instructor(course_id, actor)

        validate_exam_window(
            payload.available_from,
            payload.available_until,
            payload.time_limit_mins,
        )
        _validate_security_and_attempts(payload.security_mode, payload.max_attempts)

        selected_questions: List[Question] = []
        if payload.selection_mode == "random_draw" and payload.draw_rules:
            selected_questions = await self._draw_questions_from_draw_rules(
                course_id,
                payload.draw_rules,
            )
        elif payload.matrix_config:
            selected_questions = await self._draw_questions_from_matrix(
                course_id,
                payload.matrix_config,
            )
        elif payload.question_ids:
            selected_questions = await self._draw_questions_by_ids(
                course_id,
                payload.question_ids,
            )

        matrix_json = [
            {
                "bank_id": str(rule.bank_id),
                "bloom_level": rule.bloom_level.value if rule.bloom_level else None,
                "lo_id": str(rule.lo_id) if rule.lo_id else None,
                "count": rule.count,
            }
            for rule in payload.matrix_config
        ]
        draw_rules_json = [
            {
                "folder_id": str(r.folder_id) if r.folder_id else None,
                "bank_id": str(r.bank_id) if r.bank_id else None,
                "difficulty": r.difficulty,
                "count": r.count,
                "points_per_question": float(r.points_per_question),
            }
            for r in payload.draw_rules
        ]

        now = datetime.now(timezone.utc)
        passcode_clean = payload.passcode
        quiz = Quiz(
            course_id=course_id,
            title=payload.title,
            time_limit_mins=payload.time_limit_mins,
            available_from=payload.available_from,
            available_until=payload.available_until,
            late_entry_minutes=payload.late_entry_minutes,
            late_entry_policy=payload.late_entry_policy.value,
            passcode=None,
            passcode_hash=await hash_exam_passcode(passcode_clean),
            grade_release_policy=payload.grade_release_policy.value,
            status=QuizStatus.DRAFT.value,
            security_mode=payload.security_mode.value,
            max_attempts=payload.max_attempts,
            grade_group_id=payload.grade_group_id,
            grade_multiplier=payload.grade_multiplier,
            selection_mode=payload.selection_mode,
            draw_rules_json=draw_rules_json,
            strict_mode_enabled=payload.strict_mode_enabled,
            max_strikes=payload.max_strikes,
            shuffle_questions=payload.shuffle_questions,
            shuffle_options=payload.shuffle_options,
            snapshot_mode=payload.snapshot_mode,
            matrix_config=matrix_json,
            created_by=actor.id,
            created_at=now,
            updated_at=now,
        )
        await self.repo.create_quiz(quiz)

        snapshots: List[QuizQuestion] = []
        if selected_questions:
            snapshots = build_quiz_question_snapshots(selected_questions, quiz.id)
            await self.repo.bulk_create_quiz_questions(snapshots)

        summary = _to_quiz_summary(quiz, len(snapshots), include_sensitive=True)
        return QuizDetailResponse(
            **summary.model_dump(),
            matrix_config=list(quiz.matrix_config or []),
            questions=[
                _to_quiz_question_response(qq, include_answers=True) for qq in snapshots
            ],
        )

    async def get_quiz_detail(
        self,
        quiz_id: uuid.UUID,
        actor: User,
    ) -> QuizDetailResponse:
        quiz = await self.repo.get_quiz_by_id(quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")

        role = await self._assert_course_member(quiz.course_id, actor)
        is_instructor = role in (ContextualRole.INSTRUCTOR, ContextualRole.TA) or _is_system_admin(actor)

        if not is_instructor and quiz.status == QuizStatus.DRAFT.value:
            raise ExaminationForbiddenException("Ky thi chua duoc xuat ban.")

        snapshots = await self.repo.list_quiz_questions(quiz.id)
        summary = _to_quiz_summary(quiz, len(snapshots), include_sensitive=is_instructor)

        return QuizDetailResponse(
            **summary.model_dump(),
            matrix_config=list(quiz.matrix_config or []) if is_instructor else [],
            questions=[
                _to_quiz_question_response(qq, include_answers=is_instructor)
                for qq in snapshots
            ],
        )

    async def update_quiz_settings(
        self,
        quiz_id: uuid.UUID,
        payload: QuizSettingsUpdate,
        actor: User,
    ) -> QuizDetailResponse:
        quiz = await self.repo.get_quiz_by_id(quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")

        await self._assert_instructor(quiz.course_id, actor)

        validate_exam_window(
            payload.available_from,
            payload.available_until,
            payload.time_limit_mins,
        )
        _validate_security_and_attempts(payload.security_mode, payload.max_attempts)

        if payload.title is not None:
            quiz.title = payload.title.strip()
        quiz.time_limit_mins = payload.time_limit_mins
        quiz.available_from = payload.available_from
        quiz.available_until = payload.available_until
        quiz.late_entry_minutes = payload.late_entry_minutes
        quiz.late_entry_policy = payload.late_entry_policy.value
        if payload.remove_passcode:
            quiz.passcode = None
            quiz.passcode_hash = None
        elif payload.passcode is not None:
            quiz.passcode = None
            quiz.passcode_hash = await hash_exam_passcode(payload.passcode)
        quiz.security_mode = payload.security_mode.value
        quiz.max_attempts = payload.max_attempts
        quiz.grade_release_policy = payload.grade_release_policy.value
        quiz.shuffle_questions = payload.shuffle_questions
        quiz.shuffle_options = payload.shuffle_options
        if payload.grade_group_id is not None:
            quiz.grade_group_id = payload.grade_group_id
        if payload.grade_multiplier is not None:
            quiz.grade_multiplier = payload.grade_multiplier
        if payload.selection_mode is not None:
            quiz.selection_mode = payload.selection_mode
        if payload.draw_rules is not None:
            quiz.draw_rules_json = [r.model_dump(mode="json") for r in payload.draw_rules]
        if payload.strict_mode_enabled is not None:
            quiz.strict_mode_enabled = payload.strict_mode_enabled
        if payload.max_strikes is not None:
            quiz.max_strikes = payload.max_strikes
        quiz.updated_at = datetime.now(timezone.utc)

        await self.db.flush()
        snapshots = await self.repo.list_quiz_questions(quiz.id)
        summary = _to_quiz_summary(quiz, len(snapshots), include_sensitive=True)
        return QuizDetailResponse(
            **summary.model_dump(),
            matrix_config=list(quiz.matrix_config or []),
            questions=[
                _to_quiz_question_response(qq, include_answers=True) for qq in snapshots
            ],
        )

    async def publish_quiz(
        self,
        quiz_id: uuid.UUID,
        actor: User,
    ) -> QuizDetailResponse:
        quiz = await self.repo.get_quiz_by_id(quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")

        await self._assert_instructor(quiz.course_id, actor)

        if quiz.status == QuizStatus.CLOSED.value:
            raise ExaminationStateException("Khong the xuat ban lai ky thi da dong.")

        validate_exam_window(
            quiz.available_from,
            quiz.available_until,
            quiz.time_limit_mins,
        )

        snapshots = await self.repo.list_quiz_questions(quiz.id)
        if not snapshots and quiz.matrix_config:
            matrix_rules = [
                QuizMatrixRuleSchema(
                    bank_id=uuid.UUID(str(item["bank_id"])),
                    bloom_level=BloomLevel(item["bloom_level"])
                    if item.get("bloom_level")
                    else None,
                    lo_id=uuid.UUID(str(item["lo_id"])) if item.get("lo_id") else None,
                    count=int(item["count"]),
                )
                for item in quiz.matrix_config
            ]
            selected = await self._draw_questions_from_matrix(quiz.course_id, matrix_rules)
            snapshots = build_quiz_question_snapshots(selected, quiz.id)
            await self.repo.bulk_create_quiz_questions(snapshots)

        if not snapshots:
            raise InsufficientQuestionsException(
                detail="De thi phai co it nhat 1 cau hoi da dong bang Snapshot truoc khi xuat ban.",
                requested=1,
                available=0,
            )

        quiz.status = QuizStatus.PUBLISHED.value
        quiz.updated_at = datetime.now(timezone.utc)
        await self.db.flush()

        summary = _to_quiz_summary(quiz, len(snapshots), include_sensitive=True)
        return QuizDetailResponse(
            **summary.model_dump(),
            matrix_config=list(quiz.matrix_config or []),
            questions=[
                _to_quiz_question_response(qq, include_answers=True) for qq in snapshots
            ],
        )

    async def regenerate_passcode(
        self,
        quiz_id: uuid.UUID,
        actor: User,
    ) -> PasscodeRegenerateResponse:
        """Subflow A-1 (T2-P-M4-02): Emergency 6-character passcode regeneration."""
        quiz = await self.repo.get_quiz_by_id(quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")

        await self._assert_instructor(quiz.course_id, actor)

        new_code = generate_passcode()
        quiz.passcode = None
        quiz.passcode_hash = await hash_exam_passcode(new_code)
        quiz.updated_at = datetime.now(timezone.utc)
        await self.db.flush()

        return PasscodeRegenerateResponse(quiz_id=quiz.id, passcode=new_code)

    async def publish_grades(
        self,
        quiz_id: uuid.UUID,
        actor: User,
    ) -> PublishGradesResponse:
        """Manually publish exam grades and start the 48h regrade window (BR-REG-02)."""
        quiz = await self.repo.get_quiz_by_id(quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")

        await self._assert_instructor(quiz.course_id, actor)

        now = datetime.now(timezone.utc)
        quiz.grades_published_at = now
        quiz.updated_at = now
        await self.db.flush()

        submissions = await self.repo.list_submitted_submissions_by_quiz(quiz.id)
        best_by_user: Dict[uuid.UUID, Tuple[Decimal, QuizSubmission]] = {}
        for item in submissions:
            if item.is_flagged and not item.review_decision:
                continue
            score = item.final_score if item.final_score is not None else item.auto_score
            if score is None:
                continue
            current = best_by_user.get(item.user_id)
            if current is None or score > current[0]:
                best_by_user[item.user_id] = (score, item)
        for user_id, (score, item) in best_by_user.items():
            if quiz.grade_group_id:
                from app.modules.gradebook.public_api import GradebookPublicService
                gradebook = GradebookPublicService(self.db)
                column = await gradebook.register_source_column(
                    course_id=quiz.course_id, group_id=quiz.grade_group_id,
                    item_type="EXAMINATION", item_id=quiz.id, title=quiz.title,
                    max_points=Decimal("10"), multiplier=Decimal(str(quiz.grade_multiplier)),
                )
                await gradebook.upsert_published_score(
                    course_id=quiz.course_id, column_id=column.id, user_id=user_id,
                    score=score, actor_id=actor.id, source_ref=item.id,
                )
            await self.repo.enqueue_outbox_event(
                event_type="examination.grade_published",
                aggregate_type="QuizGrade",
                aggregate_id=item.id,
                payload={
                    "schema_version": 1,
                    "course_id": str(quiz.course_id),
                    "quiz_id": str(quiz.id),
                    "submission_id": str(item.id),
                    "user_id": str(user_id),
                    "attempt_number": item.attempt_number,
                    "score": float(score),
                    "best_score": float(score),
                    "score_scale": 10,
                    "published_at": now.isoformat(),
                },
            )

        return PublishGradesResponse(quiz_id=quiz.id, grades_published_at=now)

    async def _emit_grade_revision(
        self,
        quiz: Quiz,
        submission: QuizSubmission,
        *,
        source_type: str = "SYSTEM",
        source_ref: Optional[uuid.UUID] = None,
    ) -> None:
        """Publish a revised official score to the Gradebook integration contract."""
        if quiz.grades_published_at is None:
            return
        all_user_submissions = await self.repo.list_submitted_submissions_by_quiz(quiz.id)
        eligible_submissions = [
            item
            for item in all_user_submissions
            if item.user_id == submission.user_id
            and not (item.is_flagged and not item.review_decision)
            and (item.final_score is not None or item.auto_score is not None)
        ]
        best_submission = max(
            eligible_submissions,
            key=lambda item: item.final_score if item.final_score is not None else item.auto_score,
            default=None,
        )
        best_score = (
            (best_submission.final_score if best_submission.final_score is not None else best_submission.auto_score)
            if best_submission is not None else Decimal("0.00")
        )
        if quiz.grade_group_id:
            from app.modules.gradebook.public_api import GradebookPublicService
            gradebook = GradebookPublicService(self.db)
            column = await gradebook.register_source_column(
                course_id=quiz.course_id, group_id=quiz.grade_group_id,
                item_type="EXAMINATION", item_id=quiz.id, title=quiz.title,
                max_points=Decimal("10"), multiplier=Decimal(str(quiz.grade_multiplier)),
            )
            await gradebook.upsert_published_score(
                course_id=quiz.course_id, column_id=column.id, user_id=submission.user_id,
                score=best_score,
                source_type=source_type,
                source_ref=source_ref or (best_submission.id if best_submission else submission.id),
            )
        await self.repo.enqueue_outbox_event(
            event_type="examination.grade_revised",
            aggregate_type="QuizGrade",
            aggregate_id=submission.id,
            payload={
                "schema_version": 1,
                "course_id": str(quiz.course_id),
                "quiz_id": str(quiz.id),
                "submission_id": str(submission.id),
                "user_id": str(submission.user_id),
                "attempt_number": submission.attempt_number,
                "score": float(submission.final_score or Decimal("0.00")),
                "best_score": float(best_score),
                "score_scale": 10,
                "changed_at": datetime.now(timezone.utc).isoformat(),
            },
        )

    # ------------------------------------------------------------------
    # Exam Taking, Resume Exam, Autosave & Scoring (T2-P-M4-03)
    # ------------------------------------------------------------------
    def _evaluate_submission(
        self,
        attempt_questions: Sequence[QuizAttemptQuestion],
        student_answers: Dict[str, Any],
        manual_scores: Optional[Dict[str, Any]] = None,
    ) -> Tuple[Decimal, List[ResultQuestionAnalysis], List[Dict[str, Any]]]:
        earned_list: List[Decimal] = []
        max_list: List[Decimal] = []
        analyses: List[ResultQuestionAnalysis] = []
        outcomes: List[Dict[str, Any]] = []

        for aq in attempt_questions:
            raw_ans = student_answers.get(str(aq.id))
            options_snapshot = list(aq.options_snapshot or [])

            if aq.question_type == QuestionType.ESSAY.value:
                score_value = (manual_scores or {}).get(str(aq.id))
                earned = Decimal(str(score_value)) if score_value is not None else Decimal("0")
                if isinstance(raw_ans, str):
                    essay_text = raw_ans.strip() or None
                elif isinstance(raw_ans, list) and raw_ans:
                    essay_text = str(raw_ans[0]).strip() or None
                else:
                    essay_text = None

                analyses.append(
                    ResultQuestionAnalysis(
                        attempt_question_id=aq.id,
                        question_order=aq.question_order,
                        question_type=QuestionType(aq.question_type),
                        question_text=aq.question_text,
                        default_points=aq.default_points,
                        earned_points=earned,
                        is_correct=earned >= aq.default_points and aq.default_points > Decimal("0"),
                        selected_keys=[],
                        correct_keys=[],
                        essay_answer=essay_text,
                        options_snapshot=options_snapshot,
                        explanation_snapshot=aq.explanation_snapshot,
                    )
                )
                outcomes.append(
                    {
                        "attempt_question_id": str(aq.id),
                        "question_id": str(aq.question_id) if aq.question_id else None,
                        "lo_id": str(aq.lo_id) if aq.lo_id else None,
                        "earned_points": float(earned),
                        "max_points": float(aq.default_points),
                        "is_correct": False,
                        "pending_manual_grading": score_value is None,
                    }
                )
                earned_list.append(earned)
                max_list.append(aq.default_points)
                continue

            selected_keys = _normalize_selected_keys(raw_ans)
            correct_keys = [
                str(o.get("key") or o.get("id") or "").strip().upper()
                for o in options_snapshot
                if bool(o.get("is_correct"))
            ]
            earned = score_question_from_snapshot(
                question_type=aq.question_type,
                options_snapshot=options_snapshot,
                selected_keys=selected_keys,
                default_points=aq.default_points,
            )
            earned_list.append(earned)
            max_list.append(aq.default_points)
            is_full = earned >= aq.default_points and aq.default_points > Decimal("0")

            analyses.append(
                ResultQuestionAnalysis(
                    attempt_question_id=aq.id,
                    question_order=aq.question_order,
                    question_type=QuestionType(aq.question_type),
                    question_text=aq.question_text,
                    default_points=aq.default_points,
                    earned_points=earned,
                    is_correct=is_full,
                    selected_keys=selected_keys,
                    correct_keys=correct_keys,
                    essay_answer=None,
                    options_snapshot=options_snapshot,
                    explanation_snapshot=aq.explanation_snapshot,
                )
            )
            outcomes.append(
                {
                    "attempt_question_id": str(aq.id),
                    "question_id": str(aq.question_id) if aq.question_id else None,
                    "lo_id": str(aq.lo_id) if aq.lo_id else None,
                    "earned_points": float(earned),
                    "max_points": float(aq.default_points),
                    "is_correct": is_full,
                }
            )

        scale_10_score = compute_quiz_score_scale_10(earned_list, max_list)
        return scale_10_score, analyses, outcomes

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
                    "Bạn chưa đủ điều kiện dự thi theo chính sách chuyên cần của học phần.")

        slot_lock = getattr(type(self.repo), "lock_quiz_attempt_slot", None)
        if slot_lock is not None:
            await self.repo.lock_quiz_attempt_slot(quiz.id, actor.id)

        if quiz.status != QuizStatus.PUBLISHED.value:
            raise ExamClosedException("Ky thi hien khong mo cho phep lam bai.")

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
            if current_time < exp_utc:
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
                f"Ban da su dung het {quiz.max_attempts} luot lam bai cho phep."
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
        )
        await self.repo.create_submission(submission)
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
            questions=[_to_attempt_question_response(aq) for aq in tier2_questions],
        )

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

        accepted = await self.repo.apply_autosave_if_newer(
            submission_id=submission.id,
            incoming_seq_num=payload.seq_num,
            student_answers=payload.answers,
            flagged_questions=payload.flagged_questions,
            tab_blur_delta=payload.tab_blur_delta,
            fullscreen_exit_delta=payload.fullscreen_exit_delta,
            violation_event=payload.violation_event,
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

    async def submit_attempt(
        self,
        submission_id: uuid.UUID,
        payload: Optional[SubmitAttemptRequest],
        actor: User,
        now: Optional[datetime] = None,
    ) -> SubmitAttemptResponse:
        """Finalize attempt, auto-score with scoring.py (BR-13), and emit Outbox event."""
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
        return SubmitAttemptResponse(
            submission_id=submission.id,
            quiz_id=quiz.id,
            status=SubmissionStatus(submission.status),
            submitted_at=current_time,
            grades_visible=grades_visible,
            auto_score=submission.auto_score if grades_visible else None,
            final_score=submission.final_score if grades_visible else None,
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
        if current_time >= exp_utc:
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

    # ------------------------------------------------------------------
    # Results & 48-Hour Regrade Workflow (T2-P-M4-04)
    # ------------------------------------------------------------------
    async def get_attempt_result(
        self,
        submission_id: uuid.UUID,
        actor: User,
        now: Optional[datetime] = None,
    ) -> AttemptResultResponse:
        """Return exam result and per-question analysis respecting `grade_release_policy`."""
        submission = await self.repo.get_submission_by_id(submission_id)
        if submission is None:
            raise ExaminationNotFoundException("Khong tim thay bai lam.")

        quiz = None
        if hasattr(self.repo, "get_quiz_by_id"):
            res = self.repo.get_quiz_by_id(submission.quiz_id)
            if hasattr(res, "__await__"):
                quiz = await res
            elif isinstance(res, Quiz):
                quiz = res
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")

        role = await self._assert_course_member(quiz.course_id, actor)
        is_instructor = (
            role in (ContextualRole.INSTRUCTOR, ContextualRole.TA)
            or _is_system_admin(actor)
        )
        if not is_instructor and submission.user_id != actor.id:
            raise ExaminationForbiddenException("Ban khong co quyen xem ket qua bai thi nay.")

        if submission.status == SubmissionStatus.IN_PROGRESS.value:
            raise ExaminationStateException("Bai thi dang trong qua trinh lam, chua co ket qua.")

        current_time = _ensure_utc(now or datetime.now(timezone.utc))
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
        show_details = is_instructor or grades_visible

        questions_analysis: List[ResultQuestionAnalysis] = []
        if show_details:
            attempt_qs = await self.repo.list_attempt_questions(submission.id)
            _, questions_analysis, _ = self._evaluate_submission(
                attempt_qs, dict(submission.student_answers or {}),
                dict(getattr(submission, "manual_scores", None) or {}),
            )

        regrades = await self.repo.list_regrades_by_submission(submission.id)
        return AttemptResultResponse(
            submission_id=submission.id,
            quiz_id=quiz.id,
            quiz_title=quiz.title,
            status=SubmissionStatus(submission.status),
            submitted_at=submission.submitted_at,
            grade_release_policy=GradeReleasePolicy(quiz.grade_release_policy),
            grades_visible=is_instructor or grades_visible,
            release_timestamp=release_info.release_timestamp,
            regrade_deadline=release_info.regrade_deadline,
            can_request_regrade=release_info.can_request_regrade,
            auto_score=submission.auto_score if show_details else None,
            final_score=submission.final_score if show_details else None,
            questions=questions_analysis,
            regrades=[_to_regrade_summary(r) for r in regrades],
        )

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

    async def manually_adjust_submission_score(
        self,
        submission_id: uuid.UUID,
        payload: ManualScoreAdjustmentRequest,
        actor: User,
    ) -> ManualScoreAdjustmentResponse:
        """Correct exactly one submitted attempt without creating an appeal request."""
        submission = await self.repo.get_submission_by_id(submission_id)
        if submission is None:
            raise ExaminationNotFoundException("Khong tim thay bai thi.")
        if submission.status in {SubmissionStatus.IN_PROGRESS.value, SubmissionStatus.REGRADE_PENDING.value}:
            raise ExaminationStateException("Bai thi dang lam hoac co phuc khao cho; chua the chinh diem truc tiep.")
        quiz = await self.repo.get_quiz_by_id(submission.quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")
        await self._assert_instructor(quiz.course_id, actor)
        previous_score = submission.final_score
        if previous_score is None:
            previous_score = submission.auto_score if submission.auto_score is not None else Decimal("0.00")
        previous_score = Decimal(str(previous_score))
        new_score = Decimal(str(payload.new_score)).quantize(Decimal("0.01"))
        if previous_score == new_score:
            raise ExaminationValidationException(
                detail="Diem moi trung voi diem hien tai; khong co thay doi de ghi nhan.",
                field="new_score",
            )

        adjustment = ManualScoreAdjustment(
            quiz_submission_id=submission.id,
            actor_id=actor.id,
            old_score=previous_score,
            new_score=new_score,
            reason=payload.reason,
            feedback=payload.feedback,
        )
        self.db.add(adjustment)
        submission.final_score = new_score
        await self.db.flush()
        await self.repo.enqueue_outbox_event(
            event_type="examination.quiz_score_manually_adjusted",
            aggregate_type="QuizSubmission",
            aggregate_id=submission.id,
            payload={
                "course_id": str(quiz.course_id),
                "quiz_id": str(quiz.id),
                "submission_id": str(submission.id),
                "user_id": str(submission.user_id),
                "adjustment_id": str(adjustment.id),
                "old_score": str(previous_score),
                "new_score": str(new_score),
                "actor_id": str(actor.id),
                "reason": payload.reason,
            },
        )
        self.db.add(UserNotification(
            recipient_id=submission.user_id,
            course_id=quiz.course_id,
            event_type="EXAM_SCORE_ADJUSTED",
            title="Điểm bài thi đã được điều chỉnh",
            body=f"Điểm được cập nhật từ {previous_score} lên {new_score}.",
            target_type="EXAM_SUBMISSION",
            target_id=submission.id,
            target_url=f"/courses/{quiz.course_id}/exams/{quiz.id}/result?submissionId={submission.id}",
            dedupe_key=f"exam-score-adjusted:{adjustment.id}",
            payload={"adjustment_id": str(adjustment.id), "reason": payload.reason,
                     "feedback": payload.feedback, "old_score": str(previous_score),
                     "new_score": str(new_score)},
        ))
        if quiz.grades_published_at is not None:
            await self._emit_grade_revision(
                quiz, submission, source_type="MANUAL", source_ref=adjustment.id,
            )
        await self.db.flush()
        return ManualScoreAdjustmentResponse(
            id=adjustment.id,
            quiz_submission_id=adjustment.quiz_submission_id,
            actor_id=adjustment.actor_id,
            old_score=adjustment.old_score,
            new_score=adjustment.new_score,
            reason=adjustment.reason,
            feedback=adjustment.feedback,
            created_at=adjustment.created_at or datetime.now(timezone.utc),
        )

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
    async def get_question_folder_stats(
        self,
        course_id: uuid.UUID,
        actor: User,
    ) -> QuestionFolderStatsResponse:
        """Return question breakdown per folder and difficulty for exam builder (T2-P-M4-02)."""
        await self._assert_course_member(course_id, actor)
        stats = await self.repo.get_question_folder_stats(course_id)
        folder_items = [QuestionFolderStatsItem(**item) for item in stats]
        by_folder: Dict[str, int] = {}
        by_diff: Dict[str, int] = {"EASY": 0, "MEDIUM": 0, "HARD": 0}
        total_q = 0
        for item in folder_items:
            total_q += item.total
            by_diff["EASY"] += item.EASY
            by_diff["MEDIUM"] += item.MEDIUM
            by_diff["HARD"] += item.HARD
            if item.folder_id is not None:
                by_folder[str(item.folder_id)] = item.total
        return QuestionFolderStatsResponse(
            folders=folder_items,
            total_questions=total_q,
            folders_count=len(by_folder),
            by_folder=by_folder,
            by_difficulty=by_diff,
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

    # Helper exposed for unit testing / Lượt 3B reuse
    @staticmethod
    def get_role_visibility_flags(role: ContextualRole, is_admin: bool = False) -> Tuple[bool, bool]:
        is_instructor = is_admin or role in (ContextualRole.INSTRUCTOR, ContextualRole.TA)
        return is_instructor, not is_instructor
