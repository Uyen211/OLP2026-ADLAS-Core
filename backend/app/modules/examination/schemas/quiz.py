# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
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
from app.modules.examination.schemas.question_bank import DrawRuleSchema

def _normalize_room_passcode(value: Optional[str]) -> Optional[str]:
    if value is None or not value.strip():
        return None
    cleaned = value.strip().upper()
    if len(cleaned) != 6 or not cleaned.isascii() or not cleaned.isalnum():
        raise ValueError("Mật khẩu phòng thi phải gồm đúng 6 chữ cái hoặc chữ số ASCII.")
    return cleaned



# ------------------------------------------------------------------
# Quizzes, Snapshots & Security Room Settings
# ------------------------------------------------------------------
class QuizMatrixRuleSchema(BaseModel):
    """Single matrix cell specifying how many questions to draw from a bank."""

    bank_id: uuid.UUID
    bloom_level: Optional[BloomLevel] = None
    lo_id: Optional[uuid.UUID] = None
    count: int = Field(..., ge=1, le=500)


class QuizCreate(BaseModel):
    """Payload for POST /api/v1/examinations/courses/{course_id}/quizzes."""

    title: str = Field(..., min_length=3, max_length=200)
    time_limit_mins: int = Field(45, ge=1, le=600)
    available_from: datetime
    available_until: datetime
    late_entry_minutes: int = Field(0, ge=0, le=120)
    late_entry_policy: LateEntryPolicy = LateEntryPolicy.SHRINK_TO_CLOSE
    passcode: Optional[str] = Field(None, max_length=50)
    grade_release_policy: GradeReleasePolicy = GradeReleasePolicy.AFTER_CLOSE
    security_mode: SecurityMode = SecurityMode.CONTROLLED
    max_attempts: int = Field(1, ge=1, le=100)
    shuffle_questions: bool = True
    shuffle_options: bool = True
    snapshot_mode: bool = True
    matrix_config: List[QuizMatrixRuleSchema] = Field(default_factory=list)
    question_ids: List[uuid.UUID] = Field(default_factory=list)
    grade_group_id: Optional[uuid.UUID] = None
    grade_category: Optional[str] = Field("assignments", description="assignments, midterm, final, or practice")
    weight_percent: Optional[Decimal] = Field(None, ge=0, le=100)
    is_graded: bool = True
    grade_multiplier: Decimal = Decimal("1.00")
    selection_mode: str = "manual"  # manual, random_draw
    draw_rules: List[DrawRuleSchema] = Field(default_factory=list)
    strict_mode_enabled: bool = True
    max_strikes: int = 3

    @field_validator("passcode")
    @classmethod
    def normalize_passcode(cls, value: Optional[str]) -> Optional[str]:
        return _normalize_room_passcode(value)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Ten ky thi phai co it nhat 3 ky tu.")
        return cleaned


class QuizSettingsUpdate(BaseModel):
    """Payload for PUT /api/v1/examinations/quizzes/{quiz_id}/settings."""

    title: Optional[str] = Field(None, min_length=3, max_length=200)
    time_limit_mins: int = Field(..., ge=1, le=600)
    available_from: datetime
    available_until: datetime
    late_entry_minutes: int = Field(0, ge=0, le=120)
    late_entry_policy: LateEntryPolicy = LateEntryPolicy.SHRINK_TO_CLOSE
    passcode: Optional[str] = Field(None, max_length=50)
    remove_passcode: bool = False
    security_mode: SecurityMode = SecurityMode.CONTROLLED
    max_attempts: int = Field(1, ge=1, le=100)
    grade_release_policy: GradeReleasePolicy = GradeReleasePolicy.AFTER_CLOSE
    shuffle_questions: bool = True
    shuffle_options: bool = True
    grade_group_id: Optional[uuid.UUID] = None
    grade_category: Optional[Literal["assignments", "midterm", "final", "practice"]] = None
    weight_percent: Optional[Decimal] = Field(None, ge=Decimal("0"), le=Decimal("100"))
    is_graded: Optional[bool] = None
    grade_multiplier: Optional[Decimal] = None
    selection_mode: Optional[str] = None
    draw_rules: Optional[List[DrawRuleSchema]] = None
    strict_mode_enabled: Optional[bool] = None
    max_strikes: Optional[int] = None

    @field_validator("passcode")
    @classmethod
    def normalize_passcode(cls, value: Optional[str]) -> Optional[str]:
        return _normalize_room_passcode(value)


