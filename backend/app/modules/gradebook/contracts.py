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

"""Stable, read-only data transfer objects exposed outside Gradebook."""

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Any, Optional, Tuple
import uuid
from app.modules.course.public_api import StudentEnrollmentDTO


@dataclass(frozen=True)
class GradebookLockDTO:
    course_id: uuid.UUID
    is_locked: bool
    locked_at: Optional[datetime] = None


@dataclass(frozen=True)
class GradeColumnDTO:
    column_id: uuid.UUID
    group_id: uuid.UUID
    group_name: str
    weight_percent: int
    is_hurdle: bool
    hurdle_min_score: Optional[Decimal]
    title: str
    max_points: Decimal


@dataclass(frozen=True)
class GradeCellDTO:
    column_id: uuid.UUID
    user_id: uuid.UUID
    official_score: Optional[Decimal]
    rubric_scores: Optional[Any] = None


@dataclass(frozen=True)
class CourseGradeMatrixDTO:
    course_id: uuid.UUID
    columns: Tuple[GradeColumnDTO, ...]
    cells: Tuple[GradeCellDTO, ...]
    students: Tuple[StudentEnrollmentDTO, ...]
    calculation_version: Optional[int] = None
