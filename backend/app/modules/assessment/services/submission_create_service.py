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


from app.modules.assessment.services.submission_viva_helper import SubmissionVivaHelperMixin

class SubmissionCreateMixin(SubmissionVivaHelperMixin):
    async def create_submission(
        self,
        db: AsyncSession,
        assignment_id: uuid.UUID,
        user_id: uuid.UUID,
        payload: SubmissionCreateRequest,
        background_tasks: Optional[BackgroundTasks] = None
    ) -> SubmissionResponse:
        """Process student submission (v1, v2...) with integrity pledge and AI disclosure."""
        # 1. Fetch assignment
        stmt = (
            select(Assignment)
            .where(Assignment.id == assignment_id)
            .options(selectinload(Assignment.course))
            .with_for_update()
        )
        res = await db.execute(stmt)
        assignment = res.scalar_one_or_none()
        if not assignment:
            raise AssessmentNotFoundException(str(assignment_id))

        my_role = await self._get_user_course_role(db=db, course_id=assignment.course_id, user_id=user_id)
        if my_role is None:
            from app.modules.assessment.exceptions import AssessmentAccessDeniedException
            raise AssessmentAccessDeniedException("Ban khong thuoc lop hoc phan nay.")
        if not assignment.is_published and my_role == "STUDENT":
            raise AssessmentNotFoundException(str(assignment_id))

        milestone = None
        if assignment.submission_schedule_mode == "MILESTONES":
            if payload.milestone_id is None:
                raise InvalidSubmissionPayloadException("Cần chọn mốc nộp bài.")
            milestone = await db.scalar(select(AssignmentMilestone).where(
                AssignmentMilestone.id == payload.milestone_id,
                AssignmentMilestone.assignment_id == assignment.id,
            ))
            if milestone is None:
                raise InvalidSubmissionPayloadException("Mốc nộp không thuộc bài tập này.")
        elif payload.milestone_id is not None:
            raise InvalidSubmissionPayloadException("Bài tập một mốc không nhận milestone_id.")

        group = None
        group_snapshot: list[dict] = []
        if assignment.is_group_assignment:
            group = await db.scalar(
                select(StudentGroup)
                .join(GroupMember, GroupMember.group_id == StudentGroup.id)
                .options(selectinload(StudentGroup.members).selectinload(GroupMember.student))
                .where(
                    StudentGroup.assignment_id == assignment.id,
                    StudentGroup.is_archived.is_(False),
                    GroupMember.student_id == user_id,
                )
                .with_for_update(of=StudentGroup)
            )
            if group is None:
                raise AssessmentAccessDeniedException("Bạn cần thuộc một nhóm đang hoạt động để nộp bài nhóm.")
            group_snapshot = [
                {
                    "student_id": str(member.student_id),
                    "student_name": member.student.full_name if member.student else "Sinh viên",
                    "role": member.role,
                }
                for member in sorted(group.members, key=lambda item: str(item.student_id))
            ]
        effective_due = milestone.due_date if milestone else assignment.due_date
        effective_until = milestone.until_date if milestone else assignment.until_date
        is_viva_required = bool(milestone.is_viva_required if milestone else assignment.is_viva_required)
        viva_question_count = milestone.viva_question_count if milestone else assignment.viva_question_count
        viva_difficulty = milestone.viva_difficulty if milestone else assignment.viva_difficulty

        now = datetime.now(timezone.utc)

        # 1b. Check availability window (E-ASN-02)
        if assignment.available_from and now < assignment.available_from:
            raise AssignmentNotOpenException()

        # 2. Check Cutoff (BR-11 / E-8)
        if effective_until and now > effective_until:
            raise SubmissionCutoffExceededException()

        # 3. Calculate late penalty if submitted past Due Date
        is_late = False
        late_penalty_applied = 0.0
        if now > effective_due:
            is_late = True
            delta_seconds = (now - effective_due).total_seconds()
            days_late = math.ceil(delta_seconds / 86400.0)
            penalty_rate = float(assignment.late_penalty_percent)
            max_points = float(assignment.max_points or 10)
            late_penalty_applied = min(max_points, days_late * (penalty_rate / 100.0) * max_points)

        # 4. Validate payload completeness and persisted academic integrity pledge (BR-PLG-02 / E-PLG-01)
        if not payload.is_pledge_signed:
            raise IntegrityPledgeRequiredException()
        from app.modules.assessment.repository import AssessmentRepository
        has_db_pledge = await AssessmentRepository(db).has_pledge(assignment_id, user_id)
        if not has_db_pledge:
            raise IntegrityPledgeRequiredException()

        artifact_inputs = list(payload.artifacts)
        if not artifact_inputs:
            if payload.file_url:
                artifact_inputs.append(SubmissionArtifactInput(
                    artifact_type="FILE", url=payload.file_url, file_name=payload.file_name
                ))
            if payload.git_repo_url:
                artifact_inputs.append(SubmissionArtifactInput(
                    artifact_type="LINK", url=payload.git_repo_url
                ))
        if not artifact_inputs:
            raise InvalidSubmissionPayloadException("Bài nộp phải có ít nhất một tệp đính kèm hoặc liên kết.")

        sub_type = (assignment.submission_type or "HYBRID").upper()
        has_file = any(item.artifact_type == "FILE" for item in artifact_inputs)
        has_link = any(item.artifact_type == "LINK" for item in artifact_inputs)
        if sub_type == "FILE_UPLOAD" and not has_file and not has_link:
            raise InvalidSubmissionPayloadException("Bài tập này yêu cầu tải lên tệp đính kèm hoặc liên kết.")
        if sub_type == "GIT_REPOSITORY" and not has_link:
            raise InvalidSubmissionPayloadException("Bài tập này yêu cầu liên kết kho mã nguồn Git.")

        allowed = [e.strip().lower() for e in (assignment.allowed_extensions or "").split(",") if e.strip()]
        local_files: list[tuple[SubmissionArtifactInput, str, Optional[int], Optional[str]]] = []
        total_file_bytes = 0
        for item in artifact_inputs:
            parsed = urlparse(item.url)
            if item.artifact_type == "LINK":
                if parsed.scheme != "https" or not parsed.hostname:
                    raise InvalidSubmissionPayloadException("Liên kết ngoài phải sử dụng giao thức HTTPS (https://).")
                local_files.append((item, item.file_name or item.url, None, None))
                continue
            filename = item.file_name or os.path.basename(parsed.path or item.url)
            extension = os.path.splitext(filename)[1].lower()
            if allowed and "*" not in allowed and extension and extension not in allowed:
                raise InvalidSubmissionPayloadException(
                    f"Định dạng tệp {extension} không được hỗ trợ. Cho phép: {assignment.allowed_extensions}"
                )
            size: Optional[int] = None
            checksum: Optional[str] = None
            if os.path.isabs(item.url) and os.path.isfile(item.url):
                upload_root = os.path.realpath(os.path.join(SUBMISSION_STORAGE_ROOT, str(user_id)))
                real_file = os.path.realpath(item.url)
                if os.path.commonpath([upload_root, real_file]) != upload_root:
                    raise InvalidSubmissionPayloadException("Tệp tải lên không thuộc phiên tải của sinh viên này.")
                size = os.path.getsize(real_file)
                digest = hashlib.sha256()
                with open(real_file, "rb") as uploaded:
                    for chunk in iter(lambda: uploaded.read(1024 * 1024), b""):
                        digest.update(chunk)
                checksum = digest.hexdigest()
            if size is not None:
                total_file_bytes += size
            local_files.append((item, filename, size, checksum))

        max_total_bytes = int(assignment.max_file_size_mb or 25) * 1024 * 1024
        if total_file_bytes > max_total_bytes:
            raise InvalidSubmissionPayloadException(
                f"Tổng dung lượng tệp vượt quá giới hạn {assignment.max_file_size_mb} MB."
            )

        # Snapshot every GitHub link by commit; other HTTPS links remain typed LINK artifacts.
        artifact_records: list[SubmissionArtifact] = []
        first_file_path: Optional[str] = None
        git_repo_url = payload.git_repo_url
        git_commit_sha: Optional[str] = None
        for item, filename, size, checksum in local_files:
            parsed = urlparse(item.url)
            if item.artifact_type == "LINK":
                is_github = parsed.hostname == "github.com"
                if is_github:
                    destination = os.path.join(
                        SUBMISSION_STORAGE_ROOT, str(user_id), str(assignment_id),
                        f"snapshot-{uuid.uuid4().hex}.zip",
                    )
                    try:
                        snapshot = await create_github_snapshot(item.url, destination)
                    except GitHubSnapshotError as exc:
                        raise PublicGitRepositoryException(item.url) from exc
                    git_repo_url = snapshot.repo_url
                    git_commit_sha = snapshot.commit_sha
                    first_file_path = first_file_path or snapshot.file_path
                    artifact_records.append(SubmissionArtifact(
                        id=uuid.uuid4(),
                        artifact_type="GIT_SNAPSHOT",
                        storage_key=os.path.relpath(snapshot.file_path, SUBMISSION_STORAGE_ROOT).replace(os.sep, "/"),
                        original_name=f"{snapshot.commit_sha[:12]}.zip", source_url=snapshot.repo_url,
                        media_type="application/zip", byte_size=snapshot.byte_size,
                        sha256_checksum=snapshot.sha256_checksum, github_commit_sha=snapshot.commit_sha,
                        scan_status="PENDING",
                    ))
                else:
                    artifact_records.append(SubmissionArtifact(
                        id=uuid.uuid4(),
                        artifact_type="LINK", source_url=item.url,
                        original_name=item.file_name, scan_status="NOT_APPLICABLE",
                    ))
                continue
            local_path = item.url if os.path.isabs(item.url) else None
            if local_path and os.path.isfile(local_path):
                first_file_path = first_file_path or local_path
            artifact_records.append(SubmissionArtifact(
                id=uuid.uuid4(),
                artifact_type="FILE",
                storage_key=os.path.relpath(local_path, SUBMISSION_STORAGE_ROOT).replace(os.sep, "/") if local_path else item.url,
                original_name=filename, source_url=None if local_path else item.url,
                byte_size=size, sha256_checksum=checksum, scan_status="PENDING",
            ))

        # 6. Validate AI disclosure length (E-1); skip >= 20 char requirement when 100% self-authored or RED policy
        ai_tools = (payload.ai_disclosure.tools_used if payload.ai_disclosure else []) or []
        requires_ai_desc = (
            payload.ai_disclosure is not None and payload.ai_disclosure.self_contribution_pct < 100
            and (assignment.ai_policy_level or "YELLOW").upper() != "RED"
            and len(ai_tools) > 0
        )
        if requires_ai_desc and (
            not payload.ai_disclosure or len(payload.ai_disclosure.usage_description.strip()) < 20
        ):
            raise AIDisclosureValidationException()

        # 7. A request key makes HTTP retries idempotent; group versions are serialized by the group lock.
        if payload.idempotency_key:
            duplicate_stmt = select(AssignmentSubmission).where(
                AssignmentSubmission.assignment_id == assignment_id,
                AssignmentSubmission.idempotency_key == payload.idempotency_key,
                AssignmentSubmission.group_id == (group.id if group else None),
            )
            if group is None:
                duplicate_stmt = duplicate_stmt.where(AssignmentSubmission.user_id == user_id)
            if milestone:
                duplicate_stmt = duplicate_stmt.where(AssignmentSubmission.milestone_id == milestone.id)
            duplicate_stmt = duplicate_stmt.options(selectinload(AssignmentSubmission.artifacts))
            duplicate = await db.scalar(duplicate_stmt)
            if duplicate:
                return SubmissionResponse.model_validate(duplicate)
        ver_stmt = select(AssignmentSubmission.version).where(AssignmentSubmission.assignment_id == assignment_id)
        ver_stmt = ver_stmt.where(
            AssignmentSubmission.group_id == group.id if group else AssignmentSubmission.user_id == user_id
        )
        if milestone:
            ver_stmt = ver_stmt.where(AssignmentSubmission.milestone_id == milestone.id)
        ver_stmt = ver_stmt.order_by(desc(AssignmentSubmission.version)).limit(1)
        ver_res = await db.execute(ver_stmt)
        latest_ver = ver_res.scalar_one_or_none()
        # 7b. Enforce maximum attempts (E-ASN-03)
        if assignment.max_attempts and (latest_ver or 0) >= assignment.max_attempts:
            raise MaxAttemptsExceededException(assignment.max_attempts)
        new_version = (latest_ver or 0) + 1

        # 8. Freeze Rubric if first submission in the course task
        rubric_stmt = select(Rubric).where(Rubric.assignment_id == assignment_id)
        rubric_res = await db.execute(rubric_stmt)
        rubric = rubric_res.scalar_one_or_none()
        if rubric and not rubric.is_frozen:
            rubric.is_frozen = True

        # 9. Create submission entity
        submission = AssignmentSubmission(
            id=uuid.uuid4(),
            assignment_id=assignment_id,
            user_id=user_id,
            version=new_version,
            idempotency_key=payload.idempotency_key,
            milestone_id=milestone.id if milestone else None,
            group_id=group.id if group else None,
            group_beneficiary_snapshot=group_snapshot,
            project_title=payload.project_title,
            file_url=first_file_path or payload.file_url,
            git_repo_url=git_repo_url,
            github_commit_sha=git_commit_sha,
            rubric_version=rubric.version if rubric else None,
            comments=payload.comments,
            ai_disclosure_data=payload.ai_disclosure.model_dump(),
            self_contribution_pct=payload.ai_disclosure.self_contribution_pct,
            is_pledge_signed=payload.is_pledge_signed,
            submitted_at=now,
            is_late=is_late,
            late_penalty_applied=late_penalty_applied,
            status="PENDING_VIVA" if is_viva_required else "SUBMITTED"
        )
        for artifact in artifact_records:
            artifact.submission_id = submission.id
            submission.artifacts.append(artifact)
        db.add(submission)
        await db.flush()

        db.add(OutboxEvent(
            event_type="assessment.assignment_submitted",
            aggregate_type="AssignmentSubmission", aggregate_id=submission.id,
            payload={
                "course_id": str(assignment.course_id), "assignment_id": str(assignment.id),
                "submission_id": str(submission.id), "title": assignment.title,
                "version": submission.version, "is_late": is_late,
            }, status="PENDING",
        ))
        if group is not None:
            db.add(OutboxEvent(
                event_type="assessment.group_submission_created",
                aggregate_type="AssignmentSubmission", aggregate_id=submission.id,
                payload={
                    "course_id": str(assignment.course_id), "assignment_id": str(assignment.id),
                    "submission_id": str(submission.id), "title": assignment.title,
                    "version": submission.version,
                    "recipient_ids": [item["student_id"] for item in group_snapshot],
                }, status="PENDING",
            ))

        return await self._finalize_submission_viva(
            db=db, assignment=assignment, submission=submission, payload=payload,
            group=group, group_snapshot=group_snapshot,
            is_viva_required=is_viva_required, viva_question_count=viva_question_count,
            viva_difficulty=viva_difficulty, first_file_path=first_file_path,
            git_repo_url=git_repo_url, background_tasks=background_tasks,
        )
