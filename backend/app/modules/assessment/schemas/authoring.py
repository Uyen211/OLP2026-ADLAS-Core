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

"""Pydantic DTOs for assignment authoring, Mastery rubric and integrity pledge (TV3)."""

from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Dict, List, Literal, Optional
import uuid
from pydantic import BaseModel, ConfigDict, Field, field_validator

AIPolicyLevel = Literal["GREEN", "YELLOW", "RED"]
VivaDifficulty = Literal["EASY", "MEDIUM", "HARD"]
SubmissionType = Literal["FILE_UPLOAD", "GIT_REPOSITORY", "HYBRID"]
MasteryLevelCode = Literal["EXCELLENT", "GOOD", "PROFICIENT", "INSUFFICIENT"]

MASTERY_LEVELS = ("EXCELLENT", "GOOD", "PROFICIENT", "INSUFFICIENT")
RUBRIC_TOTAL_POINTS = Decimal("10.0")


def _clean_title(value: str) -> str:
    trimmed = value.strip()
    if not 5 <= len(trimmed) <= 150:
        raise ValueError("Title must contain between 5 and 150 characters.")
    return trimmed


# ----------------------------------------------------------------------
# Assignment authoring (T2-P-M3-01)
# ----------------------------------------------------------------------
class AssignmentCreateRequest(BaseModel):
    """Payload to create an assignment as Draft (default) or Published."""

    title: str
    # Draft creation is intentionally minimal; instructions and milestones are
    # completed later in the Assignment Workspace before publish.
    instructions: str = Field("", max_length=20000)
    attachment_url: Optional[str] = Field(None, max_length=500)
    submission_type: SubmissionType = "HYBRID"
    allowed_extensions: str = Field(".zip,.pdf,.docx", max_length=100)
    max_file_size_mb: int = Field(25, ge=1, le=500)
    is_group_assignment: bool = False
    is_transfer_task: bool = False
    assignment_type: str = "standard"
    grade_category: Optional[Literal["ASSIGNMENT", "PRACTICE", "HOMEWORK", "MIDTERM", "FINAL"]] = None
    group_formation_mode: str = "SELF_FORM"
    group_min_size: int = Field(1, ge=1, le=50)
    group_max_size: int = Field(5, ge=1, le=50)
    group_formation_deadline: Optional[datetime] = None
    topic_management_mode: str = "INSTRUCTOR_PROVIDED"
    is_peer_review_required: bool = False
    submission_schedule_mode: str = "SINGLE"
    grade_group_id: Optional[uuid.UUID] = None
    weight_percent: Optional[Decimal] = Field(None, ge=0, le=100)
    max_points: Decimal = Field(Decimal("10.0"), gt=0, le=1000)
    available_from: Optional[datetime] = None
    # A draft may be created before its first milestone/schedule is known.
    due_date: Optional[datetime] = None
    until_date: Optional[datetime] = None
    late_penalty_percent: Decimal = Field(Decimal("5.0"), ge=0, le=100)
    is_viva_required: bool = False
    viva_question_count: int = Field(3, ge=1, le=10)
    viva_difficulty: VivaDifficulty = "MEDIUM"
    ai_policy_level: AIPolicyLevel = "YELLOW"
    max_attempts: Optional[int] = Field(None, ge=1, le=50)
    publish: bool = False

    @field_validator("title")
    @classmethod
    def _validate_title(cls, v: str) -> str:
        return _clean_title(v)


class AssignmentUpdateRequest(BaseModel):
    """Partial update of assignment configuration (all fields optional)."""

    title: Optional[str] = None
    instructions: Optional[str] = Field(None, min_length=1)
    attachment_url: Optional[str] = Field(None, max_length=500)
    submission_type: Optional[SubmissionType] = None
    allowed_extensions: Optional[str] = Field(None, max_length=100)
    max_file_size_mb: Optional[int] = Field(None, ge=1, le=500)
    is_group_assignment: Optional[bool] = None
    is_transfer_task: Optional[bool] = None
    assignment_type: Optional[str] = None
    grade_category: Optional[Literal["ASSIGNMENT", "PRACTICE", "HOMEWORK", "MIDTERM", "FINAL"]] = None
    group_formation_mode: Optional[str] = None
    group_min_size: Optional[int] = Field(None, ge=1, le=50)
    group_max_size: Optional[int] = Field(None, ge=1, le=50)
    group_formation_deadline: Optional[datetime] = None
    topic_management_mode: Optional[str] = None
    is_peer_review_required: Optional[bool] = None
    submission_schedule_mode: Optional[str] = None
    grade_group_id: Optional[uuid.UUID] = None
    weight_percent: Optional[Decimal] = Field(None, ge=0, le=100)
    max_points: Optional[Decimal] = Field(None, gt=0, le=1000)
    available_from: Optional[datetime] = None
    due_date: Optional[datetime] = None
    until_date: Optional[datetime] = None
    late_penalty_percent: Optional[Decimal] = Field(None, ge=0, le=100)
    is_viva_required: Optional[bool] = None
    viva_question_count: Optional[int] = Field(None, ge=1, le=10)
    viva_difficulty: Optional[VivaDifficulty] = None
    ai_policy_level: Optional[AIPolicyLevel] = None
    max_attempts: Optional[int] = Field(None, ge=1, le=50)

    @field_validator("title")
    @classmethod
    def _validate_title(cls, v: Optional[str]) -> Optional[str]:
        return None if v is None else _clean_title(v)


