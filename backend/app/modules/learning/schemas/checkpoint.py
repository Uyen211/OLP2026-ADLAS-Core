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

"""Pydantic v2 schemas for Checkpoints, Material Sections, and AI Suggestions."""

from datetime import datetime
from typing import Dict, List, Optional
import uuid
from pydantic import BaseModel, ConfigDict, Field
from app.modules.course.enums import BloomLevel


class CheckpointCreate(BaseModel):
    """Payload to create a new interactive checkpoint."""

    question_text: str = Field(..., min_length=5, max_length=1000, description="Nội dung câu hỏi kiểm tra")
    question_type: str = Field("MULTIPLE_CHOICE", description="Loại câu hỏi (MULTIPLE_CHOICE)")
    stop_time_seconds: Optional[int] = Field(None, ge=0, description="Mốc giây dừng trên video")
    section_index: Optional[int] = Field(None, ge=1, description="Đề mục hoặc số trang tài liệu")
    options: dict = Field(default_factory=dict, description="Danh sách 4 phương án A, B, C, D")
    correct_option: str = Field(..., min_length=1, max_length=10, description="Đáp án đúng (A, B, C, D)")
    expected_concept: Optional[str] = Field(None, description="Khái niệm trọng tâm mong đợi")
    is_blocking: bool = Field(True, description="Bắt buộc vượt qua mới được tính hoàn thành")
    time_limit_seconds: int = Field(10, ge=5, le=120, description="Thời gian đếm ngược (giây)")
    rewind_seconds: int = Field(15, ge=0, le=120, description="Thời gian tự động lùi khi sai (giây)")
    lo_id: Optional[uuid.UUID] = Field(None, description="Chuẩn đầu ra liên kết")
    bloom_level: Optional[BloomLevel] = Field(None, description="Mức độ nhận thức Bloom")
    source_citation: Optional[str] = Field(None, description="Trích dẫn nguồn từ tài liệu")


class CheckpointUpdate(BaseModel):
    """Payload to update an existing checkpoint."""

    question_text: Optional[str] = Field(None, min_length=5, max_length=1000)
    stop_time_seconds: Optional[int] = Field(None, ge=0)
    section_index: Optional[int] = Field(None, ge=1)
    options: Optional[dict] = None
    correct_option: Optional[str] = Field(None, min_length=1, max_length=10)
    expected_concept: Optional[str] = None
    is_blocking: Optional[bool] = None
    time_limit_seconds: Optional[int] = Field(None, ge=5, le=120)
    rewind_seconds: Optional[int] = Field(None, ge=0, le=120)
    lo_id: Optional[uuid.UUID] = None
    bloom_level: Optional[BloomLevel] = None
    source_citation: Optional[str] = None


class CheckpointInstructorResponse(BaseModel):
    """Checkpoint response for instructor view (includes correct_option)."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    material_id: uuid.UUID
    lo_id: Optional[uuid.UUID] = None
    stop_time_seconds: Optional[int] = None
    section_index: Optional[int] = None
    question_text: str
    question_type: str
    options: Optional[dict] = None
    correct_option: Optional[str] = None
    expected_concept: Optional[str] = None
    bloom_level: Optional[str] = None
    source_citation: Optional[str] = None
    is_blocking: bool
    time_limit_seconds: int
    rewind_seconds: int
    created_at: datetime


class CheckpointStudentResponse(BaseModel):
    """Checkpoint response for student view (hides correct_option, includes pass status)."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    material_id: uuid.UUID
    lo_id: Optional[uuid.UUID] = None
    stop_time_seconds: Optional[int] = None
    section_index: Optional[int] = None
    question_text: str
    question_type: str
    options: Optional[dict] = None
    expected_concept: Optional[str] = None
    bloom_level: Optional[str] = None
    source_citation: Optional[str] = None
    is_blocking: bool
    time_limit_seconds: int
    rewind_seconds: int
    is_passed: bool = False
    created_at: datetime


class CheckpointSubmitRequest(BaseModel):
    """Payload when student submits answer to a checkpoint."""

    selected_option: str = Field(..., min_length=1, max_length=10, description="Phương án sinh viên chọn (A, B, C, D)")


class CheckpointSubmitResponse(BaseModel):
    """Response returned upon submitting an answer to a checkpoint."""

    checkpoint_id: uuid.UUID
    is_correct: bool
    is_passed: bool
    rewind_seconds: int
    message: str


class MaterialPageItem(BaseModel):
    """Single page, slide, or document section extracted for interactive studio/reader."""

    index: int = Field(..., ge=1)
    title: str
    content_lines: List[str] = Field(default_factory=list)
    image_url: Optional[str] = None


class MaterialStructuredContentResponse(BaseModel):
    """Structured paginated/sectioned representation of a PDF, Slide deck, or Document."""

    material_id: uuid.UUID
    content_kind: str
    total_items: int
    items: List[MaterialPageItem]


class SectionItem(BaseModel):
    """Detected chapter/section from a PDF or PPTX learning material."""

    section_id: int = Field(..., ge=1)
    title: str
    start_page: int = Field(..., ge=1)
    end_page: int = Field(..., ge=1)
    word_count: int = Field(..., ge=0)
    summary: str = ""


class MaterialSectionsResponse(BaseModel):
    """Response containing detected sections for a PDF or PPTX material."""

    material_id: uuid.UUID
    total_pages: int
    sections: List[SectionItem]


class GenerateCheckpointSuggestionsRequest(BaseModel):
    """Request payload to generate grounded multiple-choice checkpoints from selected sections."""

    section_ids: List[int] = Field(..., min_length=1, description="Danh sách ID phân đoạn được chọn")
    bloom_level: BloomLevel = Field(BloomLevel.UNDERSTAND, description="Mức độ nhận thức Bloom mặc định")
    bloom_distribution: Optional[Dict[str, int]] = Field(
        None,
        description="Phân bổ số lượng câu hỏi theo từng mức Bloom (VD: {'REMEMBER': 2, 'UNDERSTAND': 2, 'APPLY': 1})",
    )
    num_questions: int = Field(3, ge=1, le=10, description="Số lượng câu hỏi gợi ý")
    lo_id: Optional[uuid.UUID] = Field(None, description="Chuẩn đầu ra gắn kèm")


class SuggestPageCheckpointRequest(BaseModel):
    """Request payload for in-context single-page AI checkpoint suggestion."""

    bloom_level: BloomLevel = Field(BloomLevel.UNDERSTAND, description="Mức độ nhận thức Bloom")
    lo_id: Optional[uuid.UUID] = Field(None, description="Chuẩn đầu ra gắn kèm")


class CheckpointSuggestionItem(BaseModel):
    """Single AI-generated grounded multiple-choice question preview."""

    temp_id: str
    question_text: str
    options: dict
    correct_option: str
    bloom_level: BloomLevel
    lo_id: Optional[uuid.UUID] = None
    citation_page: int
    citation_paragraph: int
    citation: str
    evidence_quote: str


class CheckpointSuggestionsResponse(BaseModel):
    """Response containing grounded checkpoint suggestions for 1-click approval."""

    suggestions: List[CheckpointSuggestionItem]


class BatchCheckpointCreateRequest(BaseModel):
    """Payload to save multiple approved AI-generated checkpoints in 1 click."""

    checkpoints: List[CheckpointCreate] = Field(..., min_length=1)


class BatchCheckpointCreateResponse(BaseModel):
    """Response returned after saving batch checkpoints."""

    created_count: int
    checkpoints: List[CheckpointInstructorResponse]
