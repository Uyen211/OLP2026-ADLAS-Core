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

"""Pydantic DTO schemas for Assignment, Submission and Viva Sandbox."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
import uuid
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class AIDisclosureSchema(BaseModel):
    """Schema for AI usage declaration."""

    self_contribution_pct: int = Field(..., ge=0, le=100, description="Percentage of student own contribution (0-100)")
    tools_used: List[str] = Field(default_factory=list, description="List of AI tools used (e.g. ChatGPT, Claude, Copilot)")
    usage_description: str = Field("", max_length=500, description="Detailed explanation of AI assistance and prompts")

    @field_validator("usage_description")
    @classmethod
    def normalize_description(cls, v: str) -> str:
        return v.strip()

    @model_validator(mode="after")
    def validate_ai_explanation_when_used(self) -> "AIDisclosureSchema":
        uses_ai = any(str(t).strip() for t in self.tools_used) or self.self_contribution_pct < 100
        if uses_ai and len(self.usage_description) < 20:
            raise ValueError("Khi có sử dụng AI (>0%), vui lòng giải trình phương thức sử dụng ít nhất 20 ký tự.")
        return self


class SubmissionArtifactInput(BaseModel):
    """One file reference or external link included in an immutable version."""

    artifact_type: Literal["FILE", "LINK"]
    url: str = Field(..., min_length=1, max_length=1000)
    file_name: Optional[str] = Field(None, max_length=255)


class SubmissionArtifactResponse(BaseModel):
    id: uuid.UUID
    artifact_type: str
    storage_key: Optional[str] = None
    original_name: Optional[str] = None
    source_url: Optional[str] = None
    media_type: Optional[str] = None
    byte_size: Optional[int] = None
    sha256_checksum: Optional[str] = None
    github_commit_sha: Optional[str] = None
    scan_status: str

    model_config = ConfigDict(from_attributes=True)


class SubmissionCreateRequest(BaseModel):
    """Payload for submitting an assignment (v1 or subsequent version)."""

    project_title: Optional[str] = Field(None, max_length=255, description="Specific project or topic title")
    file_url: Optional[str] = Field(None, max_length=500)
    file_name: Optional[str] = Field(None, max_length=255)
    git_repo_url: Optional[str] = Field(None, max_length=500)
    comments: Optional[str] = None
    artifacts: List[SubmissionArtifactInput] = Field(default_factory=list, max_length=20)
    milestone_id: Optional[uuid.UUID] = None
    idempotency_key: Optional[uuid.UUID] = None
    ai_disclosure: AIDisclosureSchema
    is_pledge_signed: bool = Field(True, description="Student academic integrity pledge")

    @field_validator("git_repo_url")
    @classmethod
    def validate_git_url(cls, v: Optional[str]) -> Optional[str]:
        if v:
            trimmed = v.strip()
            if not (trimmed.startswith("https://") or trimmed.startswith("http://") or trimmed.startswith("git@")):
                raise ValueError("Invalid Git repository URL format.")
            return trimmed
        return v


class SubmissionHistoryEvidenceResponse(BaseModel):
    """Per-learner snapshot used to reopen their own immutable submission version."""

    summary_text: Optional[str] = None
    summary_status: Optional[str] = None
    viva_status: Optional[str] = None
    questions: List[Dict[str, Any]] = Field(default_factory=list)
    answers: Dict[str, Any] = Field(default_factory=dict)


class SubmissionResponse(BaseModel):
    """Response model for a submission."""

    id: uuid.UUID
    assignment_id: uuid.UUID
    user_id: uuid.UUID
    milestone_id: Optional[uuid.UUID] = None
    group_id: Optional[uuid.UUID] = None
    group_name: Optional[str] = None
    group_beneficiary_snapshot: List[Dict[str, Any]] = Field(default_factory=list)
    my_viva_status: Optional[str] = None
    version: int
    project_title: Optional[str] = None
    file_url: Optional[str] = None
    git_repo_url: Optional[str] = None
    repo_audit_data: Optional[Dict[str, Any]] = None
    comments: Optional[str] = None
    ai_disclosure_data: Dict[str, Any]
    self_contribution_pct: int
    is_pledge_signed: bool
    submitted_at: datetime
    is_late: bool
    late_penalty_applied: float
    late_seconds: int = 0
    late_duration_text: Optional[str] = None
    status: str
    teacher_score: Optional[float] = None
    teacher_feedback: Optional[str] = None
    ai_proposed_score: Optional[float] = None
    ai_feedback: Optional[str] = None
    rubric_scores: Optional[Dict[str, Any]] = None
    artifacts: List[SubmissionArtifactResponse] = Field(default_factory=list)
    history_evidence: Optional[SubmissionHistoryEvidenceResponse] = None

    model_config = ConfigDict(from_attributes=True)


class AssignmentDetailResponse(BaseModel):
    """Response model for assignment details and submission history."""

    id: uuid.UUID
    course_id: uuid.UUID
    title: str
    instructions: str
    attachment_url: Optional[str] = None
    submission_type: str
    submission_schedule_mode: str = "SINGLE"
    allowed_extensions: str
    max_file_size_mb: int
    due_date: datetime
    until_date: Optional[datetime] = None
    late_penalty_percent: float
    is_viva_required: bool
    viva_question_count: int
    viva_difficulty: str = "MEDIUM"
    ai_policy_level: str = "YELLOW"
    my_role: Optional[str] = None
    is_published: bool = True
    available_from: Optional[datetime] = None
    max_points: float = 10.0
    assignment_type: str = "standard"
    is_group_assignment: bool = False
    is_transfer_task: bool = False
    group_formation_mode: Optional[str] = None
    group_min_size: Optional[int] = None
    group_max_size: Optional[int] = None
    group_formation_deadline: Optional[datetime] = None
    topic_management_mode: Optional[str] = None
    is_peer_review_required: bool = False
    grade_category: Optional[str] = None
    grade_group_id: Optional[uuid.UUID] = None
    weight_percent: Optional[float] = None
    max_attempts: Optional[int] = None
    has_rubric: bool = False
    rubric_is_frozen: bool = False
    submissions: List[SubmissionResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class AssignmentSummaryItem(BaseModel):
    """Summary item for listing assignments within a course."""

    id: uuid.UUID
    course_id: uuid.UUID
    title: str
    due_date: datetime
    until_date: Optional[datetime] = None
    late_penalty_percent: float
    is_viva_required: bool
    viva_question_count: int
    ai_policy_level: str = "YELLOW"
    is_published: bool = True
    available_from: Optional[datetime] = None
    max_points: float = 10.0
    max_attempts: Optional[int] = None
    has_rubric: bool = False
    rubric_is_frozen: bool = False
    submission_count: int = 0
    latest_status: Optional[str] = None
    assignment_type: str = "standard"
    is_group_assignment: bool = False
    submission_schedule_mode: str = "SINGLE"


class VivaQuestionSchema(BaseModel):
    """Schema for an individual Viva defense question."""

    id: str
    question_index: int
    total_questions: int
    question_text: str
    category: str = "COMPETENCY_VERIFICATION"


class VivaStartResponse(BaseModel):
    """Initial payload when entering Viva Sandbox room."""

    session_id: uuid.UUID
    submission_id: uuid.UUID
    total_questions: int
    total_duration_seconds: int
    remaining_seconds: int
    current_question_index: int
    question: Optional[VivaQuestionSchema] = None
    status: str
    violation_logs: List[Dict[str, Any]] = Field(default_factory=list)


class VivaTimeoutRequest(BaseModel):
    """Optional partial answer payload sent when Viva countdown expires."""

    question_id: Optional[str] = None
    answer_text: Optional[str] = None
    time_spent_seconds: Optional[int] = Field(None, ge=0)


class VivaAnswerSubmitRequest(BaseModel):
    """Student submission of an answer to a specific Viva question."""

    question_id: str
    answer_text: str = Field(..., min_length=1, description="Direct typed answer")
    time_spent_seconds: Optional[int] = Field(None, ge=0)


class VivaAnswerSubmitResponse(BaseModel):
    """Response returned upon submitting a Viva answer."""

    session_id: uuid.UUID
    is_completed: bool
    next_question: Optional[VivaQuestionSchema] = None
    status: str
    message: str


class VivaSecurityViolationRequest(BaseModel):
    """Payload to record security violation during Viva exam."""

    violation_type: Literal["PASTE_ATTEMPT", "WINDOW_BLUR"]
    details: Optional[Dict[str, Any]] = None


class SubmissionReviewSummaryItem(BaseModel):
    """Instructor overview row for a student's submission and Viva state."""

    id: uuid.UUID
    assignment_id: uuid.UUID
    user_id: uuid.UUID
    milestone_id: Optional[uuid.UUID] = None
    group_id: Optional[uuid.UUID] = None
    group_name: Optional[str] = None
    student_name: str
    student_email: str
    version: int
    project_title: Optional[str] = None
    file_url: Optional[str] = None
    git_repo_url: Optional[str] = None
    repo_audit_data: Optional[Dict[str, Any]] = None
    self_contribution_pct: int
    submitted_at: datetime
    is_late: bool
    late_penalty_applied: float
    late_seconds: int = 0; late_duration_text: Optional[str] = None
    viva_is_late: bool = False; viva_late_seconds: int = 0; viva_late_duration_text: Optional[str] = None
    status: str
    is_viva_required: bool = False
    viva_status: Optional[str] = None
    has_ai_digest: bool = False
    violation_count: int = 0
    teacher_score: Optional[float] = None
    teacher_feedback: Optional[str] = None
    member_scores: Dict[str, float] = Field(default_factory=dict)
    group_beneficiary_snapshot: List[Dict[str, Any]] = Field(default_factory=list)
    graded_at: Optional[str] = None