class AssignmentAuthoringResponse(BaseModel):
    id: uuid.UUID
    course_id: uuid.UUID
    title: str
    instructions: str
    attachment_url: Optional[str] = None
    submission_type: str
    allowed_extensions: str
    max_file_size_mb: int
    is_group_assignment: bool
    is_transfer_task: bool
    assignment_type: Optional[str] = "standard"
    group_formation_mode: Optional[str] = "SELF_FORM"
    group_min_size: Optional[int] = 3
    group_max_size: Optional[int] = 5
    group_formation_deadline: Optional[datetime] = None
    topic_management_mode: Optional[str] = "INSTRUCTOR_PROVIDED"
    is_peer_review_required: Optional[bool] = True
    submission_schedule_mode: Optional[str] = "SINGLE"
    grade_group_id: Optional[uuid.UUID] = None
    is_graded: bool = True
    grade_category: Optional[str] = None
    weight_percent: Optional[float] = None
    available_from: Optional[datetime] = None

    @field_validator("assignment_type", mode="before")
    @classmethod
    def _default_type(cls, v: Any) -> str:
        return v or "standard"

    @field_validator("group_min_size", mode="before")
    @classmethod
    def _default_min_size(cls, v: Any) -> int:
        return 1 if v is None else v

    @field_validator("group_max_size", mode="before")
    @classmethod
    def _default_max_size(cls, v: Any) -> int:
        return 1 if v is None else v
    due_date: datetime
    until_date: Optional[datetime] = None
    late_penalty_percent: float
    is_viva_required: bool
    viva_question_count: int
    viva_difficulty: VivaDifficulty = "MEDIUM"
    ai_policy_level: str
    is_published: bool
    max_points: float
    max_attempts: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)

    @field_validator("viva_difficulty", mode="before")
    @classmethod
    def _default_viva_difficulty(cls, value: Any) -> str:
        return value or "MEDIUM"


class AssignmentDeleteResponse(BaseModel):
    id: uuid.UUID
    deleted: bool = True


# ----------------------------------------------------------------------
# Rubric (T2-P-M3-02)
# ----------------------------------------------------------------------
class MasteryLevelSchema(BaseModel):
    """One of the four Mastery levels of a criterion."""

    level: MasteryLevelCode
    label: Optional[str] = Field(None, max_length=100)
    description: str = Field("", max_length=1000)
    points: Decimal = Field(..., ge=0, decimal_places=1)


