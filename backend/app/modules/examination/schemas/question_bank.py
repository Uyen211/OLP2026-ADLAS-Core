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

# ------------------------------------------------------------------
# Question Banks
# ------------------------------------------------------------------
class QuestionBankCreate(BaseModel):
    """Payload for POST /api/v1/examinations/courses/{course_id}/question-banks."""

    category_name: str = Field(..., min_length=2, max_length=150)

    @field_validator("category_name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Ten danh muc ngan hang cau hoi phai co it nhat 2 ky tu.")
        return cleaned


class QuestionBankResponse(BaseModel):
    """Question bank summary returned to instructors."""

    id: uuid.UUID
    course_id: uuid.UUID
    category_name: str
    question_count: int = 0
    created_at: datetime


class QuestionFolderCreate(BaseModel):
    """Payload to create a question folder."""

    folder_name: str = Field(..., min_length=1, max_length=100)
    parent_folder_id: Optional[uuid.UUID] = None


class QuestionFolderResponse(BaseModel):
    """Question folder details."""

    id: uuid.UUID
    course_id: uuid.UUID
    folder_name: str
    parent_folder_id: Optional[uuid.UUID] = None
    created_by: Optional[uuid.UUID] = None
    created_at: datetime


# ------------------------------------------------------------------
# Questions
# ------------------------------------------------------------------
class QuestionOptionSchema(BaseModel):
    """Single answer option supporting KaTeX/Code text."""

    id: Optional[str] = Field(None, max_length=64)
    key: str = Field(..., min_length=1, max_length=10)
    text: str = Field(..., min_length=1)
    is_correct: bool = False

    @field_validator("key")
    @classmethod
    def normalize_key(cls, value: str) -> str:
        cleaned = value.strip().upper()
        if not cleaned:
            raise ValueError("Ma phuong an khong duoc de trong.")
        return cleaned

    @field_validator("text")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Noi dung phuong an khong duoc de trong.")
        return cleaned


def _validate_question_options(
    question_type: QuestionType,
    options: List[QuestionOptionSchema],
) -> None:
    if question_type == QuestionType.ESSAY:
        return
    if len(options) < 2:
        raise ValueError("Cau hoi phai co it nhat 2 phuong an tra loi.")

    keys = [o.key for o in options]
    if len(keys) != len(set(keys)):
        raise ValueError("Ma cac phuong an (A, B, C, D) khong duoc trung lap.")

    correct_count = sum(1 for o in options if o.is_correct)
    if question_type == QuestionType.MULTIPLE_CHOICE and correct_count != 1:
        raise ValueError("Cau hoi trac nghiem 1 dap an phai co dung 1 phuong an dung.")
    if question_type == QuestionType.MULTI_SELECT and correct_count < 1:
        raise ValueError("Cau hoi chon nhieu dap an phai co it nhat 1 phuong an dung.")


class QuestionCreate(BaseModel):
    """Payload for POST /api/v1/examinations/courses/{course_id}/questions."""

    bank_id: uuid.UUID
    folder_id: Optional[uuid.UUID] = None
    lo_id: Optional[uuid.UUID] = None
    bloom_level: BloomLevel = BloomLevel.UNDERSTAND
    difficulty: str = "medium"  # easy, medium, hard
    source_ref: Optional[str] = None
    question_text: str = Field(..., min_length=3)
    question_type: QuestionType = QuestionType.MULTIPLE_CHOICE
    default_points: Decimal = Field(Decimal("1.00"), gt=0, le=Decimal("99.99"))
    options: List[QuestionOptionSchema] = Field(default_factory=list)
    explanation: Optional[str] = None

    @field_validator("question_text")
    @classmethod
    def strip_question_text(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Noi dung cau hoi phai co it nhat 3 ky tu.")
        return cleaned

    @model_validator(mode="after")
    def validate_options(self) -> "QuestionCreate":
        _validate_question_options(self.question_type, self.options)
        return self


class QuestionUpdate(BaseModel):
    """Payload for PUT /api/v1/examinations/questions/{question_id}."""

    bank_id: Optional[uuid.UUID] = None
    folder_id: Optional[uuid.UUID] = None
    lo_id: Optional[uuid.UUID] = None
    bloom_level: Optional[BloomLevel] = None
    difficulty: Optional[str] = None
    source_ref: Optional[str] = None
    question_text: Optional[str] = Field(None, min_length=3)
    question_type: Optional[QuestionType] = None
    default_points: Optional[Decimal] = Field(None, gt=0, le=Decimal("99.99"))
    options: Optional[List[QuestionOptionSchema]] = None
    explanation: Optional[str] = None

    @field_validator("question_text")
    @classmethod
    def strip_optional_question_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Noi dung cau hoi phai co it nhat 3 ky tu.")
        return cleaned


class QuestionResponse(BaseModel):
    """Question item returned from the question bank."""

    id: uuid.UUID
    bank_id: uuid.UUID
    folder_id: Optional[uuid.UUID] = None
    lo_id: Optional[uuid.UUID] = None
    bloom_level: BloomLevel
    difficulty: str = "medium"
    source_ref: Optional[str] = None
    question_text: str
    question_type: QuestionType
    default_points: Decimal
    options: List[Dict[str, Any]]
    explanation: Optional[str] = None
    is_active: bool = True
    deleted_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


# ------------------------------------------------------------------
# 1-Click Extraction & Draw Rules (TV3 Feature)
# ------------------------------------------------------------------
class ExtractedQuestionDraft(BaseModel):
    """Draft question extracted from DOCX/PDF/text awaiting instructor confirmation."""

    prompt: str = Field(..., min_length=3)
    question_type: str = "SINGLE_CHOICE"  # SINGLE_CHOICE, MULTI_CHOICE, ESSAY
    options: List[QuestionOptionSchema] = Field(default_factory=list)
    correct_key: Optional[str] = None
    correct_keys: List[str] = Field(default_factory=list)
    sample_answer: Optional[str] = None
    explanation: Optional[str] = None
    difficulty: str = "medium"
    bloom_level: str = "UNDERSTAND"
    confidence_score: float = 1.0


class ExtractionPreviewResponse(BaseModel):
    """Preview of extracted questions for instructor review."""

    filename: str
    total_extracted: int
    extraction_mode: str = "gemini_ai"
    questions: List[ExtractedQuestionDraft]


class ExtractionBatchSaveRequest(BaseModel):
    """Instructor confirms extracted questions to insert into a bank/folder."""

    bank_id: uuid.UUID
    folder_id: Optional[uuid.UUID] = None
    questions: List[ExtractedQuestionDraft]


class DrawRuleSchema(BaseModel):
    """Rule for dynamic random question draw."""

    folder_id: Optional[uuid.UUID] = None
    bank_id: Optional[uuid.UUID] = None
    difficulty: Optional[str] = None  # easy, medium, hard, or None for all
    count: int = Field(..., ge=1, le=500)
    points_per_question: Decimal = Field(Decimal("1.00"), gt=0)


class QuestionDeleteResponse(BaseModel):
    """Outcome of DELETE /api/v1/examinations/questions/{question_id}."""

    question_id: uuid.UUID
    soft_deleted: bool
    message: str
