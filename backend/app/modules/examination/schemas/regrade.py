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
from app.modules.examination.schemas.attempt import AttemptActivityEventResponse, RegradeSummaryResponse

class RegradeCreateRequest(BaseModel):
    """Payload for POST /api/v1/examinations/attempts/{submission_id}/regrades."""

    attempt_question_id: uuid.UUID
    student_reason: str = Field(..., min_length=30, max_length=500)
    evidence_url: Optional[str] = Field(None, max_length=500)

    @field_validator("student_reason")
    @classmethod
    def strip_reason(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 30:
            raise ValueError("Ly do phuc khao phai co tu 30 den 500 ky tu.")
        return cleaned


class RegradeReviewRequest(BaseModel):
    """Payload for POST /api/v1/examinations/regrades/{regrade_id}/review."""

    approved: bool
    regrade_scope: Literal["SINGLE_STUDENT"] = "SINGLE_STUDENT"
    new_score: Optional[Decimal] = Field(None, ge=Decimal("0.0"), le=Decimal("10.0"))
    correct_option_ids: Optional[List[str]] = None
    award_full_question_credit: bool = False
    reviewer_feedback: str = Field(..., min_length=3, max_length=1000)

    @field_validator("reviewer_feedback")
    @classmethod
    def strip_feedback(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Phan hoi cua giang vien phai co it nhat 3 ky tu.")
        return cleaned


class RegradeReviewResponse(BaseModel):
    """Result of instructor reviewing a regrade request (SINGLE_STUDENT or ENTIRE_CLASS)."""

    regrade: RegradeSummaryResponse
    affected_submissions_count: int = 0
    closed_pending_regrades_count: int = 0


class ManualScoreAdjustmentRequest(BaseModel):
    new_score: Decimal = Field(..., ge=Decimal("0"), le=Decimal("10"))
    reason: str = Field("", max_length=4000)
    feedback: Optional[str] = Field(None, max_length=1000)

    @field_validator("reason")
    @classmethod
    def strip_reason(cls, value: str) -> str:
        return value.strip()


class ManualScoreAdjustmentResponse(BaseModel):
    id: uuid.UUID
    quiz_submission_id: uuid.UUID
    actor_id: uuid.UUID
    old_score: Decimal
    new_score: Decimal
    reason: str
    feedback: Optional[str] = None
    created_at: datetime


# ------------------------------------------------------------------
# TV3 Extensions: Folder Stats, Violations & Alert Timeline Review
# ------------------------------------------------------------------
class QuestionFolderStatsItem(BaseModel):
    folder_id: Optional[uuid.UUID] = None
    name: str
    EASY: int = 0
    MEDIUM: int = 0
    HARD: int = 0
    total: int = 0


class QuestionFolderStatsResponse(BaseModel):
    folders: List[QuestionFolderStatsItem]
    total_questions: int = 0
    folders_count: int = 0
    by_folder: Dict[str, int] = Field(default_factory=dict)
    by_difficulty: Dict[str, int] = Field(default_factory=dict)


class ViolationRecordRequest(BaseModel):
    violation_type: str = Field(..., description="TAB_SWITCH, EXIT_FULLSCREEN, WINDOW_BLUR, or COPY_PASTE")
    client_ts: Optional[str] = None


class ViolationRecordResponse(BaseModel):
    strike_count: int
    max_strikes: int
    is_flagged: bool


class AttemptReviewSummaryResponse(BaseModel):
    id: uuid.UUID
    quiz_id: uuid.UUID
    user_id: uuid.UUID
    student_name: Optional[str] = None
    student_email: Optional[str] = None
    attempt_number: int
    strike_count: int = 0
    is_flagged: bool = False
    auto_score: Optional[Decimal] = None
    final_score: Optional[Decimal] = None
    status: str
    review_decision: Optional[str] = None
    instructor_note: Optional[str] = None
    violation_logs: List[Dict[str, Any]] = Field(default_factory=list)
    started_at: datetime
    submitted_at: Optional[datetime] = None
    activity_timeline: List[AttemptActivityEventResponse] = Field(default_factory=list)


class ExamMonitorStudentResponse(BaseModel):
    user_id: uuid.UUID
    user_code: Optional[str] = None
    full_name: str
    status: str
    attempt: Optional[AttemptReviewSummaryResponse] = None
    last_ack_at: Optional[datetime] = None
    last_activity_at: Optional[datetime] = None
    connection_status: str = "UNKNOWN"


class FinalizeReviewRequest(BaseModel):
    review_decision: str = Field(..., description="ACCEPTED or INVALIDATED")
    essay_scores: Dict[str, float] = Field(default_factory=dict)
    essay_feedbacks: Dict[str, str] = Field(default_factory=dict)
    instructor_note: Optional[str] = None
