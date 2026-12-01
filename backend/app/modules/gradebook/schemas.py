# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Request and response contracts for the Gradebook bounded context."""

from datetime import datetime
from decimal import Decimal
from typing import Dict, List, Optional
import uuid
from pydantic import BaseModel, ConfigDict, Field


class GradeColumnResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    group_id: uuid.UUID
    item_type: str
    item_id: Optional[uuid.UUID] = None
    title: str
    max_points: Decimal
    weight_within_group: Optional[Decimal] = None
    multiplier: Optional[Decimal] = None
    is_muted: bool
    is_active: bool
    version: int


class GradeGroupResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    group_name: str
    category_scope: str
    weight_percent: Decimal
    distribution_mode: str
    drop_lowest_count: int
    is_hurdle: bool
    hurdle_min_score: Optional[Decimal] = None
    is_active: bool
    version: int
    columns: List[GradeColumnResponse] = Field(default_factory=list)
    allocated_percent: Decimal = Decimal("0")
    remaining_percent: Decimal = Decimal("100")


class GradeCategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    category_key: str
    display_order: int
    weight_percent: Decimal
    is_active: bool = True
    version: int = 1


class GradeCategoryInput(BaseModel):
    category_key: str = Field(..., pattern="^(assignments|attendance|final|midterm)$")
    display_order: int = Field(..., ge=1, le=4)
    weight_percent: Decimal = Field(..., ge=0, le=100)
    is_active: bool = True
    version: int = Field(1, ge=1)


class GradebookStructureResponse(BaseModel):
    course_id: uuid.UUID
    structure_version: int
    total_weight: Decimal
    is_ready: bool
    categories: List[GradeCategoryResponse] = Field(default_factory=list)
    groups: List[GradeGroupResponse] = Field(default_factory=list)


class GradeGroupInput(BaseModel):
    id: Optional[uuid.UUID] = None
    version: Optional[int] = None
    group_name: str = Field(..., min_length=2, max_length=100)
    category_scope: str = Field("assignments", pattern="^(assignments|attendance|final|midterm)$")
    weight_percent: Decimal = Field(..., ge=0, le=100)
    distribution_mode: str = Field("EQUAL", pattern="^(EQUAL|CUSTOM|MULTIPLIER)$")
    drop_lowest_count: int = Field(0, ge=0, le=100)
    is_hurdle: bool = False
    hurdle_min_score: Optional[Decimal] = Field(Decimal("4.0"), ge=1, le=5)
    is_active: bool = True


class GradebookStructureUpdate(BaseModel):
    expected_version: int = Field(..., ge=1)
    categories: List[GradeCategoryInput] = Field(default_factory=list, min_length=4, max_length=4)
    groups: List[GradeGroupInput] = Field(default_factory=list, max_length=30)


class GradeColumnCreate(BaseModel):
    item_type: str = Field("MANUAL", min_length=2, max_length=30)
    title: str = Field(..., min_length=2, max_length=150)
    max_points: Decimal = Field(Decimal("10.0"), gt=0, le=1000)
    item_id: Optional[uuid.UUID] = None
    weight_within_group: Optional[Decimal] = Field(None, gt=0, le=100)
    multiplier: Optional[Decimal] = Field(None, gt=0, le=1000)
    is_muted: bool = True


class GradeColumnUpdate(BaseModel):
    expected_version: int = Field(..., ge=1)
    title: Optional[str] = Field(None, min_length=2, max_length=150)
    max_points: Optional[Decimal] = Field(None, gt=0, le=1000)
    weight_within_group: Optional[Decimal] = Field(None, gt=0, le=100)
    multiplier: Optional[Decimal] = Field(None, gt=0, le=1000)
    is_muted: Optional[bool] = None
    is_active: Optional[bool] = None


class GradeColumnCellResponse(BaseModel):
    grade_id: Optional[uuid.UUID] = None
    official_score: Optional[Decimal] = None
    proposed_ai_score: Optional[Decimal] = None
    is_overridden: bool = False
    version: int = 0


class StudentGradeRow(BaseModel):
    user_id: uuid.UUID
    user_code: Optional[str] = None
    full_name: str
    email: str
    cells: Dict[str, GradeColumnCellResponse] = Field(default_factory=dict)
    category_scores: Dict[str, Optional[Decimal]] = Field(default_factory=dict)
    process_score_10: Optional[Decimal] = None
    final_score_10: Optional[Decimal] = None
    total_score_10: Optional[Decimal] = None
    gpa_4: Optional[Decimal] = None
    letter_grade: Optional[str] = None
    hurdle_status: str = "NOT_APPLICABLE"
    is_provisional: bool = True
    missing_columns_count: int = 0


class GradebookPageResponse(BaseModel):
    course_id: uuid.UUID
    course_name: str
    structure_version: int
    total_weight: Decimal
    is_ready: bool
    categories: List[GradeCategoryResponse] = Field(default_factory=list)
    groups: List[GradeGroupResponse] = Field(default_factory=list)
    students: List[StudentGradeRow] = Field(default_factory=list)
    calculated_at: Optional[datetime] = None


class GradeCellUpdate(BaseModel):
    column_id: uuid.UUID
    user_id: uuid.UUID
    official_score: Optional[Decimal] = Field(None, ge=0, le=1000)
    expected_version: int = Field(..., ge=0)
    reason: Optional[str] = Field(None, max_length=1000)
    correlation_id: Optional[str] = Field(None, max_length=100)


