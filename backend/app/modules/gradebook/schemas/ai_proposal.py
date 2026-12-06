# A!HOC - Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Pydantic schemas for AI Rubric/LO grading proposals and batch acceptance."""

from datetime import datetime
from decimal import Decimal
import uuid
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class CitationItem(BaseModel):
    source_id: str = ""
    location: str = ""
    quote: str = ""


class CriterionProposal(BaseModel):
    criterion_id: uuid.UUID
    title: str
    max_points: Decimal
    suggested_score: Optional[Decimal] = None
    confidence: str = "LOW"
    viva_alignment: str = "NOT_APPLICABLE"
    lo_fulfillment: Optional[str] = None
    structure_and_convention: Optional[str] = None
    viva_understanding: Optional[str] = None
    project_limitations: Optional[str] = None
    improvement_suggestions: Optional[str] = None
    citations: List[CitationItem] = Field(default_factory=list)
    rationale: str = ""
    evidence_basis: List[str] = Field(default_factory=list)
    action: str = "PROPOSED"
    final_score: Optional[Decimal] = None


class MemberScoreProposal(BaseModel):
    student_id: uuid.UUID
    student_name: str
    suggested_score: Optional[Decimal] = None
    commit_contribution: Optional[str] = None
    viva_performance: Optional[str] = None
    rationale: str = ""


class AIGradingProposalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    submission_id: uuid.UUID
    evidence_status: str
    status: str
    overall_summary: Optional[str]
    criteria: List[CriterionProposal]
    member_proposals: List[MemberScoreProposal] = Field(default_factory=list)
    version: int
    base_grade_version: int
    prompt_version: str
    provider_model: Optional[str] = None
    input_digest_sha256: str
    created_at: datetime


class CriterionDecisionRequest(BaseModel):
    expected_proposal_version: int = Field(..., ge=1)
    expected_grade_version: int = Field(..., ge=0)
    score: Optional[Decimal] = Field(None, ge=0, le=1000)


class ProposalActionResponse(BaseModel):
    proposal: AIGradingProposalResponse
    official_score: Optional[Decimal]
    grade_version: int


class BatchPreviewRequest(BaseModel):
    expected_proposal_version: int = Field(..., ge=1)
    expected_grade_version: int = Field(..., ge=0)


class BatchPreviewResponse(BaseModel):
    proposal_id: uuid.UUID
    proposal_version: int
    criteria_count: int
    rubric_total: Decimal
    scaled_gradebook_score: Decimal
    late_penalty: Decimal
    final_score: Decimal
    grade_version: int