class RubricCriterionSchema(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = Field(None, max_length=1000)
    lo_id: Optional[uuid.UUID] = None
    competency_code: Optional[str] = Field(None, max_length=20)
    max_points: Decimal = Field(..., gt=0, decimal_places=1)
    rating_levels: List[MasteryLevelSchema] = Field(..., min_length=4, max_length=4)

    @field_validator("rating_levels")
    @classmethod
    def _validate_levels(cls, levels: List[MasteryLevelSchema]) -> List[MasteryLevelSchema]:
        codes = [lv.level for lv in levels]
        if set(codes) != set(MASTERY_LEVELS) or len(codes) != 4:
            raise ValueError("Exactly 4 distinct Mastery levels are required.")
        order = {code: i for i, code in enumerate(MASTERY_LEVELS)}
        return sorted(levels, key=lambda lv: order[lv.level])


class RubricSaveRequest(BaseModel):
    title: str = Field("Rubric", min_length=1, max_length=200)
    criteria: List[RubricCriterionSchema] = Field(..., min_length=1)

    def total_points(self) -> Decimal:
        """Exact Decimal sum of all criterion max points."""
        return sum((c.max_points for c in self.criteria), Decimal("0"))


class RubricCriterionResponse(BaseModel):
    id: uuid.UUID
    title: str
    description: Optional[str] = None
    lo_id: Optional[uuid.UUID] = None
    competency_code: Optional[str] = None
    max_points: float
    rating_levels: List[Dict[str, Any]]
    order_index: int


class RubricResponse(BaseModel):
    assignment_id: uuid.UUID
    exists: bool = False
    rubric_id: Optional[uuid.UUID] = None
    title: Optional[str] = None
    total_points: float = 10.0
    is_frozen: bool = False
    version: int = 0
    submission_count: int = 0
    criteria: List[RubricCriterionResponse] = Field(default_factory=list)


# ----------------------------------------------------------------------
# Integrity pledge (T2-P-M3-03)
# ----------------------------------------------------------------------
class PledgeTerm(BaseModel):
    code: str
    text: str


class PledgeSignRequest(BaseModel):
    accepted: bool = Field(..., description="Student ticked the pledge checkbox")
    self_contribution_pct: int = Field(100, ge=0, le=100)
    tools_used: List[str] = Field(default_factory=list)
    usage_description: Optional[str] = Field(None, max_length=1000)


class PledgeStatusResponse(BaseModel):
    assignment_id: uuid.UUID
    pledge_version: str
    ai_policy_level: str
    terms: List[PledgeTerm]
    signed: bool = False
    signed_at: Optional[datetime] = None
    self_contribution_pct: Optional[int] = None


class PledgeSignResponse(PledgeStatusResponse):
    pledge_id: uuid.UUID


# ----------------------------------------------------------------------
# Milestones (TV3 Feature)
# ----------------------------------------------------------------------
class MilestoneCreateSchema(BaseModel):
    id: Optional[uuid.UUID] = None
    title: str = Field(..., min_length=1, max_length=200)
    note: Optional[str] = Field(None, max_length=10000)
    guide_artifact_key: Optional[str] = Field(None, max_length=500)
    weight_percent: Decimal = Field(..., ge=0, le=100)
    is_graded: bool = True
    grade_category: Optional[Literal["ASSIGNMENT", "MIDTERM", "FINAL"]] = None
    due_date: datetime
    until_date: Optional[datetime] = None
    sort_order: int = Field(1, ge=1)
    is_viva_required: bool = False
    viva_difficulty: VivaDifficulty = "MEDIUM"
    viva_question_count: int = Field(3, ge=1, le=10)

    @field_validator("until_date")
    @classmethod
    def _validate_dates(cls, until_date: Optional[datetime], info: Any) -> Optional[datetime]:
        due_date = info.data.get("due_date")
        if due_date and until_date:
            due_utc = due_date if due_date.tzinfo else due_date.replace(tzinfo=timezone.utc)
            until_utc = until_date if until_date.tzinfo else until_date.replace(tzinfo=timezone.utc)
            if until_utc < due_utc:
                raise ValueError("Milestone until_date cannot be earlier than due_date.")
        return until_date


class MilestoneUpdateSchema(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    weight_percent: Optional[Decimal] = Field(None, ge=0, le=100)
    due_date: Optional[datetime] = None
    until_date: Optional[datetime] = None
    sort_order: Optional[int] = Field(None, ge=1)
    is_viva_required: Optional[bool] = None
    viva_difficulty: Optional[VivaDifficulty] = None
    viva_question_count: Optional[int] = Field(None, ge=1, le=10)


class MilestoneResponse(BaseModel):
    id: uuid.UUID
    assignment_id: uuid.UUID
    title: str
    note: Optional[str] = None
    guide_artifact_key: Optional[str] = None
    weight_percent: float
    is_graded: bool = True
    grade_category: Optional[str] = None
    due_date: datetime
    until_date: Optional[datetime] = None
    sort_order: int
    is_viva_required: bool = False
    viva_difficulty: VivaDifficulty = "MEDIUM"
    viva_question_count: int = 3
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MilestonesBatchCreateRequest(BaseModel):
    milestones: List[MilestoneCreateSchema]

    @field_validator("milestones")
    @classmethod
    def _validate_weights_sum(cls, v: List[MilestoneCreateSchema]) -> List[MilestoneCreateSchema]:
        if not v:
            return v
        if any(not m.is_graded and m.weight_percent != 0 for m in v):
            raise ValueError("Milestones marked no-grade must have weight_percent=0.")
        total = sum((m.weight_percent for m in v if m.is_graded), Decimal("0"))
        if not any(m.is_graded for m in v):
            return v
        if total != Decimal("100.0"):
            raise ValueError(f"Total weight of milestones must be exactly 100% (got {total}%).")
        return v


# ----------------------------------------------------------------------
# Topics & Groups (TV3 Feature)
# ----------------------------------------------------------------------
