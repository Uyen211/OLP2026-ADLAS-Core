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

"""SQLAlchemy ORM models mapped directly to assessment.* tables."""

from datetime import datetime, timezone
import uuid
from sqlalchemy import (
    Boolean,
    BigInteger,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship
from app.core.database import Base
import app.modules.system.models  # noqa: F401 - ensure identity.users is in metadata
import app.modules.course.models  # noqa: F401 - ensure course.courses is in metadata


class AssignmentSubmission(Base):
    """Student submission entity in assessment.assignment_submissions."""

    __tablename__ = "assignment_submissions"
    __table_args__ = (
        CheckConstraint("self_contribution_pct >= 0 AND self_contribution_pct <= 100", name="chk_self_contribution"),
        UniqueConstraint("assignment_id", "user_id", "version", name="uq_assignment_user_version"),
        {"schema": "assessment"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    assignment_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignments.id", ondelete="RESTRICT"), nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=False)
    milestone_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignment_milestones.id", ondelete="SET NULL"), nullable=True)
    group_id = Column(UUID(as_uuid=True), ForeignKey("assessment.student_groups.id", ondelete="SET NULL"), nullable=True)
    github_commit_sha = Column(String(64), nullable=True)
    rubric_version = Column(Integer, nullable=True)
    group_beneficiary_snapshot = Column(JSONB, nullable=False, default=list)
    version = Column(Integer, nullable=False, default=1)
    idempotency_key = Column(UUID(as_uuid=True), nullable=True)
    project_title = Column(String(255), nullable=True)
    file_url = Column(String(500), nullable=True)
    git_repo_url = Column(String(500), nullable=True)
    comments = Column(Text, nullable=True)
    ai_disclosure_data = Column(JSONB, nullable=False, default=dict)
    self_contribution_pct = Column(Integer, nullable=False)
    is_pledge_signed = Column(Boolean, nullable=False, default=True)
    submitted_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    is_late = Column(Boolean, nullable=False, default=False)
    late_penalty_applied = Column(Numeric(4, 2), nullable=False, default=0.0)
    status = Column(String(30), nullable=False, default="PENDING_VIVA")  # PENDING_VIVA, IN_VIVA, VIVA_COMPLETED, GRADED
    repo_audit_data = Column(JSONB, nullable=True)

    assignment = relationship("Assignment", back_populates="submissions")
    user = relationship("User")
    milestone = relationship("AssignmentMilestone", back_populates="submissions")
    group = relationship("StudentGroup")
    viva_transcript = relationship("VivaTranscript", back_populates="submission", uselist=False, cascade="all, delete-orphan")
    artifacts = relationship("SubmissionArtifact", back_populates="submission", cascade="all, delete-orphan", order_by="SubmissionArtifact.created_at")


class SubmissionArtifact(Base):
    """Immutable file, link, or source snapshot attached to one submission version."""

    __tablename__ = "submission_artifacts"
    __table_args__ = (
        CheckConstraint("artifact_type IN ('FILE', 'LINK', 'GIT_SNAPSHOT')", name="chk_submission_artifact_type"),
        CheckConstraint("byte_size IS NULL OR byte_size >= 0", name="chk_submission_artifact_size"),
        Index("ix_submission_artifacts_submission_created", "submission_id", "created_at"),
        Index("uq_submission_artifact_checksum", "submission_id", "sha256_checksum", unique=True, postgresql_where=text("sha256_checksum IS NOT NULL")),
        {"schema": "assessment"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    submission_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignment_submissions.id", ondelete="RESTRICT"), nullable=False)
    artifact_type = Column(String(20), nullable=False)
    storage_key = Column(String(500), nullable=True)
    original_name = Column(String(255), nullable=True)
    source_url = Column(String(1000), nullable=True)
    media_type = Column(String(120), nullable=True)
    byte_size = Column(BigInteger, nullable=True)
    sha256_checksum = Column(String(64), nullable=True)
    github_commit_sha = Column(String(64), nullable=True)
    scan_status = Column(String(20), nullable=False, default="PENDING")
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))

    submission = relationship("AssignmentSubmission", back_populates="artifacts")


class VivaTranscript(Base):
    """Viva defense session and integrity audit trail in assessment.viva_transcripts."""

    __tablename__ = "viva_transcripts"
    __table_args__ = {"schema": "assessment"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    submission_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignment_submissions.id", ondelete="CASCADE"), nullable=False, unique=True)
    questions_answers = Column(JSONB, nullable=False)
    violation_logs = Column(JSONB, nullable=False, default=list)
    started_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    completed_at = Column(DateTime(timezone=True), nullable=True)
    status = Column(String(30), nullable=False, default="COMPLETED")  # READY, IN_PROGRESS, COMPLETED, TIMEOUT
    current_question_index = Column(Integer, nullable=False, default=0)
    duration_seconds = Column(Integer, nullable=True)
    sealed_at = Column(DateTime(timezone=True), nullable=True)
    evidence_checksum = Column(String(64), nullable=True)

    submission = relationship("AssignmentSubmission", back_populates="viva_transcript")


class SubmissionSummary(Base):
    """AI summary persisted for one immutable submission version and input digest."""
    __tablename__ = "submission_summaries"
    __table_args__ = (
        UniqueConstraint("submission_id", "submission_version", name="uq_submission_summary_version"),
        {"schema": "assessment"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    submission_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignment_submissions.id", ondelete="CASCADE"), nullable=False)
    submission_version = Column(Integer, nullable=False)
    input_digest_sha256 = Column(String(64), nullable=False)
    summary_text = Column(Text, nullable=True)
    digest_type = Column(String(20), nullable=True)
    summary_metadata = Column(JSONB, nullable=False, default=dict)
    provider_model = Column(String(120), nullable=True)
    prompt_version = Column(String(60), nullable=False)
    status = Column(String(20), nullable=False, default="PENDING")
    error_code = Column(String(100), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))


class VivaMemberSession(Base):
    """Private Viva questions, answers, timeout state and sealed evidence for one member."""
    __tablename__ = "viva_member_sessions"
    __table_args__ = (
        UniqueConstraint("submission_id", "student_id", name="uq_viva_member_submission"),
        {"schema": "assessment"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    submission_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignment_submissions.id", ondelete="CASCADE"), nullable=False)
    student_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=False)
    summary_id = Column(UUID(as_uuid=True), ForeignKey("assessment.submission_summaries.id", ondelete="SET NULL"), nullable=True)
    submission_version = Column(Integer, nullable=False)
    question_count = Column(Integer, nullable=False)
    questions_answers = Column(JSONB, nullable=False, default=dict)
    status = Column(String(24), nullable=False, default="PENDING")
    provider_model = Column(String(120), nullable=True)
    prompt_version = Column(String(60), nullable=True)
    started_at = Column(DateTime(timezone=True), nullable=True)
    deadline_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    sealed_at = Column(DateTime(timezone=True), nullable=True)
    evidence_checksum = Column(String(64), nullable=True)
    violation_logs = Column(JSONB, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))


class IntegrityPledge(Base):
    """Append-only electronic academic integrity pledge in assessment.integrity_pledges."""

    __tablename__ = "integrity_pledges"
    __table_args__ = (
        CheckConstraint("self_contribution_pct >= 0 AND self_contribution_pct <= 100", name="integrity_pledges_self_contribution_pct_check"),
        {"schema": "assessment"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    assignment_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignments.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="CASCADE"), nullable=False)
    pledge_version = Column(String(30), nullable=False, default="v1.0")
    ai_policy_level = Column(String(20), nullable=False)
    self_contribution_pct = Column(Integer, nullable=False)
    ai_disclosure_snapshot = Column(JSONB, nullable=False, default=dict)
    client_ip = Column(String(45), nullable=True)
    user_agent = Column(String(255), nullable=True)
    signed_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    previous_hash = Column(String(64), nullable=True)
    current_hash = Column(String(64), nullable=False, default="")
