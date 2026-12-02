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

"""Pydantic v2 schemas for Socratic Dialogue exercises and sessions."""

from typing import Literal
import uuid
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from app.modules.course.enums import BloomLevel

ConfidenceLevel = Literal["GUESSING", "FAIRLY_CONFIDENT", "VERY_CONFIDENT"]


class SocraticInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class SocraticCriterion(SocraticInput):
    id: str = Field(min_length=1, max_length=80)
    label: str = Field(min_length=1, max_length=100)
    description: str = Field(min_length=1, max_length=500)
    hint: str = Field(min_length=1, max_length=500)


class SocraticExerciseInput(SocraticInput):
    section_index: int = Field(ge=1)
    lo_id: uuid.UUID
    bloom_level: BloomLevel = Field(default=BloomLevel.APPLY)
    is_required: bool = False
    question_text: str = Field(min_length=1, max_length=2000)
    criteria: list[SocraticCriterion] = Field(min_length=2, max_length=3)

    @field_validator("criteria")
    @classmethod
    def distinct_criteria(cls, criteria: list[SocraticCriterion]) -> list[SocraticCriterion]:
        if len({criterion.id for criterion in criteria}) != len(criteria):
            raise ValueError("Mỗi tiêu chí phải có mã riêng.")
        return criteria


class SocraticExercisePatch(SocraticInput):
    section_index: int | None = Field(default=None, ge=1)
    lo_id: uuid.UUID | None = None
    bloom_level: BloomLevel | None = None
    is_required: bool | None = None
    question_text: str | None = Field(default=None, min_length=1, max_length=2000)
    criteria: list[SocraticCriterion] | None = Field(default=None, min_length=2, max_length=3)

    @field_validator("criteria")
    @classmethod
    def distinct_criteria(cls, criteria: list[SocraticCriterion] | None):
        return SocraticExerciseInput.distinct_criteria(criteria) if criteria is not None else None

    @model_validator(mode="after")
    def require_patch_fields(self):
        if not self.model_fields_set or any(getattr(self, key) is None for key in self.model_fields_set):
            raise ValueError("Cần cung cấp ít nhất một trường hợp lệ để sửa câu hỏi.")
        return self


class SocraticAssignedStart(SocraticInput):
    exercise_id: uuid.UUID


class SocraticTurnInput(SocraticInput):
    request_id: uuid.UUID
    turn_index: int = Field(ge=1, le=3)
    message: str = Field(min_length=1, max_length=1500)
    exercise_revision: int | None = Field(default=None, ge=1)
    source_revision: str = Field(pattern=r"^[a-f0-9]{64}$")


class SocraticSessionPatch(SocraticInput):
    action: Literal["finish", "set_confidence"]
    confidence_level: ConfidenceLevel | None = None

    @model_validator(mode="after")
    def check_confidence_action(self):
        if (self.action == "set_confidence") != (self.confidence_level is not None):
            raise ValueError("Chỉ dùng mức tự tin với thao tác lưu đánh giá.")
        return self