class QuizQuestionSnapshotResponse(BaseModel):
    """Frozen Tier-1 quiz question snapshot (sanitized when viewed by students)."""

    id: uuid.UUID
    question_id: Optional[uuid.UUID] = None
    lo_id: Optional[uuid.UUID] = None
    question_order: int
    question_type: QuestionType
    question_text_snapshot: str
    options_snapshot: List[Dict[str, Any]]
    explanation_snapshot: Optional[str] = None
    default_points: Decimal


class QuizSummaryResponse(BaseModel):
    """Quiz summary card for course exam listings."""

    id: uuid.UUID
    course_id: uuid.UUID
    title: str
    status: QuizStatus
    time_limit_mins: int
    available_from: datetime
    available_until: datetime
    late_entry_minutes: int = 0
    late_entry_policy: LateEntryPolicy = LateEntryPolicy.SHRINK_TO_CLOSE
    security_mode: SecurityMode
    strict_mode_enabled: bool = True
    max_attempts: int
    grade_release_policy: GradeReleasePolicy
    grades_published_at: Optional[datetime] = None
    has_passcode: bool
    passcode: Optional[str] = None
    shuffle_questions: bool
    shuffle_options: bool
    snapshot_mode: bool
    question_count: int = 0
    has_essay: bool = False
    grade_group_id: Optional[uuid.UUID] = None
    grade_category: Optional[str] = None
    weight_percent: Optional[float] = None
    grade_multiplier: Decimal = Decimal("1.00")
    used_attempts: int = 0
    latest_submission_id: Optional[uuid.UUID] = None
    latest_score: Optional[float] = None
    regrade_status: Optional[str] = None
    attempted_students: int = 0
    total_students: int = 0
    flagged_count: int = 0
    pending_essay_count: int = 0
    created_at: datetime
    updated_at: datetime


class QuizDetailResponse(QuizSummaryResponse):
    """Detailed quiz view including matrix_config and frozen questions (for instructors)."""

    matrix_config: List[Dict[str, Any]] = Field(default_factory=list)
    questions: List[QuizQuestionSnapshotResponse] = Field(default_factory=list)


class PasscodeRegenerateResponse(BaseModel):
    """Response for POST /api/v1/examinations/quizzes/{quiz_id}/passcode/regenerate."""

    quiz_id: uuid.UUID
    passcode: str


class PublishGradesResponse(BaseModel):
    """Response for POST /api/v1/examinations/quizzes/{quiz_id}/publish-grades."""

    quiz_id: uuid.UUID
    grades_published_at: datetime


class QuizScoreBucket(BaseModel):
    label: str
    count: int


class QuizQuestionStatItem(BaseModel):
    question_text: str
    question_type: str
    total_attempts: int
    wrong_count: int
    wrong_rate_percent: float


class QuizAnalyticsResponse(BaseModel):
    quiz_id: uuid.UUID
    quiz_title: str
    total_students: int
    attempted_students: int
    not_attempted_students: int
    total_submissions: int
    average_score: Optional[float] = None
    highest_score: Optional[float] = None
    lowest_score: Optional[float] = None
    score_distribution: List[QuizScoreBucket] = Field(default_factory=list)
    top_missed_questions: List[QuizQuestionStatItem] = Field(default_factory=list)
    flagged_count: int = 0
    not_attempted_list: List[Dict[str, str]] = Field(default_factory=list)
    lo_breakdown: List[Dict[str, Any]] = Field(default_factory=list)


# ------------------------------------------------------------------
# Exam Attempts, Resume Exam & 2-Tier Autosave (T2-P-M4-03)
