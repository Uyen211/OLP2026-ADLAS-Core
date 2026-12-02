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

"""Gradebook structure schemas: categories, groups, and columns."""

from decimal import Decimal
from typing import List, Optional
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
    is_muted: bool = False


class GradeColumnUpdate(BaseModel):
    expected_version: int = Field(..., ge=1)
    title: Optional[str] = Field(None, min_length=2, max_length=150)
    max_points: Optional[Decimal] = Field(None, gt=0, le=1000)
    weight_within_group: Optional[Decimal] = Field(None, gt=0, le=100)
    multiplier: Optional[Decimal] = Field(None, gt=0, le=1000)
    is_muted: Optional[bool] = None
    is_active: Optional[bool] = None
