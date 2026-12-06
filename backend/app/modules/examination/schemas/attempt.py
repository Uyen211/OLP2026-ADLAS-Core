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

from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, List, Literal, Optional
import uuid
from pydantic import BaseModel, Field, field_validator, model_validator
from app.modules.course.enums import BloomLevel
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

# ------------------------------------------------------------------
class AttemptStartRequest(BaseModel):
    """Payload for POST /api/v1/examinations/quizzes/{quiz_id}/attempts/start."""

    passcode: Optional[str] = Field(None, max_length=50)


class AttemptQuestionResponse(BaseModel):
    """Tier-2 per-student shuffled question (never includes `is_correct` or explanation)."""

    id: uuid.UUID
    question_order: int
    question_type: QuestionType
    question_text: str
    options_snapshot: List[Dict[str, Any]]
    default_points: Decimal


class AttemptStartResponse(BaseModel):
    """Response for starting a new attempt or resuming an active IN_PROGRESS session."""

    submission_id: uuid.UUID
    quiz_id: uuid.UUID
    attempt_number: int
    resumed: bool
    status: SubmissionStatus
    started_at: datetime
    expires_at: datetime
    remaining_seconds: int
    seq_num: int
    student_answers: Dict[str, Any] = Field(default_factory=dict)
    flagged_questions: List[str] = Field(default_factory=list)
    security_mode: SecurityMode
    strict_mode_enabled: bool = True
    is_ai_locked: bool = False
    questions: List[AttemptQuestionResponse]


class AutosaveRequest(BaseModel):
    """Payload for POST /api/v1/examinations/attempts/{submission_id}/autosave."""

    seq_num: int = Field(..., ge=1)
    answers: Dict[str, Any] = Field(default_factory=dict)
    flagged_questions: Optional[List[str]] = None
    tab_blur_delta: int = Field(0, ge=0, le=100)
    fullscreen_exit_delta: int = Field(0, ge=0, le=100)
    violation_event: Optional[Dict[str, Any]] = None


class AutosaveResponse(BaseModel):
    """Acknowledgement for monotonic autosave ingestion."""

    submission_id: uuid.UUID
    accepted: bool
    seq_num: int
    remaining_seconds: int
    tab_blur_count: int
    fullscreen_exit_count: int
    strike_count: Optional[int] = 0
    is_flagged: Optional[bool] = False

    @field_validator("strike_count", mode="before")
    @classmethod
    def _default_strikes(cls, v: Any) -> int:
        return 0 if v is None else v

    @field_validator("is_flagged", mode="before")
    @classmethod
    def _default_flagged(cls, v: Any) -> bool:
        return False if v is None else v


class SubmitAttemptRequest(BaseModel):
    """Optional final answers payload for POST /api/v1/examinations/attempts/{submission_id}/submit."""

    answers: Optional[Dict[str, Any]] = None
    flagged_questions: Optional[List[str]] = None


class ForceStopAttemptRequest(BaseModel):
    reason: str = Field(..., min_length=10, max_length=2000)


class AttemptActivityEventResponse(BaseModel):
    sequence_no: int
    event_type: str
    actor_id: Optional[uuid.UUID] = None
    occurred_at: datetime
    reason: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)


class ForceStopAttemptResponse(BaseModel):
    submission_id: uuid.UUID
    status: SubmissionStatus
    submitted_at: datetime
    auto_score: Decimal
    final_score: Decimal


class SubmitAttemptResponse(BaseModel):
    """Response returned immediately after submitting and auto-grading an attempt."""

    submission_id: uuid.UUID
    quiz_id: uuid.UUID
    status: SubmissionStatus
    submitted_at: datetime
    grades_visible: bool
    auto_score: Optional[Decimal] = None
    final_score: Optional[Decimal] = None


class ActiveSessionResponse(BaseModel):
    """Lightweight session status for GET /quizzes/{quiz_id}/active-session (E-13)."""

    has_active_session: bool
    quiz_id: uuid.UUID
    submission_id: Optional[uuid.UUID] = None
    expires_at: Optional[datetime] = None


# ------------------------------------------------------------------
# Results & 48-Hour Regrade Workflow (T2-P-M4-04)
# ------------------------------------------------------------------
class ResultQuestionAnalysis(BaseModel):
    """Per-question grading breakdown shown once grades are released."""

    attempt_question_id: uuid.UUID
    question_order: int
    question_type: QuestionType
    question_text: str
    default_points: Decimal
    earned_points: Decimal
    is_correct: bool
    selected_keys: List[str] = Field(default_factory=list)
    correct_keys: List[str] = Field(default_factory=list)
    essay_answer: Optional[str] = None
    options_snapshot: List[Dict[str, Any]] = Field(default_factory=list)
    explanation_snapshot: Optional[str] = None
    ai_essay_proposal: Optional[Dict[str, Any]] = None
    instructor_feedback: Optional[str] = None


class RegradeSummaryResponse(BaseModel):
    """Single regrade request record."""

    id: uuid.UUID
    submission_id: uuid.UUID
    attempt_question_id: Optional[uuid.UUID] = None
    student_reason: str
    evidence_url: Optional[str] = None
    regrade_scope: RegradeScope
    status: RegradeStatus
    old_score: Decimal
    new_score: Optional[Decimal] = None
    reviewer_feedback: Optional[str] = None
    reviewed_by: Optional[uuid.UUID] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime


class AttemptResultResponse(BaseModel):
    """Exam result response respecting `grade_release_policy` and 48h regrade deadline."""

    submission_id: uuid.UUID
    quiz_id: uuid.UUID
    quiz_title: str
    status: SubmissionStatus
    submitted_at: Optional[datetime] = None
    grade_release_policy: GradeReleasePolicy
    grades_visible: bool
    release_timestamp: Optional[datetime] = None
    regrade_deadline: Optional[datetime] = None
    can_request_regrade: bool
    auto_score: Optional[Decimal] = None
    final_score: Optional[Decimal] = None
    questions: List[ResultQuestionAnalysis] = Field(default_factory=list)
    regrades: List[RegradeSummaryResponse] = Field(default_factory=list)