class GradeCellUpdateResponse(BaseModel):
    grade_id: uuid.UUID
    column_id: uuid.UUID
    user_id: uuid.UUID
    official_score: Optional[Decimal] = None
    version: int
    total_score_10: Optional[Decimal] = None


class RecalculateResponse(BaseModel):
    course_id: uuid.UUID
    students_calculated: int
    is_provisional_count: int
    structure_version: int
    calculated_at: datetime


class ColumnPublicationResponse(BaseModel):
    column_id: uuid.UUID
    title: str
    is_muted: bool
    version: int
    graded_count: int
    total_students: int


class GradebookPublicationStatusResponse(BaseModel):
    course_id: uuid.UUID
    is_locked: bool
    locked_at: Optional[datetime] = None
    locked_by: Optional[uuid.UUID] = None
    unlock_expires_at: Optional[datetime] = None
    lock_version: int
    structure_version: int
    columns: List[ColumnPublicationResponse] = Field(default_factory=list)


class StudentPublishedGradeColumn(BaseModel):
    column_id: uuid.UUID
    title: str
    group_name: str
    max_points: Decimal
    official_score: Optional[Decimal] = None
    instructor_feedback: Optional[str] = None
    graded_at: Optional[datetime] = None


class StudentGradebookResponse(BaseModel):
    course_id: uuid.UUID
    course_name: str
    is_locked: bool
    final_grade_visible: bool
    total_score_10: Optional[Decimal] = None
    letter_grade: Optional[str] = None
    columns: List[StudentPublishedGradeColumn] = Field(default_factory=list)
    hidden_column_count: int = 0
    message: Optional[str] = None


class ColumnPostRequest(BaseModel):
    expected_version: int = Field(..., ge=1)
    notify_students: bool = True


class GradebookLockRequest(BaseModel):
    confirmation_text: str
    expected_version: int = Field(..., ge=1)


class GradebookLockResponse(BaseModel):
    course_id: uuid.UUID
    is_locked: bool
    locked_at: datetime
    locked_by: uuid.UUID
    lock_version: int
    snapshot_sha256: str
    total_students: int
    pass_count: int
    fail_count: int
    average_score_10: Optional[Decimal] = None


class GradebookUnlockRequestCreate(BaseModel):
    reference_code: str = Field(..., min_length=3, max_length=120)
    request_reason: str = Field(..., min_length=30, max_length=4000)


class GradebookUnlockRequestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    course_id: uuid.UUID
    requester_id: uuid.UUID
    approver_id: Optional[uuid.UUID] = None
    reference_code: str
    request_reason: str
    status: str
    created_at: datetime
    decided_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    decision_reason: Optional[str] = None


class GradebookUnlockDecisionRequest(BaseModel):
    decision: str = Field(..., pattern="^(APPROVE|REJECT)$")
    decision_reason: str = Field(..., min_length=30, max_length=4000)


class ColumnBreakdownItem(BaseModel):
    column_id: uuid.UUID
    title: str
    item_type: str = "MANUAL"
    item_id: Optional[uuid.UUID] = None
    grade_id: Optional[uuid.UUID] = None
    grade_version: int = 0
    source_type: str = "MISSING"
    source_ref: Optional[uuid.UUID] = None
    submission_id: Optional[uuid.UUID] = None
    graded_by: Optional[uuid.UUID] = None
    graded_at: Optional[datetime] = None
    instructor_feedback: Optional[str] = None
    override_reason: Optional[str] = None
    late_penalty_applied: Decimal = Decimal("0")
    raw_score: Optional[Decimal] = None
    max_points: Decimal
    normalized_score_10: Decimal
    peer_factor: Decimal
    effective_weight_percent: Decimal
    contribution_to_group: Decimal
    contribution_to_total: Decimal
    is_missing: bool
    is_dropped: bool


class GroupBreakdownItem(BaseModel):
    group_id: uuid.UUID
    group_name: str
    score_10: Optional[Decimal]
    category_scope: str
    weight_percent: Decimal
    category_weight_percent: Decimal = Decimal("0")
    missing_count: int
    dropped_column_ids: List[str] = Field(default_factory=list)
    hurdle_failed: bool = False
    contribution_to_total: Decimal = Decimal("0")
    columns: List[ColumnBreakdownItem] = Field(default_factory=list)


class CalculationBreakdownResponse(BaseModel):
    course_id: uuid.UUID
    user_id: uuid.UUID
    process_score_10: Optional[Decimal] = None
    final_score_10: Optional[Decimal] = None
    total_score_10: Optional[Decimal] = None
    letter_grade: Optional[str] = None
    gpa_4: Optional[Decimal] = None
    hurdle_failed: bool = False
    exam_banned: bool = False
    is_provisional: bool = True
    missing_columns_count: int = 0
    calculation_run_id: Optional[uuid.UUID] = None
    input_digest_sha256: Optional[str] = None
    current_input_digest_sha256: Optional[str] = None
    calculation_is_current: bool = False
    categories: List[Dict[str, object]] = Field(default_factory=list)
    groups: List[GroupBreakdownItem] = Field(default_factory=list)


class GradeHistoryItem(BaseModel):
    id: uuid.UUID
    action_type: str
    old_score: Optional[Decimal] = None
    new_score: Optional[Decimal] = None
    reason: Optional[str] = None
    actor_id: Optional[uuid.UUID] = None
    created_at: datetime
