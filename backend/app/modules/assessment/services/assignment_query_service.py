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


class AssignmentQueryMixin:
    async def list_course_assignments(
        self,
        db: AsyncSession,
        course_id: uuid.UUID,
        user_id: uuid.UUID,
        system_role: Optional[str] = None,
    ) -> List[AssignmentSummaryItem]:
        """List all assignments in a course with student's submission count and latest status.

        Draft assignments are hidden from non-instructor roles (STUDENT).
        """
        role = await self._get_user_course_role(
            db=db, course_id=course_id, user_id=user_id, system_role=system_role
        )
        stmt = (
            select(Assignment)
            .where(Assignment.course_id == course_id)
            .options(
                selectinload(Assignment.submissions.and_(or_(
                    AssignmentSubmission.user_id == user_id,
                    AssignmentSubmission.group_beneficiary_snapshot.contains([{"student_id": str(user_id)}]),
                )))
                .selectinload(AssignmentSubmission.artifacts),
                selectinload(Assignment.submissions.and_(or_(
                    AssignmentSubmission.user_id == user_id,
                    AssignmentSubmission.group_beneficiary_snapshot.contains([{"student_id": str(user_id)}]),
                ))).selectinload(AssignmentSubmission.viva_transcript),
                selectinload(Assignment.rubric),
            )
            .order_by(Assignment.due_date.asc())
        )
        if role not in {"INSTRUCTOR", "TA"}:
            stmt = stmt.where(Assignment.is_published.is_(True))
        res = await db.execute(stmt)
        assignments = res.scalars().all()
        items: List[AssignmentSummaryItem] = []
        for a in assignments:
            subs = sorted(a.submissions, key=lambda s: s.version, reverse=True)
            items.append(
                AssignmentSummaryItem(
                    id=a.id,
                    course_id=a.course_id,
                    title=a.title,
                    due_date=a.due_date,
                    until_date=a.until_date,
                    late_penalty_percent=float(a.late_penalty_percent),
                    is_viva_required=a.is_viva_required,
                    viva_question_count=a.viva_question_count,
                    ai_policy_level=a.ai_policy_level or "YELLOW",
                    is_published=bool(a.is_published),
                    available_from=a.available_from,
                    max_points=float(a.max_points if a.max_points is not None else 10.0),
                    max_attempts=a.max_attempts,
                    has_rubric=a.rubric is not None,
                    rubric_is_frozen=bool(a.rubric.is_frozen) if a.rubric is not None else False,
                    submission_count=len(subs),
                    latest_status=subs[0].status if subs else None,
                    assignment_type=a.assignment_type or "standard",
                    is_group_assignment=bool(a.is_group_assignment),
                    submission_schedule_mode=a.submission_schedule_mode or "SINGLE",
                )
            )
        return items

    async def _get_user_course_role(
        self,
        db: AsyncSession,
        course_id: uuid.UUID,
        user_id: uuid.UUID,
        system_role: Optional[str] = None,
    ) -> Optional[str]:
        """Resolve contextual role ('INSTRUCTOR' / 'STUDENT') for the user in a course."""
        if (system_role or "").upper() in {"ADMIN", "SUPER_ADMIN"}:
            return "INSTRUCTOR"
        stmt = select(CourseEnrollment.contextual_role).where(
            CourseEnrollment.course_id == course_id,
            CourseEnrollment.user_id == user_id,
            CourseEnrollment.enrollment_status == "ACTIVE",
        )
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    async def get_assignment_detail(
        self,
        db: AsyncSession,
        assignment_id: uuid.UUID,
        user_id: uuid.UUID,
        current_user: Optional[User] = None,
    ) -> AssignmentDetailResponse:
        """Fetch assignment specification and student submission history."""
        stmt = (
            select(Assignment)
            .where(Assignment.id == assignment_id)
            .options(
                selectinload(Assignment.submissions.and_(or_(
                    AssignmentSubmission.user_id == user_id,
                    AssignmentSubmission.group_beneficiary_snapshot.contains([{"student_id": str(user_id)}]),
                )))
                .selectinload(AssignmentSubmission.artifacts),
                selectinload(Assignment.submissions.and_(or_(
                    AssignmentSubmission.user_id == user_id,
                    AssignmentSubmission.group_beneficiary_snapshot.contains([{"student_id": str(user_id)}]),
                )))
                .selectinload(AssignmentSubmission.viva_transcript),
                selectinload(Assignment.submissions.and_(or_(
                    AssignmentSubmission.user_id == user_id,
                    AssignmentSubmission.group_beneficiary_snapshot.contains([{"student_id": str(user_id)}]),
                )))
                .selectinload(AssignmentSubmission.milestone),
                selectinload(Assignment.rubric),
            )
        )
        res = await db.execute(stmt)
        assignment = res.scalar_one_or_none()
        if not assignment:
            raise AssessmentNotFoundException(str(assignment_id))

        my_role = await self._get_user_course_role(
            db=db,
            course_id=assignment.course_id,
            user_id=user_id,
            system_role=current_user.system_role if current_user else None,
        )
        if my_role is None:
            from app.modules.assessment.exceptions import AssessmentAccessDeniedException
            raise AssessmentAccessDeniedException("Ban khong thuoc lop hoc phan nay.")
        # Draft assignments are invisible to students.
        if my_role == "STUDENT" and assignment.is_published is False:
            raise AssessmentNotFoundException(str(assignment_id))
        rubric = assignment.rubric

        submissions = sorted(assignment.submissions, key=lambda s: s.version, reverse=True)
        member_viva_status: dict[uuid.UUID, str] = {}
        summary_by_submission: dict[uuid.UUID, SubmissionSummary] = {}
        personal_viva_by_submission: dict[uuid.UUID, VivaMemberSession] = {}
        ai_suggestion_by_submission: dict[uuid.UUID, Any] = {}
        gb_scores: dict[tuple[uuid.UUID, uuid.UUID], float] = {}
        if submissions:
            from app.modules.gradebook.models import AIGradingSuggestion
            from app.modules.assessment.services.submission_helpers import load_gradebook_scores_map
            item_ids = list({assignment.id, *[s.milestone_id for s in submissions if s.milestone_id]})
            gb_scores = await load_gradebook_scores_map(db, assignment.course_id, item_ids)
            member_viva_status = {
                row.submission_id: row.status
                for row in (await db.execute(select(VivaMemberSession.submission_id, VivaMemberSession.status).where(
                    VivaMemberSession.student_id == user_id,
                    VivaMemberSession.submission_id.in_([item.id for item in submissions]),
                ))).all()
            }
            submission_ids = [item.id for item in submissions]
            versions = {item.id: item.version for item in submissions}
            summary_rows = (await db.scalars(select(SubmissionSummary).where(
                SubmissionSummary.submission_id.in_(submission_ids),
            ))).all()
            summary_by_submission = {
                row.submission_id: row for row in summary_rows
                if versions.get(row.submission_id) == row.submission_version
            }
            member_rows = (await db.scalars(select(VivaMemberSession).where(
                VivaMemberSession.submission_id.in_(submission_ids),
                VivaMemberSession.student_id == user_id,
            ))).all()
            personal_viva_by_submission = {row.submission_id: row for row in member_rows}
            suggestion_rows = (await db.scalars(
                select(AIGradingSuggestion)
                .where(AIGradingSuggestion.submission_id.in_(submission_ids))
                .order_by(AIGradingSuggestion.created_at.desc())
            )).all()
            for row in suggestion_rows:
                if row.submission_id not in ai_suggestion_by_submission:
                    ai_suggestion_by_submission[row.submission_id] = row

        submission_responses: list[SubmissionResponse] = []
        for submission in submissions:
            member_session = personal_viva_by_submission.get(submission.id)
            # Never expose a shared group transcript when a per-member record is unavailable.
            personal_transcript = (
                submission.viva_transcript
                if submission.group_id is None and submission.user_id == user_id
                else None
            )
            qa_data = dict((member_session.questions_answers if member_session else personal_transcript.questions_answers if personal_transcript else {}) or {})
            summary = summary_by_submission.get(submission.id)
            history = SubmissionHistoryEvidenceResponse(
                summary_text=summary.summary_text if summary else qa_data.get("ai_digest_summary"),
                summary_status=summary.status if summary else qa_data.get("summary_status"),
                viva_status=member_session.status if member_session else personal_transcript.status if personal_transcript else None,
                questions=[item for item in (qa_data.get("questions") or []) if isinstance(item, dict)],
                answers=qa_data.get("answers") if isinstance(qa_data.get("answers"), dict) else {},
            )
            response_model = SubmissionResponse.model_validate(submission)
            safe_file_url = response_model.file_url
            if safe_file_url and safe_file_url.startswith("/app/") and response_model.artifacts:
                safe_file_url = (
                    f"/api/v1/assessments/submissions/{submission.id}"
                    f"/artifacts/{response_model.artifacts[0].id}/download"
                )
            ai_row = ai_suggestion_by_submission.get(submission.id)
            ai_proposed_score = None
            if ai_row and isinstance(ai_row.criteria_proposals, list):
                ai_proposed_score = round(sum(float(c.get("suggested_points") or 0) for c in ai_row.criteria_proposals if isinstance(c, dict)), 2)
            from app.modules.assessment.services.submission_helpers import compute_late_metrics, resolve_teacher_grade_for_user
            t_score, t_feedback, _ = resolve_teacher_grade_for_user(submission.ai_disclosure_data, user_id)
            if t_score is None:
                target_item_id = submission.milestone_id or assignment.id
                t_score = gb_scores.get((target_item_id, user_id), gb_scores.get((assignment.id, user_id)))
            eff_due = submission.milestone.due_date if submission.milestone else assignment.due_date
            is_late_flag, late_secs, late_text = compute_late_metrics(submission.submitted_at, eff_due)
            submission_responses.append(response_model.model_copy(update={
                "file_url": safe_file_url,
                "my_viva_status": member_viva_status.get(submission.id),
                "teacher_score": t_score,
                "teacher_feedback": t_feedback,
                "is_late": bool(submission.is_late or is_late_flag),
                "late_penalty_applied": 0.0,
                "late_seconds": late_secs,
                "late_duration_text": late_text,
                "ai_proposed_score": ai_proposed_score,
                "ai_feedback": ai_row.overall_summary if ai_row else None,
                "history_evidence": history,
                "artifacts": [item.model_copy(update={"storage_key": None}) for item in response_model.artifacts],
            }))
        return AssignmentDetailResponse(
            id=assignment.id,
            course_id=assignment.course_id,
            title=assignment.title,
            instructions=assignment.instructions,
            attachment_url=assignment.attachment_url,
            submission_type=assignment.submission_type,
            submission_schedule_mode=assignment.submission_schedule_mode or "SINGLE",
            allowed_extensions=assignment.allowed_extensions,
            max_file_size_mb=assignment.max_file_size_mb,
            due_date=assignment.due_date,
            until_date=assignment.until_date,
            late_penalty_percent=float(assignment.late_penalty_percent),
            is_viva_required=assignment.is_viva_required,
            viva_question_count=assignment.viva_question_count,
            viva_difficulty=assignment.viva_difficulty or "MEDIUM",
            ai_policy_level=assignment.ai_policy_level or "YELLOW",
            my_role=my_role,
            is_published=bool(assignment.is_published),
            available_from=assignment.available_from,
            max_points=float(assignment.max_points if assignment.max_points is not None else 10.0),
            assignment_type=assignment.assignment_type or "standard",
            is_group_assignment=bool(assignment.is_group_assignment),
            is_transfer_task=bool(assignment.is_transfer_task),
            group_formation_mode=assignment.group_formation_mode,
            group_min_size=assignment.group_min_size,
            group_max_size=assignment.group_max_size,
            group_formation_deadline=assignment.group_formation_deadline,
            topic_management_mode=assignment.topic_management_mode,
            is_peer_review_required=bool(assignment.is_peer_review_required),
            grade_category=assignment.grade_category,
            grade_group_id=assignment.grade_group_id,
            weight_percent=float(assignment.weight_percent) if assignment.weight_percent is not None else None,
            max_attempts=assignment.max_attempts,
            has_rubric=rubric is not None,
            rubric_is_frozen=bool(rubric.is_frozen) if rubric is not None else False,
            submissions=submission_responses
        )

    async def list_assignment_submissions(
        self,
        db: AsyncSession,
        assignment_id: uuid.UUID,
        current_user: User,
    ) -> List[SubmissionReviewSummaryItem]:
        """List all student submissions for an assignment (Instructor / Admin only)."""
        a_res = await db.execute(select(Assignment).where(Assignment.id == assignment_id))
        assignment = a_res.scalar_one_or_none()
        if not assignment:
            raise AssessmentNotFoundException(str(assignment_id))

        role = await self._get_user_course_role(
            db=db,
            course_id=assignment.course_id,
            user_id=current_user.id,
            system_role=current_user.system_role,
        )
        if role != "INSTRUCTOR":
            raise AssessmentAccessDeniedException()

        stmt = (
            select(AssignmentSubmission)
            .where(AssignmentSubmission.assignment_id == assignment_id)
            .options(
                selectinload(AssignmentSubmission.user),
                selectinload(AssignmentSubmission.group),
                selectinload(AssignmentSubmission.milestone),
                selectinload(AssignmentSubmission.viva_transcript),
            )
            .order_by(AssignmentSubmission.submitted_at.desc())
        )
        res = await db.execute(stmt)
        subs = res.scalars().all()
        from app.modules.assessment.services.submission_helpers import build_review_summary_dict, load_gradebook_scores_map
        member_viva_map: dict[uuid.UUID, list[dict]] = {}
        gb_scores: dict[tuple[uuid.UUID, uuid.UUID], float] = {}
        if subs:
            item_ids = list({assignment.id, *[s.milestone_id for s in subs if s.milestone_id]})
            gb_scores = await load_gradebook_scores_map(db, assignment.course_id, item_ids)
            mv_rows = (await db.scalars(select(VivaMemberSession).where(
                VivaMemberSession.submission_id.in_([s.id for s in subs])
            ))).all()
            for mv in mv_rows:
                member_viva_map.setdefault(mv.submission_id, []).append({
                    "status": mv.status, "sealed_at": mv.sealed_at.isoformat() if mv.sealed_at else None,
                })

        items: List[SubmissionReviewSummaryItem] = []
        for sub in subs:
            d = build_review_summary_dict(sub, assignment, member_viva_map.get(sub.id, []))
            if d["teacher_score"] is None:
                tid = sub.milestone_id or assignment.id
                d["teacher_score"] = gb_scores.get((tid, sub.user_id), gb_scores.get((assignment.id, sub.user_id)))
            items.append(SubmissionReviewSummaryItem(**d))
        return items
