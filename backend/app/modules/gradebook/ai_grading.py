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

"""Facade for instructor-controlled AI rubric proposal workflow."""

import uuid
from typing import Any, Dict, List, Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.ai_gateway.service import AIGatewayService
from app.modules.gradebook.models import AIGradingSuggestion
from app.modules.gradebook.schemas.ai_proposal import (
    AIGradingProposalResponse,
    BatchPreviewRequest,
    BatchPreviewResponse,
    CriterionDecisionRequest,
    CriterionProposal,
    ProposalActionResponse,
)
from app.modules.gradebook.services.ai_grade_apply_service import AIGradeApplyService
from app.modules.gradebook.services.ai_proposal_service import AIProposalService
from app.modules.system.models import User

__all__ = [
    "CriterionProposal",
    "AIGradingProposalResponse",
    "CriterionDecisionRequest",
    "ProposalActionResponse",
    "BatchPreviewRequest",
    "BatchPreviewResponse",
    "AIGradingService",
]


class AIGradingService:
    """Facade combining AIProposalService and AIGradeApplyService."""

    def __init__(self, db: AsyncSession, gateway: Optional[AIGatewayService] = None):
        self.db = db
        self._proposal = AIProposalService(db, gateway)
        self._apply = AIGradeApplyService(db, self._proposal)
        self.assessment = self._proposal.assessment
        self.gateway = self._proposal.gateway

    _error = staticmethod(AIProposalService.error)
    _sources = staticmethod(AIProposalService.build_sources)
    _response = staticmethod(AIProposalService.to_response)
    _scores_for_current_rubric = staticmethod(AIGradeApplyService.scores_for_current_rubric)
    _copy_criteria_proposals = staticmethod(AIGradeApplyService.copy_criteria_proposals)

    async def _authorize_submission(self, submission_id: uuid.UUID, actor: User, *, include_artifact_evidence: bool = False):
        return await self._proposal.authorize_submission(submission_id, actor, include_artifact_evidence=include_artifact_evidence)

    async def get_latest(self, submission_id: uuid.UUID, actor: User) -> Optional[AIGradingProposalResponse]:
        return await self._proposal.get_latest(submission_id, actor)

    async def generate(self, submission_id: uuid.UUID, actor: User) -> AIGradingProposalResponse:
        return await self._proposal.generate(submission_id, actor)

    async def decide(
        self, submission_id: uuid.UUID, criterion_id: uuid.UUID, action: str,
        payload: CriterionDecisionRequest, actor: User,
    ) -> ProposalActionResponse:
        return await self._apply.decide(submission_id, criterion_id, action, payload, actor)

    async def _latest_for_update(self, submission_id: uuid.UUID) -> Optional[AIGradingSuggestion]:
        return await self._apply._latest_for_update(submission_id)

    def _assert_proposal_fresh(self, row: AIGradingSuggestion, context: Any) -> None:
        self._apply._assert_proposal_fresh(row, context)

    async def _current_grade_version(self, context: Any) -> int:
        return await self._proposal.current_grade_version(context)

    async def preview_accept_all(self, submission_id: uuid.UUID, payload: BatchPreviewRequest, actor: User) -> BatchPreviewResponse:
        return await self._apply.preview_accept_all(submission_id, payload, actor)

    async def accept_all(self, submission_id: uuid.UUID, payload: BatchPreviewRequest, actor: User) -> ProposalActionResponse:
        return await self._apply.accept_all(submission_id, payload, actor)

    async def _grade_target(self, context: Any):
        return await self._apply.grade_target(context)

    async def _sync_official_grade(
        self, context: Any, criteria: List[Dict[str, Any]], actor: User, proposal_id: uuid.UUID, expected_grade_version: int,
    ):
        return await self._apply.sync_official_grade(context, criteria, actor, proposal_id, expected_grade_version)
