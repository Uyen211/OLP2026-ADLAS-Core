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
from app.modules.assessment.services.submission_helpers import (
    compute_late_metrics,
    resolve_group_viva_status,
)

logger = logging.getLogger(__name__)
SUBMISSION_STORAGE_ROOT = os.path.join(settings.UPLOAD_DIR, "submissions")


class SubmissionReviewMixin:
    async def get_submission_review(
        self,
        db: AsyncSession,
        submission_id: uuid.UUID,
        current_user: User,
    ) -> SubmissionReviewDetailResponse:
        """Retrieve complete AI digest summary, Viva Q&A, and integrity logs for instructor review."""
        stmt = (
            select(AssignmentSubmission)
            .where(AssignmentSubmission.id == submission_id)
            .options(
                selectinload(AssignmentSubmission.assignment),
                selectinload(AssignmentSubmission.milestone),
                selectinload(AssignmentSubmission.user),
                selectinload(AssignmentSubmission.viva_transcript),
            )
        )
        res = await db.execute(stmt)
        sub = res.scalar_one_or_none()
        if not sub or not sub.assignment:
            raise AssessmentNotFoundException(str(submission_id))

        role = await self._get_user_course_role(
            db=db,
            course_id=sub.assignment.course_id,
            user_id=current_user.id,
            system_role=current_user.system_role,
        )
        if role != "INSTRUCTOR":
            raise AssessmentAccessDeniedException()

        transcript = sub.viva_transcript
        qa_data = dict(transcript.questions_answers or {}) if transcript else {}
        raw_questions = qa_data.get("questions", []) or []
        questions = [VivaQuestionSchema(**q) for q in raw_questions if isinstance(q, dict)]

        raw_answers = qa_data.get("answers", {}) or {}
        answers: dict[str, VivaAnswerEntrySchema] = {}
        for q_id, ans_val in raw_answers.items():
            if isinstance(ans_val, dict):
                answers[str(q_id)] = VivaAnswerEntrySchema(**ans_val)

        student = sub.user
        summary = await db.scalar(select(SubmissionSummary).where(
            SubmissionSummary.submission_id == sub.id,
            SubmissionSummary.submission_version == sub.version,
        ))
        group_viva_members: list[dict] = []
        if sub.group_id is not None:
            member_rows = (await db.execute(
                select(VivaMemberSession, User)
                .join(User, User.id == VivaMemberSession.student_id)
                .where(VivaMemberSession.submission_id == sub.id)
                .order_by(User.full_name, User.id)
            )).all()
            for member_session, member_user in member_rows:
                member_qa = member_session.questions_answers or {}
                group_viva_members.append({
                    "student_id": str(member_session.student_id),
                    "student_name": member_user.full_name,
                    "status": member_session.status,
                    "question_count": member_session.question_count,
                    "provider_model": member_session.provider_model,
                    "prompt_version": member_session.prompt_version,
                    "questions": member_qa.get("questions", []),
                    "answers": member_qa.get("answers", {}),
                    "violation_logs": member_session.violation_logs or [],
                    "evidence_checksum": member_session.evidence_checksum,
                    "sealed_at": member_session.sealed_at.isoformat() if member_session.sealed_at else None,
                })
        group_row = await db.get(StudentGroup, sub.group_id) if sub.group_id else None
        effective_due = sub.milestone.due_date if sub.milestone else sub.assignment.due_date
        is_late_flag, late_secs, late_text = compute_late_metrics(sub.submitted_at, effective_due)
        resolved_viva_status = transcript.status if transcript else resolve_group_viva_status(group_viva_members)
        viva_completed_ts = transcript.completed_at if transcript else None
        if viva_completed_ts is None and group_viva_members:
            sealed_dates = [datetime.fromisoformat(m["sealed_at"]) for m in group_viva_members if m.get("sealed_at")]
            viva_completed_ts = max(sealed_dates) if sealed_dates else None
        viva_late, viva_late_secs, viva_late_text = compute_late_metrics(viva_completed_ts, effective_due)
        effective_viva_required = bool(sub.assignment.is_viva_required or (sub.milestone and sub.milestone.is_viva_required))
        return SubmissionReviewDetailResponse(
            submission_id=sub.id,
            assignment_id=sub.assignment_id,
            assignment_title=sub.assignment.title,
            max_points=float(sub.assignment.max_points or 10),
            course_id=sub.assignment.course_id,
            student_id=sub.user_id,
            student_name=student.full_name if student else "Sinh viên",
            student_email=student.email if student else "",
            group_id=sub.group_id,
            group_name=group_row.group_name if group_row else None,
            group_beneficiary_snapshot=sub.group_beneficiary_snapshot or [],
            version=sub.version,
            project_title=sub.project_title,
            file_url=sub.file_url,
            git_repo_url=sub.git_repo_url,
            repo_audit_data=sub.repo_audit_data,
            comments=sub.comments,
            ai_disclosure_data=sub.ai_disclosure_data or {},
            self_contribution_pct=sub.self_contribution_pct,
            is_pledge_signed=sub.is_pledge_signed,
            submitted_at=sub.submitted_at,
            is_late=bool(sub.is_late or is_late_flag),
            late_penalty_applied=0.0,
            late_seconds=late_secs,
            late_duration_text=late_text,
            viva_is_late=viva_late,
            viva_late_seconds=viva_late_secs,
            viva_late_duration_text=viva_late_text,
            status=sub.status,
            is_viva_required=effective_viva_required,
            viva_status=resolved_viva_status,
            viva_started_at=transcript.started_at if transcript else None,
            viva_completed_at=viva_completed_ts,
            ai_digest_summary=summary.summary_text if summary else qa_data.get("ai_digest_summary"),
            summary_status=summary.status if summary else qa_data.get("summary_status"),
            summary_provider_model=summary.provider_model if summary else None,
            summary_prompt_version=summary.prompt_version if summary else None,
            summary_input_digest_sha256=summary.input_digest_sha256 if summary else None,
            digest_type=summary.digest_type if summary else qa_data.get("digest_type"),
            digest_metadata=(summary.summary_metadata or {}) if summary else (qa_data.get("digest_metadata") or {}),
            summarizer_mode=(summary.summary_metadata or {}).get("summarizer_mode") if summary else qa_data.get("summarizer_mode"),
            generation_source=qa_data.get("generation_source"),
            total_questions=int(qa_data.get("total_questions", len(questions))),
            questions=questions,
            answers=answers,
            group_viva_members=group_viva_members,
            violation_logs=list(transcript.violation_logs or []) if transcript else [],
            teacher_score=((sub.ai_disclosure_data or {}).get("_teacher_grade") or {}).get("score"),
            teacher_feedback=((sub.ai_disclosure_data or {}).get("_teacher_grade") or {}).get("feedback"),
            rubric_scores=((sub.ai_disclosure_data or {}).get("_teacher_grade") or {}).get("rubric_scores") or {},
            member_scores=((sub.ai_disclosure_data or {}).get("_teacher_grade") or {}).get("member_scores") or {},
            graded_at=((sub.ai_disclosure_data or {}).get("_teacher_grade") or {}).get("graded_at"),
        )

    async def grade_submission(
        self,
        db: AsyncSession,
        submission_id: uuid.UUID,
        payload: SubmissionGradeRequest,
        current_user: User,
    ) -> SubmissionGradeResponse:
        """Allow instructor to grade a student's assignment submission and store feedback/rubric scores."""
        stmt = (
            select(AssignmentSubmission)
            .where(AssignmentSubmission.id == submission_id)
            .options(selectinload(AssignmentSubmission.assignment))
            .with_for_update()
        )
        res = await db.execute(stmt)
        sub = res.scalar_one_or_none()
        if not sub or not sub.assignment:
            raise AssessmentNotFoundException(str(submission_id))

        role = await self._get_user_course_role(
            db=db,
            course_id=sub.assignment.course_id,
            user_id=current_user.id,
            system_role=current_user.system_role,
        )
        if role != "INSTRUCTOR":
            raise AssessmentAccessDeniedException()

        previous_grade = ((sub.ai_disclosure_data or {}).get("_teacher_grade") or {})
        if previous_grade.get("graded_at") != payload.expected_graded_at:
            raise HTTPException(
                status_code=409,
                detail={"code": "E-GRADE-CONFLICT", "message": "Điểm đã được thay đổi ở phiên khác. Tải lại dữ liệu trước khi lưu."},
            )

        if payload.rubric_scores:
            rubric = await db.scalar(select(Rubric).where(
                Rubric.assignment_id == sub.assignment_id,
                Rubric.version == sub.rubric_version,
                Rubric.is_frozen.is_(True),
            ).options(selectinload(Rubric.criteria)))
            if rubric is None:
                raise InvalidSubmissionPayloadException("Không tìm thấy rubric đã đóng băng của bài nộp.")
            limits = {str(criterion.id): criterion.max_points for criterion in rubric.criteria}
            for criterion_id, score in payload.rubric_scores.items():
                value = Decimal(str(score))
                if criterion_id not in limits or not value.is_finite() or not 0 <= value <= limits[criterion_id]:
                    raise InvalidSubmissionPayloadException("Tiêu chí hoặc điểm rubric không hợp lệ.")

        max_pts = float(sub.assignment.max_points or 10)
        if payload.score > max_pts:
            raise InvalidSubmissionPayloadException("Grade exceeds the assignment maximum score.")
        member_scores_after_penalty: Dict[str, float] = {}
        for sid, raw_val in (payload.member_scores or {}).items():
            if raw_val < 0 or raw_val > max_pts:
                raise InvalidSubmissionPayloadException("Điểm thành viên vượt quá thang điểm tối đa.")
            member_scores_after_penalty[str(sid)] = float(raw_val)
        grade_after_penalty = float(payload.score)
        graded_at = datetime.now(timezone.utc).isoformat()
        disclosure = dict(sub.ai_disclosure_data or {})
        disclosure["_teacher_grade"] = {
            "score": grade_after_penalty,
            "feedback": (payload.feedback or "").strip() or None,
            "rubric_scores": dict(payload.rubric_scores or {}),
            "member_scores": member_scores_after_penalty,
            "graded_by": str(current_user.id),
            "graded_at": graded_at,
        }
        sub.ai_disclosure_data = disclosure
        sub.status = "GRADED"
        # Keep the canonical Gradebook row aligned with the Assessment review form.
        from app.modules.gradebook.public_api import GradebookPublicService
        beneficiaries = [sub.user_id]
        if sub.group_id and sub.group_beneficiary_snapshot:
            beneficiaries = [
                uuid.UUID(str(item["student_id"]))
                for item in sub.group_beneficiary_snapshot
                if isinstance(item, dict) and item.get("student_id")
            ] or beneficiaries
        for beneficiary_id in beneficiaries:
            target_score = member_scores_after_penalty.get(str(beneficiary_id), grade_after_penalty)
            gb = GradebookPublicService(db)
            synced = False
            if sub.milestone_id is not None:
                synced = await gb.sync_assignment_grade(
                    course_id=sub.assignment.course_id,
                    assignment_id=sub.milestone_id,
                    user_id=beneficiary_id,
                    score=Decimal(str(target_score)),
                    rubric_scores={str(k): float(v) for k, v in (payload.rubric_scores or {}).items()},
                    actor_id=current_user.id,
                    submission_id=sub.id,
                    late_penalty_applied=Decimal(str(sub.late_penalty_applied or 0)),
                    feedback=payload.feedback,
                )
            if not synced:
                await gb.sync_assignment_grade(
                    course_id=sub.assignment.course_id,
                    assignment_id=sub.assignment_id,
                    user_id=beneficiary_id,
                    score=Decimal(str(target_score)),
                    rubric_scores={str(k): float(v) for k, v in (payload.rubric_scores or {}).items()},
                    actor_id=current_user.id,
                    submission_id=sub.id,
                    late_penalty_applied=Decimal(str(sub.late_penalty_applied or 0)),
                    feedback=payload.feedback,
                )
        await db.commit()
        await db.refresh(sub)

        return SubmissionGradeResponse(
            submission_id=sub.id,
            status=sub.status,
            score=grade_after_penalty,
            feedback=(payload.feedback or "").strip() or None,
            rubric_scores=dict(payload.rubric_scores or {}),
            member_scores=member_scores_after_penalty,
            graded_at=graded_at,
        )
