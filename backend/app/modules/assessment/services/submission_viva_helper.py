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


class SubmissionVivaHelperMixin:
    async def _finalize_submission_viva(
        self,
        db: AsyncSession,
        assignment: Assignment,
        submission: AssignmentSubmission,
        payload: SubmissionCreateRequest,
        group,
        group_snapshot: list,
        is_viva_required: bool,
        viva_question_count: int,
        viva_difficulty: str,
        first_file_path: Optional[str],
        git_repo_url: Optional[str],
        background_tasks: Optional[BackgroundTasks],
    ) -> SubmissionResponse:
        # 10. Prepare Viva Sandbox defense questions if required
        if is_viva_required and group is not None:
            for snapshot_member in group_snapshot:
                db.add(VivaMemberSession(
                    submission_id=submission.id,
                    student_id=uuid.UUID(snapshot_member["student_id"]),
                    submission_version=submission.version,
                    question_count=viva_question_count,
                    questions_answers={"total_questions": viva_question_count, "current_index": 1, "questions": [], "answers": {}},
                    status="GENERATING",
                ))
            await db.commit()
            await db.refresh(submission, attribute_names=["artifacts"])
            course_name = assignment.course.name if assignment.course else ""
            if background_tasks is not None:
                background_tasks.add_task(
                    self._prepare_group_viva_questions_bg,
                    submission_id=submission.id,
                    assignment_title=assignment.title,
                    assignment_instructions=assignment.instructions,
                    question_count=viva_question_count,
                    difficulty=viva_difficulty,
                    course_name=course_name,
                    project_title=submission.project_title or "",
                    file_url=first_file_path or payload.file_url,
                    git_repo_url=git_repo_url,
                    file_name=payload.file_name,
                    ai_disclosure=payload.ai_disclosure.model_dump(),
                )
            else:
                await self._prepare_group_viva_questions_bg(
                    submission_id=submission.id,
                    assignment_title=assignment.title,
                    assignment_instructions=assignment.instructions,
                    question_count=viva_question_count,
                    difficulty=viva_difficulty,
                    course_name=course_name,
                    project_title=submission.project_title or "",
                    file_url=first_file_path or payload.file_url,
                    git_repo_url=git_repo_url,
                    file_name=payload.file_name,
                    ai_disclosure=payload.ai_disclosure.model_dump(),
                )
            return SubmissionResponse.model_validate(submission)

        if is_viva_required:
            if background_tasks is not None:
                viva_transcript = VivaTranscript(
                    id=uuid.uuid4(),
                    submission_id=submission.id,
                    questions_answers={
                        "total_questions": viva_question_count,
                        "current_index": 1,
                        "questions": [],
                        "answers": {},
                    },
                    violation_logs=[],
                    started_at=datetime.now(timezone.utc),
                    status="PREPARING",
                )
                db.add(viva_transcript)
                await db.commit()
                await db.refresh(submission, attribute_names=["artifacts"])
                course_name = assignment.course.name if assignment.course else ""
                background_tasks.add_task(
                    self._prepare_viva_questions_bg,
                    transcript_id=viva_transcript.id,
                    submission_id=submission.id,
                    assignment_title=assignment.title,
                    assignment_instructions=assignment.instructions,
                    question_count=viva_question_count,
                    difficulty=viva_difficulty,
                    course_name=course_name,
                    project_title=submission.project_title or "",
                    file_url=first_file_path or payload.file_url,
                    git_repo_url=git_repo_url,
                    file_name=payload.file_name,
                    ai_disclosure=payload.ai_disclosure.model_dump(),
                )
                return SubmissionResponse.model_validate(submission)
            else:
                await self._initialize_viva_transcript(
                    db=db,
                    assignment=assignment,
                    submission=submission,
                    payload=payload
                )

        await db.commit()
        await db.refresh(submission, attribute_names=["artifacts"])
        if background_tasks is not None:
            background_tasks.add_task(
                self._prepare_submission_summary_bg,
                submission_id=submission.id,
                file_url=first_file_path or payload.file_url,
                git_repo_url=git_repo_url,
                file_name=payload.file_name,
                project_title=submission.project_title or "",
                assignment_title=assignment.title,
            )
        return SubmissionResponse.model_validate(submission)

        return SubmissionResponse.model_validate(submission)

    async def _verify_public_git_repo(repo_url: str) -> bool:
        """Check whether a public HTTP/HTTPS Git repository is reachable."""
        if not shutil.which("git"):
            return True
        try:
            proc = await asyncio.create_subprocess_exec(
                "git", "ls-remote", "--exit-code", repo_url,
                stdout=asyncio.subprocess.DEVNULL,
                stderr=asyncio.subprocess.DEVNULL,
                env={**os.environ, "GIT_TERMINAL_PROMPT": "0"},
            )
            await asyncio.wait_for(proc.wait(), timeout=8.0)
            return proc.returncode == 0
        except Exception as exc:
            logger.warning("Git repository reachability check failed for %s: %s", repo_url, exc)
            return False

    @staticmethod
    def _summary_source_digest(submission: AssignmentSubmission, assignment_title: str) -> str:
        artifact_inputs = []
        for artifact in sorted(submission.artifacts or [], key=lambda row: str(row.id)):
            artifact_inputs.append({
                "artifact_type": artifact.artifact_type,
                "sha256": artifact.sha256_checksum,
                "commit": artifact.github_commit_sha,
                "source": artifact.source_url,
                "name": artifact.original_name,
            })
        canonical = json.dumps({
            "submission_id": str(submission.id),
            "version": submission.version,
            "milestone_id": str(submission.milestone_id) if submission.milestone_id else None,
            "project_title": submission.project_title,
            "assignment_title": assignment_title,
            "artifacts": artifact_inputs,
        }, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        return hashlib.sha256(canonical.encode("utf-8")).hexdigest()