class VivaAnswerEntrySchema(BaseModel):
    """Recorded student answer for a single Viva question."""

    answer_text: str = ""
    time_spent_seconds: Optional[int] = None
    submitted_at: Optional[str] = None
    auto_saved_on_timeout: bool = False


class SubmissionReviewDetailResponse(BaseModel):
    """Full instructor inspection payload combining AI digest, Viva Q&A, and integrity logs."""

    submission_id: uuid.UUID
    assignment_id: uuid.UUID
    assignment_title: str
    max_points: float = 10.0
    course_id: uuid.UUID
    student_id: uuid.UUID
    student_name: str
    student_email: str
    group_id: Optional[uuid.UUID] = None
    group_name: Optional[str] = None
    group_beneficiary_snapshot: List[Dict[str, Any]] = Field(default_factory=list)
    version: int
    project_title: Optional[str] = None
    file_url: Optional[str] = None
    git_repo_url: Optional[str] = None
    repo_audit_data: Optional[Dict[str, Any]] = None
    comments: Optional[str] = None
    ai_disclosure_data: Dict[str, Any] = Field(default_factory=dict)
    self_contribution_pct: int
    is_pledge_signed: bool
    submitted_at: datetime
    is_late: bool
    late_penalty_applied: float
    late_seconds: int = 0; late_duration_text: Optional[str] = None
    viva_is_late: bool = False; viva_late_seconds: int = 0; viva_late_duration_text: Optional[str] = None
    status: str
    is_viva_required: bool = False
    viva_status: Optional[str] = None
    viva_started_at: Optional[datetime] = None
    viva_completed_at: Optional[datetime] = None
    ai_digest_summary: Optional[str] = None
    summary_status: Optional[str] = None
    summary_provider_model: Optional[str] = None
    summary_prompt_version: Optional[str] = None
    summary_input_digest_sha256: Optional[str] = None
    digest_type: Optional[str] = None
    digest_metadata: Dict[str, Any] = Field(default_factory=dict)
    summarizer_mode: Optional[str] = None
    generation_source: Optional[str] = None
    total_questions: int = 0
    questions: List[VivaQuestionSchema] = Field(default_factory=list)
    answers: Dict[str, VivaAnswerEntrySchema] = Field(default_factory=dict)
    group_viva_members: List[Dict[str, Any]] = Field(default_factory=list)
    violation_logs: List[Dict[str, Any]] = Field(default_factory=list)
    teacher_score: Optional[float] = None
    teacher_feedback: Optional[str] = None
    rubric_scores: Dict[str, float] = Field(default_factory=dict)
    member_scores: Dict[str, float] = Field(default_factory=dict)
    graded_at: Optional[str] = None


