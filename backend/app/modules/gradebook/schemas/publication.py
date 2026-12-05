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

"""Gradebook publication, lock, and unlock request schemas."""

from datetime import datetime
from decimal import Decimal
from typing import List, Optional
import uuid
from pydantic import BaseModel, ConfigDict, Field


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


class StudentCategorySummary(BaseModel):
    category_key: str
    label: str
    weight_percent: Decimal
    score_10: Optional[Decimal] = None


class StudentGradebookResponse(BaseModel):
    course_id: uuid.UUID
    course_name: str
    is_locked: bool
    final_grade_visible: bool
    is_provisional: bool = True
    total_score_10: Optional[Decimal] = None
    letter_grade: Optional[str] = None
    category_summaries: List[StudentCategorySummary] = Field(default_factory=list)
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
