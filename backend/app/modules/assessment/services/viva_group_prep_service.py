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

"""Assessment and submission lifecycle service enforcing deadlines, late penalties and versioning."""

import asyncio
from app.core.config import settings
import base64
import hashlib
import json
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import logging
import math
import mimetypes
import os
import posixpath
import shutil
from typing import Dict, List, Optional
import uuid
import zipfile
from urllib.parse import urlparse
from fastapi import BackgroundTasks, HTTPException
from sqlalchemy import desc, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.core.database import AsyncSessionLocal
from app.modules.ai_gateway.service import AIGatewayService
from app.modules.assessment.exceptions import (
    AIDisclosureValidationException,
    AssessmentAccessDeniedException,
    AssessmentNotFoundException,
    AssignmentNotOpenException,
    IntegrityPledgeRequiredException,
    InvalidSubmissionPayloadException,
    MaxAttemptsExceededException,
    PublicGitRepositoryException,
    SubmissionCutoffExceededException,
)
from app.modules.assessment.ingestion.digest_builder import UniversalDigestBuilder, UniversalSubmissionDigest
from app.modules.assessment.github_snapshot import GitHubSnapshotError, create_github_snapshot
from app.modules.assessment.models import (
    Assignment, AssignmentMilestone, AssignmentSubmission, GroupMember, Rubric,
    StudentGroup, SubmissionArtifact, SubmissionSummary, VivaMemberSession,
    VivaTranscript,
)
from app.modules.assessment.schemas import (
    AssignmentDetailResponse,
    AssignmentSummaryItem,
    SubmissionCreateRequest,
    SubmissionArtifactFileResponse,
    SubmissionArtifactItem,
    SubmissionArtifactInput,
    SubmissionHistoryEvidenceResponse,
    SubmissionGradeRequest,
    SubmissionGradeResponse,
    SubmissionResponse,
    SubmissionReviewDetailResponse,
    SubmissionReviewSummaryItem,
    VivaAnswerEntrySchema,
    VivaQuestionSchema,
)
from app.modules.course.models import CourseEnrollment
from app.modules.system.models import OutboxEvent, User

logger = logging.getLogger(__name__)
SUBMISSION_STORAGE_ROOT = os.path.join(settings.UPLOAD_DIR, "submissions")


class VivaGroupPrepMixin:
    async def _prepare_group_viva_questions_bg(
        self,
        submission_id: uuid.UUID,
        *,
        assignment_title: str,
        assignment_instructions: str,
        question_count: int,
        difficulty: str,
        course_name: str,
        project_title: str,
        file_url: Optional[str],
        git_repo_url: Optional[str],
        file_name: Optional[str],
        ai_disclosure: dict,
    ) -> None:
        """Generate one shared summary and a private N-question set for each snapshotted member."""
        digest, summary_status, summary_id = await self._load_or_build_submission_summary(
            submission_id,
            file_path=file_url,
            git_repo_url=git_repo_url,
            file_name=file_name,
            project_title=project_title,
            assignment_title=assignment_title,
        )
        async with AsyncSessionLocal() as bg_db:
            sub_row = await bg_db.get(AssignmentSubmission, submission_id)
            los, weight_pct = (
                await self._load_assignment_los_and_weight(bg_db, sub_row.assignment_id, sub_row.milestone_id)
                if sub_row is not None
                else ([], None)
            )
            sessions = list((await bg_db.scalars(select(VivaMemberSession).where(
                VivaMemberSession.submission_id == submission_id,
            ).order_by(VivaMemberSession.student_id))).all())
            if digest is None or summary_status != "COMPLETED":
                for session in sessions:
                    session.status = "HUMAN_REVIEW"
                    session.summary_id = summary_id
                    session.questions_answers = {
                        "total_questions": session.question_count,
                        "current_index": 1,
                        "questions": [],
                        "answers": {},
                        "summary_status": summary_status,
                        "human_review_required": True,
                    }
                await bg_db.commit()
                return
            focus_angles = [
                "Focus on system architecture, core business flow, and key module/function choices.",
                "Focus on data modeling, edge cases, error handling, and input validation.",
                "Focus on testing, verification, performance trade-offs, and validating AI-assisted parts.",
                "Focus on security, integration boundaries, alternative designs, and limitations.",
            ]
            used_questions: List[str] = []
            for index, session in enumerate(sessions, start=1):
                angle = focus_angles[(index - 1) % len(focus_angles)]
                avoid_block = ""
                if used_questions:
                    avoid_list = "\n".join(f"- {q}" for q in used_questions)
                    avoid_block = (
                        "\nCRITICAL UNIQUENESS RULE: Do NOT repeat, translate, or paraphrase any question "
                        f"already assigned to another group member:\n{avoid_list}"
                    )
                questions = await self.ai_gateway.generate_viva_questions(
                    assignment_title=assignment_title,
                    assignment_instructions=assignment_instructions,
                    digest_type=digest.digest_type,
                    digest_content=digest.content,
                    ai_disclosure=ai_disclosure,
                    question_count=session.question_count,
                    course_name=course_name,
                    project_title=project_title,
                    difficulty=difficulty,
                    learning_objectives=los,
                    weight_percent=weight_pct,
                    member_variant=(
                        f"Member #{index} distinct question set: {angle} "
                        "Use different files, functions, or LO angles without inventing facts absent from the saved summary."
                        f"{avoid_block}"
                    ),
                )
                for q in questions:
                    q_text = str(q.get("question_text") or "").strip()
                    if q_text:
                        used_questions.append(q_text)
                if self.ai_gateway.last_generation_source != "gemini_live":
                    session.status = "HUMAN_REVIEW"
                    session.questions_answers = {
                        "total_questions": session.question_count,
                        "current_index": 1,
                        "questions": [],
                        "answers": {},
                        "summary_status": summary_status,
                        "human_review_required": True,
                        "question_generation_source": "deterministic_fallback",
                    }
                    session.summary_id = summary_id
                    continue
                session.status = "READY"
                session.summary_id = summary_id
                session.provider_model = getattr(self.ai_gateway, "gemini_model", None)
                session.prompt_version = "viva-questions-v2"
                session.questions_answers = {
                    "total_questions": session.question_count,
                    "current_index": 1,
                    "questions": questions,
                    "answers": {},
                    "difficulty": difficulty,
                    "summary_id": str(summary_id),
                    "summary_status": summary_status,
                    "generation_source": "gemini_live",
                }
            await bg_db.commit()

    async def _prepare_submission_summary_bg(
        self,
        submission_id: uuid.UUID,
        *,
        file_url: Optional[str],
        git_repo_url: Optional[str],
        file_name: Optional[str],
        project_title: str,
        assignment_title: str,
    ) -> None:
        """Persist a version-bound summary even when Viva is not part of the assignment."""
        await self._load_or_build_submission_summary(
            submission_id,
            file_path=file_url,
            git_repo_url=git_repo_url,
            file_name=file_name,
            project_title=project_title,
            assignment_title=assignment_title,
        )