class SubmissionGradeRequest(BaseModel):
    """Instructor manual/rubric grading payload for a student submission."""

    score: float = Field(..., ge=0.0, le=1000.0)
    feedback: Optional[str] = Field(None, max_length=4000)
    rubric_scores: Dict[str, float] = Field(default_factory=dict)
    member_scores: Optional[Dict[str, float]] = None
    expected_graded_at: Optional[str] = Field(None, description="Current grading timestamp for optimistic concurrency control")


class SubmissionGradeResponse(BaseModel):
    """Response returned after grading a student submission."""

    submission_id: uuid.UUID
    status: str
    score: float
    feedback: Optional[str] = None
    rubric_scores: Dict[str, float] = Field(default_factory=dict)
    member_scores: Dict[str, float] = Field(default_factory=dict)
    graded_at: str


class SubmissionArtifactItem(BaseModel):
    id: uuid.UUID
    artifact_type: str
    original_name: Optional[str] = None
    media_type: Optional[str] = None
    size_bytes: Optional[int] = None
    source_url: Optional[str] = None
    sha256_checksum: Optional[str] = None
    github_commit_sha: Optional[str] = None
    scan_status: str = "PENDING"
    paths: List[Dict[str, Any]] = Field(default_factory=list)
    can_preview: bool = False


class SubmissionArtifactFileResponse(BaseModel):
    artifact_id: uuid.UUID
    path: str
    content: Optional[str] = None
    content_base64: Optional[str] = None
    size_bytes: int
    media_type: str
    previewable: bool = True
    message: Optional[str] = None
