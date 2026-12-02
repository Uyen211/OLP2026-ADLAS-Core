# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Public read-only contract exposed by Assessment Context for TV1 (SpeedGrader/Gradebook) and TV2."""

from dataclasses import dataclass
from copy import deepcopy
from datetime import datetime
from decimal import Decimal
import hashlib
import json
import os
from typing import Any, Dict, List, Optional, Tuple
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.assessment.exceptions import AssessmentNotFoundException
from app.modules.assessment.repository import AssessmentRepository
from app.modules.assessment.models import (
    Assignment, AssignmentMilestone, AssignmentSubmission, Rubric, RubricCriteria,
    SubmissionArtifact, SubmissionSummary, VivaMemberSession, VivaTranscript,
)
from app.modules.assessment.exceptions import VivaEvidenceIntegrityException, VivaEvidenceNotSealedException
from sqlalchemy import func, select
from app.modules.course.public_api import CoursePublicService


@dataclass(frozen=True)
class RubricCriterionDTO:
    id: uuid.UUID
    lo_id: Optional[uuid.UUID]
    competency_code: Optional[str]
    title: str
    description: Optional[str]
    max_points: Decimal
    rating_levels: Any
    order_index: int


@dataclass(frozen=True)
class RubricDTO:
    id: uuid.UUID
    assignment_id: uuid.UUID
    title: str
    total_points: Decimal
    is_frozen: bool
    version: int
    criteria: Tuple[RubricCriterionDTO, ...]


@dataclass(frozen=True)
class AssignmentPolicyDTO:
    assignment_id: uuid.UUID
    course_id: uuid.UUID
    is_published: bool
    available_from: Optional[datetime]
    due_date: datetime
    until_date: Optional[datetime]
    late_penalty_percent: Decimal
    ai_policy_level: str
    max_points: Decimal
    max_attempts: Optional[int]
    is_viva_required: bool


@dataclass(frozen=True)
class VivaEvidenceDTO:
    """Read-only evidence snapshot. Consumers cannot receive an ORM entity."""

    transcript_id: uuid.UUID
    submission_id: uuid.UUID
    status: str
    questions_answers: Dict[str, Any]
    violation_logs: Tuple[Dict[str, Any], ...]
    started_at: datetime
    completed_at: Optional[datetime]
    sealed_at: datetime
    evidence_checksum: str


@dataclass(frozen=True)
class SubmissionGradingContextDTO:
    submission_id: uuid.UUID
    assignment_id: uuid.UUID
    course_id: uuid.UUID
    student_id: uuid.UUID
    group_beneficiary_snapshot: Tuple[uuid.UUID, ...]
    submission_version: int
    submission_rubric_version: Optional[int]
    assignment_title: str
    max_points: Decimal
    late_penalty: Decimal
    is_viva_required: bool
    digest_summary: Optional[str]
    digest_type: Optional[str]
    submission_evidence: Optional[str]
    submission_evidence_label: Optional[str]
    rubric: Optional[RubricDTO]
    viva: Optional[VivaEvidenceDTO]


