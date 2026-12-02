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

from datetime import datetime
from enum import Enum
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, Field


class SourceFilter(str, Enum):
    ALL = "ALL"
    ASSESSMENT = "ASSESSMENT"
    LEARNING = "LEARNING"
    SOCRATIC = "SOCRATIC"


class CellStatus(str, Enum):
    NO_DATA = "NO_DATA"
    MASTERED = "MASTERED"
    CAUTION = "CAUTION"
    BLIND_SPOT = "BLIND_SPOT"


class HeatmapLODTO(BaseModel):
    id: UUID
    code: str
    description: str
    bloom_level: str


class HeatmapCellDTO(BaseModel):
    week_number: int
    lo_id: UUID
    lo_code: str
    status: CellStatus
    adjusted_rate: Optional[float] = None
    raw_rate: Optional[float] = None
    sample_size: int = 0
    total_students: int = 0
    coverage_rate: float = 0.0
    is_low_coverage: bool = False
    avg_attempts_to_pass: Optional[float] = None


class MissedQuestionDTO(BaseModel):
    question_text: str
    source: str
    wrong_rate: float
    distractor_rates: dict[str, float] = Field(default_factory=dict)


class CellDetailDTO(BaseModel):
    learning_objective: str
    difficult_concepts: list[str] = Field(default_factory=list)
    learning_objective: str
    week_number: int
    lo_id: UUID
    lo_code: str
    status: CellStatus
    adjusted_rate: Optional[float] = None
    raw_rate: Optional[float] = None
    sample_size: int = 0
    total_students: int = 0
    coverage_rate: float = 0.0
    is_low_coverage: bool = False
    avg_attempts_to_pass: Optional[float] = None
    top_misconceptions: list[MissedQuestionDTO] = Field(default_factory=list)
    teaching_advice: Optional[str] = None
    source_breakdown: dict = Field(default_factory=dict)


class TeachingPlanDTO(BaseModel):
    week_number: int
    top_questions: list[MissedQuestionDTO]
    teaching_advice: str


class HeatmapMatrixResponse(BaseModel):
    course_id: UUID
    source_filter: SourceFilter
    weeks: list[int]
    los: list[HeatmapLODTO]
    cells: list[HeatmapCellDTO]
    teaching_plans: list[TeachingPlanDTO] = Field(default_factory=list)
    unmapped_lo_count: int = 0
    updated_at: datetime
    unavailable_sources: list[str] = Field(default_factory=list)


class AtRiskStudentDTO(BaseModel):
    student_id: UUID
    student_code: Optional[str]
    full_name: str
    progress_percent: Optional[float]
    current_average_score: Optional[float] = None
    attendance_score: Optional[float] = None
    latest_assignment_score: Optional[float] = None
    weak_lo_codes: list[str] = Field(default_factory=list)
    risk_reasons: list[str] = Field(default_factory=list)


class AtRiskListResponse(BaseModel):
    course_id: UUID
    total_students: int
    at_risk_count: int
    students: list[AtRiskStudentDTO]
    updated_at: datetime


class AtRiskReminderRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
