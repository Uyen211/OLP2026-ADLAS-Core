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

"""Gradebook matrix, cell update, and calculation breakdown schemas."""

from datetime import datetime
from decimal import Decimal
from typing import Dict, List, Optional
import uuid
from pydantic import BaseModel, Field
from app.modules.gradebook.schemas.structure import GradeCategoryResponse, GradeGroupResponse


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
    category_scores: Optional[Dict[str, Optional[Decimal]]] = None
    letter_grade: Optional[str] = None
    gpa_4: Optional[Decimal] = None


class RecalculateResponse(BaseModel):
    course_id: uuid.UUID
    students_calculated: int
    is_provisional_count: int
    structure_version: int
    calculated_at: datetime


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
    warning_message: Optional[str] = None
    categories: List[Dict[str, object]] = Field(default_factory=list)
    groups: List[GroupBreakdownItem] = Field(default_factory=list)