class AssessmentPublicService:
    """Cross-module read-only interface that never exposes assessment.* ORM objects."""

    def __init__(self, db: AsyncSession, repo: Optional[AssessmentRepository] = None):
        self.db = db
        self.repo = repo or AssessmentRepository(db)

    async def get_assignment_rubric(self, assignment_id: uuid.UUID) -> Optional[RubricDTO]:
        rubric = await self.repo.get_rubric_with_criteria(assignment_id)
        if rubric is None:
            return None
        criteria: List[RubricCriterionDTO] = [
            RubricCriterionDTO(
                id=c.id,
                lo_id=c.lo_id,
                competency_code=c.competency_code,
                title=c.title,
                description=c.description,
                max_points=Decimal(str(c.max_points)),
                rating_levels=c.rating_levels,
                order_index=c.order_index,
            )
            for c in sorted(rubric.criteria, key=lambda item: item.order_index)
        ]
        return RubricDTO(
            id=rubric.id,
            assignment_id=rubric.assignment_id,
            title=rubric.title,
            total_points=Decimal(str(rubric.total_points)),
            is_frozen=bool(rubric.is_frozen),
            version=rubric.version,
            criteria=tuple(criteria),
        )

    async def get_course_rubric_criteria(self, course_id: uuid.UUID) -> Tuple[RubricCriterionDTO, ...]:
        """Return frozen, published assignment rubric criteria for LO reporting."""
        result = await self.db.execute(
            select(RubricCriteria)
            .join(Rubric, Rubric.id == RubricCriteria.rubric_id)
            .join(Assignment, Assignment.id == Rubric.assignment_id)
            .where(
                Assignment.course_id == course_id,
                Assignment.is_published.is_(True),
                Rubric.is_frozen.is_(True),
                RubricCriteria.lo_id.is_not(None),
            )
            .order_by(Assignment.id, RubricCriteria.order_index, RubricCriteria.id)
        )
        return tuple(
            RubricCriterionDTO(
                id=item.id, lo_id=item.lo_id, competency_code=item.competency_code,
                title=item.title, description=item.description,
                max_points=Decimal(str(item.max_points)), rating_levels=item.rating_levels,
                order_index=item.order_index,
            )
            for item in result.scalars().all()
        )

    async def get_assignment_policy(self, assignment_id: uuid.UUID) -> AssignmentPolicyDTO:
        a = await self.repo.get_assignment(assignment_id)
        if a is None:
            raise AssessmentNotFoundException(str(assignment_id))
        return AssignmentPolicyDTO(
            assignment_id=a.id,
            course_id=a.course_id,
            is_published=bool(a.is_published),
            available_from=a.available_from,
            due_date=a.due_date,
            until_date=a.until_date,
            late_penalty_percent=Decimal(str(a.late_penalty_percent)),
            ai_policy_level=a.ai_policy_level,
            max_points=Decimal(str(a.max_points if a.max_points is not None else 10)),
            max_attempts=a.max_attempts,
            is_viva_required=bool(a.is_viva_required),
        )

    async def has_signed_pledge(self, assignment_id: uuid.UUID, user_id: uuid.UUID) -> bool:
        return await self.repo.has_pledge(assignment_id, user_id)

    async def get_viva_evidence(self, submission_id: uuid.UUID) -> VivaEvidenceDTO:
        result = await self.db.execute(
            select(VivaTranscript).where(VivaTranscript.submission_id == submission_id)
        )
        transcript = result.scalar_one_or_none()
        if transcript is None or transcript.sealed_at is None or not transcript.evidence_checksum:
            raise VivaEvidenceNotSealedException()
        evidence = {
            "transcript_id": str(transcript.id),
            "submission_id": str(transcript.submission_id),
            "questions_answers": transcript.questions_answers or {},
            "violation_logs": transcript.violation_logs or [],
            "started_at": transcript.started_at.isoformat() if transcript.started_at else None,
            "duration_seconds": transcript.duration_seconds,
            "current_question_index": transcript.current_question_index,
            "status": transcript.status,
            "completed_at": transcript.completed_at.isoformat() if transcript.completed_at else None,
            "sealed_at": transcript.sealed_at.isoformat(),
        }
        canonical = json.dumps(evidence, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        if hashlib.sha256(canonical.encode("utf-8")).hexdigest() != transcript.evidence_checksum:
            raise VivaEvidenceIntegrityException()
        return VivaEvidenceDTO(
            transcript_id=transcript.id,
            submission_id=transcript.submission_id,
            status=transcript.status,
            questions_answers=deepcopy(transcript.questions_answers or {}),
            violation_logs=tuple(deepcopy(transcript.violation_logs or [])),
            started_at=transcript.started_at,
            completed_at=transcript.completed_at,
            sealed_at=transcript.sealed_at,
            evidence_checksum=transcript.evidence_checksum,
        )

    async def get_submission_grading_context(
        self, submission_id: uuid.UUID, *, include_artifact_evidence: bool = False,
    ) -> SubmissionGradingContextDTO:
        """Return an immutable grading snapshot assembled from Assessment-owned records."""
        result = await self.db.execute(
            select(AssignmentSubmission).where(AssignmentSubmission.id == submission_id)
        )
        submission = result.scalar_one_or_none()
        if submission is None:
            raise AssessmentNotFoundException(str(submission_id))
        assignment = await self.repo.get_assignment(submission.assignment_id)
        if assignment is None:
            raise AssessmentNotFoundException(str(submission.assignment_id))
        rubric = await self.get_assignment_rubric(assignment.id)
        viva: Optional[VivaEvidenceDTO] = None
        is_viva_required = bool(assignment.is_viva_required)
        if submission.milestone_id:
            milestone = await self.db.get(AssignmentMilestone, submission.milestone_id)
            is_viva_required = is_viva_required or bool(milestone and milestone.is_viva_required)
        transcript_result = await self.db.execute(
            select(VivaTranscript).where(VivaTranscript.submission_id == submission_id)
        )
        transcript = transcript_result.scalar_one_or_none()
        saved_summary = await self.db.scalar(select(SubmissionSummary).where(
            SubmissionSummary.submission_id == submission.id,
            SubmissionSummary.submission_version == submission.version,
        ))
        digest_summary = saved_summary.summary_text if saved_summary else None
        digest_type = saved_summary.digest_type if saved_summary else None
        if transcript is not None:
            qa_data = transcript.questions_answers or {}
            digest_summary = digest_summary or qa_data.get("ai_digest_summary")
            digest_type = digest_type or qa_data.get("digest_type")
            if transcript.sealed_at is not None and transcript.evidence_checksum:
                viva = await self.get_viva_evidence(submission_id)
        elif submission.group_id is not None:
            member_sessions = list((await self.db.scalars(select(VivaMemberSession).where(
                VivaMemberSession.submission_id == submission_id,
            ).order_by(VivaMemberSession.student_id))).all())
            if member_sessions and all(session.sealed_at and session.evidence_checksum for session in member_sessions):
                all_questions: list[dict[str, Any]] = []
                all_answers: dict[str, dict[str, Any]] = {}
                all_logs: list[dict[str, Any]] = []
                for session in member_sessions:
                    canonical_session = json.dumps({
                        "session_id": str(session.id), "submission_id": str(session.submission_id),
                        "student_id": str(session.student_id), "submission_version": session.submission_version,
                        "questions_answers": session.questions_answers or {}, "violation_logs": session.violation_logs or [],
                        "started_at": session.started_at.isoformat() if session.started_at else None,
                        "deadline_at": session.deadline_at.isoformat() if session.deadline_at else None,
                        "status": session.status, "sealed_at": session.sealed_at.isoformat(),
                    }, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
                    if hashlib.sha256(canonical_session.encode("utf-8")).hexdigest() != session.evidence_checksum:
                        raise VivaEvidenceIntegrityException()
                    qa = dict(session.questions_answers or {})
                    questions = qa.get("questions", [])
                    answers = qa.get("answers", {})
                    for question in questions:
                        question_id = str(question.get("id"))
                        shared_id = f"{session.student_id}:{question_id}"
                        all_questions.append({**question, "id": shared_id, "member_id": str(session.student_id)})
                        if question_id in answers:
                            all_answers[shared_id] = {**answers[question_id], "member_id": str(session.student_id)}
                    all_logs.extend({**log, "member_id": str(session.student_id)} for log in session.violation_logs or [])
                combined = {"total_questions": len(all_questions), "questions": all_questions, "answers": all_answers}
                sealed_at = max(session.sealed_at for session in member_sessions)
                started_values = [session.started_at for session in member_sessions if session.started_at]
                canonical_data = json.dumps({
                    "submission_id": str(submission.id),
                    "member_sessions": [session.evidence_checksum for session in member_sessions],
                }, sort_keys=True, separators=(",", ":"))
                viva = VivaEvidenceDTO(
                    transcript_id=uuid.uuid5(uuid.NAMESPACE_URL, canonical_data),
                    submission_id=submission.id,
                    status="COMPLETED" if all(session.status == "COMPLETED" for session in member_sessions) else "TIMEOUT",
                    questions_answers=combined,
                    violation_logs=tuple(all_logs),
                    started_at=min(started_values) if started_values else sealed_at,
                    completed_at=sealed_at,
                    sealed_at=sealed_at,
                    evidence_checksum=hashlib.sha256(canonical_data.encode("utf-8")).hexdigest(),
                )
        submission_evidence = None
        evidence_label = None
        if include_artifact_evidence:
            artifact_result = await self.db.execute(
                select(SubmissionArtifact).where(
                    SubmissionArtifact.submission_id == submission_id,
                    SubmissionArtifact.artifact_type.in_(("FILE", "GIT_SNAPSHOT")),
                )
                .order_by(SubmissionArtifact.created_at.desc())
            )
            artifact = artifact_result.scalars().first()
            if artifact is not None and artifact.storage_key:
                from app.modules.assessment.ingestion.evidence_extractor import SubmissionEvidenceExtractor
                from app.modules.assessment.service import SUBMISSION_STORAGE_ROOT
                root = os.path.realpath(SUBMISSION_STORAGE_ROOT)
                artifact_path = os.path.realpath(artifact.storage_key if os.path.isabs(artifact.storage_key) else os.path.join(root, artifact.storage_key))
                try:
                    within_storage_root = os.path.commonpath([root, artifact_path]) == root
                except ValueError:
                    within_storage_root = False
                if within_storage_root:
                    submission_evidence = await SubmissionEvidenceExtractor().extract(artifact_path)
                    evidence_label = artifact.original_name or "Bản chụp bài nộp"
            if submission_evidence is None and submission.file_url and os.path.isfile(submission.file_url):
                from app.modules.assessment.ingestion.evidence_extractor import SubmissionEvidenceExtractor
                submission_evidence = await SubmissionEvidenceExtractor().extract(submission.file_url)
                evidence_label = os.path.basename(submission.file_url)
        return SubmissionGradingContextDTO(
            submission_id=submission.id,
            assignment_id=assignment.id,
            course_id=assignment.course_id,
            student_id=submission.user_id,
            group_beneficiary_snapshot=tuple(
                uuid.UUID(str(item["student_id"]))
                for item in (submission.group_beneficiary_snapshot or [])
                if isinstance(item, dict) and item.get("student_id")
            ),
            submission_version=submission.version,
            submission_rubric_version=submission.rubric_version,
            assignment_title=assignment.title,
            max_points=Decimal(str(assignment.max_points or 10)),
            late_penalty=Decimal(str(submission.late_penalty_applied or 0)),
            is_viva_required=is_viva_required,
            digest_summary=digest_summary,
            digest_type=digest_type,
            submission_evidence=submission_evidence,
            submission_evidence_label=evidence_label,
            rubric=rubric,
            viva=viva,
        )


async def is_lo_referenced_by_assessment(db: AsyncSession, lo_id: uuid.UUID) -> bool:
    """BR-LO-01 callback: block deletion of LOs referenced by rubric criteria."""
    return await AssessmentRepository(db).is_lo_referenced(lo_id)


def register_assessment_hooks() -> None:
    """Register cross-module hooks with CoursePublicService (no foreign-schema queries)."""
    CoursePublicService.register_lo_reference_checker(
        "assessment",
        is_lo_referenced_by_assessment,
    )


register_assessment_hooks()


async def read_dashboard_assignments(db: AsyncSession, course_id: uuid.UUID, student_id: uuid.UUID):
    latest = (
        select(AssignmentSubmission.id)
        .where(AssignmentSubmission.assignment_id == Assignment.id, AssignmentSubmission.user_id == student_id)
        .order_by(AssignmentSubmission.version.desc())
        .limit(1)
        .correlate(Assignment)
        .scalar_subquery()
    )
    result = await db.execute(
        select(
            Assignment.id, Assignment.title, Assignment.available_from, Assignment.due_date,
            Assignment.until_date, AssignmentSubmission.id,
            func.coalesce(VivaTranscript.status, AssignmentSubmission.status),
        )
        .outerjoin(AssignmentSubmission, AssignmentSubmission.id == latest)
        .outerjoin(VivaTranscript, VivaTranscript.submission_id == AssignmentSubmission.id)
        .where(Assignment.course_id == course_id, Assignment.is_published.is_(True))
    )
    return result.all()


async def read_student_radar_assessment_signals(
    db: AsyncSession, course_id: uuid.UUID, student_id: uuid.UUID
) -> Dict[str, Any]:
    """Read-only AI self-disclosure and Viva completion signals for TV2 Radar fallback."""
    latest = (
        select(AssignmentSubmission.id)
        .where(AssignmentSubmission.assignment_id == Assignment.id, AssignmentSubmission.user_id == student_id)
        .order_by(AssignmentSubmission.version.desc())
        .limit(1)
        .correlate(Assignment)
        .scalar_subquery()
    )
    result = await db.execute(
        select(
            Assignment.is_viva_required,
            AssignmentSubmission.ai_disclosure,
            VivaTranscript.status,
        )
        .outerjoin(AssignmentSubmission, AssignmentSubmission.id == latest)
        .outerjoin(VivaTranscript, VivaTranscript.submission_id == AssignmentSubmission.id)
        .where(Assignment.course_id == course_id, Assignment.is_published.is_(True))
    )
    self_pcts: List[float] = []
    viva_total = 0
    viva_completed = 0
    for is_viva_required, ai_disclosure, viva_status in result.all():
        if isinstance(ai_disclosure, dict) and ai_disclosure.get("self_contribution_pct") is not None:
            try:
                self_pcts.append(float(ai_disclosure["self_contribution_pct"]))
            except (TypeError, ValueError):
                pass
        if is_viva_required:
            viva_total += 1
            if str(viva_status or "").upper() in {"COMPLETED", "SEALED"}:
                viva_completed += 1
    return {
        "self_contribution_pcts": self_pcts,
        "viva_total": viva_total,
        "viva_completed": viva_completed,
    }
