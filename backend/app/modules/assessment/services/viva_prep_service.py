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


from app.modules.assessment.services.viva_group_prep_service import VivaGroupPrepMixin

class VivaPrepMixin(VivaGroupPrepMixin):
    async def _load_assignment_los_and_weight(
        self,
        bg_db: AsyncSession,
        assignment_id: uuid.UUID,
        milestone_id: Optional[uuid.UUID] = None,
    ) -> tuple[list[dict], Optional[float]]:
        from app.modules.course.models import LearningObjective
        assignment = await bg_db.get(Assignment, assignment_id)
        if assignment is None:
            return [], None
        weight: Optional[float] = (
            float(assignment.weight_percent) if assignment.weight_percent is not None else None
        )
        if milestone_id is not None:
            ms = await bg_db.get(AssignmentMilestone, milestone_id)
            if ms is not None and ms.weight_percent is not None:
                weight = float(ms.weight_percent)
        lo_rows = (
            await bg_db.execute(
                select(LearningObjective)
                .where(LearningObjective.course_id == assignment.course_id)
                .order_by(LearningObjective.order_index.asc(), LearningObjective.code.asc())
            )
        ).scalars().all()
        los = [
            {
                "code": lo.code,
                "bloom_level": str(getattr(lo.bloom_level, "value", lo.bloom_level) or "APPLY"),
                "description": lo.description,
            }
            for lo in lo_rows
        ]
        return los, weight

    async def _load_or_build_submission_summary(
        self,
        submission_id: uuid.UUID,
        *,
        file_path: Optional[str],
        git_repo_url: Optional[str],
        file_name: Optional[str],
        project_title: str,
        assignment_title: str,
    ) -> tuple[Optional[UniversalSubmissionDigest], str, Optional[uuid.UUID]]:
        """Build once for an immutable version and reuse only a digest-matching saved result."""
        prompt_version = "submission-summary-v1"
        async with AsyncSessionLocal() as bg_db:
            result = await bg_db.execute(
                select(AssignmentSubmission)
                .where(AssignmentSubmission.id == submission_id)
                .options(selectinload(AssignmentSubmission.artifacts))
            )
            submission = result.scalar_one_or_none()
            if submission is None:
                return None, "FAILED", None
            input_digest = self._summary_source_digest(submission, assignment_title)
            summary = await bg_db.scalar(select(SubmissionSummary).where(
                SubmissionSummary.submission_id == submission_id,
                SubmissionSummary.submission_version == submission.version,
            ).with_for_update())
            if summary and summary.input_digest_sha256 != input_digest:
                summary.status = "FAILED"
                summary.error_code = "SOURCE_DIGEST_MISMATCH"
                await bg_db.commit()
                return None, "FAILED", summary.id
            if summary and summary.status in {"COMPLETED", "HUMAN_REVIEW"}:
                return UniversalSubmissionDigest(
                    summary.digest_type or "DOCUMENT",
                    summary.summary_text or "",
                    dict(summary.summary_metadata or {}),
                ), summary.status, summary.id
            if summary and summary.status == "PENDING":
                now = datetime.now(timezone.utc)
                updated_at = summary.updated_at or summary.created_at
                if updated_at and updated_at > now - timedelta(minutes=10):
                    return None, "PENDING", summary.id
                # Recover from a worker/process crash that left a permanent pending row.
                summary.status = "FAILED"
                summary.error_code = "STALE_PENDING_RETRY"
                await bg_db.commit()
            if summary is None:
                summary = SubmissionSummary(
                    submission_id=submission.id,
                    submission_version=submission.version,
                    input_digest_sha256=input_digest,
                    prompt_version=prompt_version,
                    status="PENDING",
                )
                bg_db.add(summary)
                await bg_db.commit()
                await bg_db.refresh(summary)
            else:
                summary.status = "PENDING"
                summary.error_code = None
                await bg_db.commit()
            summary_id = summary.id

        try:
            digest = await self.digest_builder.build_digest(
                file_path=file_path,
                # Prefer the persisted local snapshot when one exists. Never re-fetch a live GitHub head
                # for evidence tied to an immutable submission version.
                git_repo_url=git_repo_url if not file_path else None,
                file_name=file_name,
                project_title=project_title,
                assignment_title=assignment_title,
            )
            is_live_summary = digest.metadata.get("summarizer_mode") == "gemini_long_context"
            summary_status = "COMPLETED" if is_live_summary else "HUMAN_REVIEW"
            async with AsyncSessionLocal() as bg_db:
                summary = await bg_db.get(SubmissionSummary, summary_id)
                if summary:
                    summary.summary_text = digest.content[:100_000] if digest.content else None
                    summary.digest_type = digest.digest_type
                    summary.summary_metadata = dict(digest.metadata or {})
                    summary.provider_model = getattr(self.ai_gateway, "gemini_model", None) if is_live_summary else None
                    summary.prompt_version = prompt_version
                    summary.status = summary_status if digest.content else "FAILED"
                    summary.error_code = None if digest.content else "EMPTY_SUMMARY"
                    await bg_db.commit()
            return digest, summary_status, summary_id
        except Exception as exc:
            logger.error("Submission summary generation failed for %s (%s)", submission_id, type(exc).__name__)
            async with AsyncSessionLocal() as bg_db:
                summary = await bg_db.get(SubmissionSummary, summary_id)
                if summary:
                    summary.status = "FAILED"
                    summary.error_code = type(exc).__name__[:100]
                    await bg_db.commit()
            return None, "FAILED", summary_id

    async def _prepare_viva_questions_bg(
        self,
        transcript_id: uuid.UUID,
        submission_id: uuid.UUID,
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
        """Background worker building submission digest and generating Viva questions."""
        try:
            digest, summary_status, summary_id = await self._load_or_build_submission_summary(
                submission_id,
                file_path=file_url,
                git_repo_url=git_repo_url,
                file_name=file_name,
                project_title=project_title,
                assignment_title=assignment_title,
            )
            if digest is None or summary_status != "COMPLETED":
                async with AsyncSessionLocal() as bg_db:
                    transcript = await bg_db.get(VivaTranscript, transcript_id)
                    if transcript:
                        transcript.status = "FAILED"
                        transcript.questions_answers = {
                            **(transcript.questions_answers or {}),
                            "summary_status": summary_status,
                            "summary_id": str(summary_id) if summary_id else None,
                            "human_review_required": True,
                        }
                        await bg_db.commit()
                return
            async with AsyncSessionLocal() as bg_db:
                sub_row = await bg_db.get(AssignmentSubmission, submission_id)
                los, weight_pct = (
                    await self._load_assignment_los_and_weight(bg_db, sub_row.assignment_id, sub_row.milestone_id)
                    if sub_row is not None
                    else ([], None)
                )
            questions = await self.ai_gateway.generate_viva_questions(
                assignment_title=assignment_title,
                assignment_instructions=assignment_instructions,
                digest_type=digest.digest_type,
                digest_content=digest.content,
                ai_disclosure=ai_disclosure,
                question_count=question_count,
                course_name=course_name,
                project_title=project_title,
                difficulty=difficulty,
                learning_objectives=los,
                weight_percent=weight_pct,
            )
            if self.ai_gateway.last_generation_source != "gemini_live":
                async with AsyncSessionLocal() as bg_db:
                    transcript = await bg_db.get(VivaTranscript, transcript_id)
                    if transcript:
                        transcript.status = "FAILED"
                        transcript.questions_answers = {
                            **(transcript.questions_answers or {}),
                            "summary_status": summary_status,
                            "summary_id": str(summary_id) if summary_id else None,
                            "human_review_required": True,
                            "question_generation_source": "deterministic_fallback",
                        }
                        await bg_db.commit()
                return
            ai_digest_summary = digest.content
            digest_type = digest.digest_type
            digest_metadata = digest.metadata
            summarizer_mode = digest.metadata.get("summarizer_mode", "unknown")
            generation_source = self.ai_gateway.last_generation_source
        except Exception as exc:
            logger.error("Background Viva preparation failed (%s)", type(exc).__name__)
            async with AsyncSessionLocal() as bg_db:
                transcript = await bg_db.get(VivaTranscript, transcript_id)
                if transcript:
                    transcript.status = "FAILED"
                    transcript.questions_answers = {
                        **(transcript.questions_answers or {}),
                        "human_review_required": True,
                        "generation_error": type(exc).__name__,
                    }
                    await bg_db.commit()
            return

        async with AsyncSessionLocal() as bg_db:
            res = await bg_db.execute(select(VivaTranscript).where(VivaTranscript.id == transcript_id))
            transcript = res.scalar_one_or_none()
            if transcript:
                transcript.questions_answers = {
                    "total_questions": question_count,
                    "current_index": 1,
                    "questions": questions,
                    "answers": {},
                    "ai_digest_summary": ai_digest_summary,
                    "digest_type": digest_type,
                    "digest_metadata": digest_metadata,
                    "summarizer_mode": summarizer_mode,
                    "generation_source": generation_source,
                    "summary_status": summary_status,
                    "summary_id": str(summary_id),
                }
                transcript.status = "READY"
                await bg_db.commit()

    async def _initialize_viva_transcript(
        self,
        db: AsyncSession,
        assignment: Assignment,
        submission: AssignmentSubmission,
        payload: SubmissionCreateRequest
    ) -> None:
        """Construct universal digest and generate N adaptive Viva defense questions."""
        digest = await self.digest_builder.build_digest(
            file_path=payload.file_url,
            git_repo_url=payload.git_repo_url,
            file_name=payload.file_name,
            project_title=submission.project_title or "",
            assignment_title=assignment.title,
        )

        course_name = assignment.course.name if assignment.course else ""
        from app.modules.course.models import LearningObjective
        lo_payload = []
        try:
            lo_rows = (await db.execute(select(LearningObjective).where(LearningObjective.course_id == assignment.course_id).order_by(LearningObjective.order_index.asc(), LearningObjective.code.asc()))).scalars().all()
            lo_payload = [{"code": lo.code, "description": lo.description, "bloom_level": lo.bloom_level} for lo in lo_rows]
        except TypeError:
            lo_payload = []

        questions = await self.ai_gateway.generate_viva_questions(
            assignment_title=assignment.title,
            assignment_instructions=assignment.instructions,
            digest_type=digest.digest_type,
            digest_content=digest.content,
            ai_disclosure=payload.ai_disclosure.model_dump(),
            question_count=assignment.viva_question_count,
            course_name=course_name,
            project_title=submission.project_title or "",
            difficulty=assignment.viva_difficulty,
        )

        qa_payload = {
            "total_questions": assignment.viva_question_count,
            "current_index": 1,
            "questions": questions,
            "answers": {},
            "ai_digest_summary": digest.content,
            "digest_type": digest.digest_type,
            "digest_metadata": digest.metadata,
            "summarizer_mode": digest.metadata.get("summarizer_mode", "unknown"),
            "generation_source": self.ai_gateway.last_generation_source,
        }

        viva_transcript = VivaTranscript(
            id=uuid.uuid4(),
            submission_id=submission.id,
            questions_answers=qa_payload,
            violation_logs=[],
            started_at=datetime.now(timezone.utc),
            status="READY"
        )
        db.add(viva_transcript)
