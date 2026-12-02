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

from app.modules.examination.services import (
    QuestionBankServiceMixin,
    QuizAttemptServiceMixin,
    QuizAutosaveMonitoringServiceMixin,
    QuizConfigServiceMixin,
    QuizGradingSyncServiceMixin,
    QuizRegradeServiceMixin,
)
from app.modules.examination.services.helpers import (
    GradeReleaseWindow, _ensure_utc, resolve_grade_release_window, _normalize_selected_keys,
    _apply_regrade_key_update, _to_attempt_question_response, _to_regrade_summary,
    _is_system_admin, _serialize_options, _validate_security_and_attempts,
    _to_question_response, _to_quiz_summary, _to_quiz_question_response,
)


class ExaminationService(
    QuestionBankServiceMixin,
    QuizConfigServiceMixin,
    QuizGradingSyncServiceMixin,
    QuizAttemptServiceMixin,
    QuizAutosaveMonitoringServiceMixin,
    QuizRegradeServiceMixin,
):
    """Unified Examination service facade."""

    def __init__(
        self,
        db: AsyncSession,
        repo: Optional[ExaminationRepository] = None,
        course_public: Optional[CoursePublicService] = None,
    ):
        self.db = db
        self.repo = repo or ExaminationRepository(db)
        self.course_public = course_public or CoursePublicService(db)


def get_role_visibility_flags(role: ContextualRole, is_admin: bool = False) -> Tuple[bool, bool]:
    return is_admin or role in {ContextualRole.INSTRUCTOR, ContextualRole.TA}, role == ContextualRole.STUDENT
