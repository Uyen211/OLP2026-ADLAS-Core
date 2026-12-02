# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""SQLAlchemy mappings for the canonical gradebook schema."""

from datetime import datetime, timezone
import uuid

from sqlalchemy import Boolean, CheckConstraint, Column, DateTime, ForeignKey, Index, Integer, Numeric, SmallInteger, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB, UUID
from app.core.database import Base
import app.modules.course.models  # noqa: F401
import app.modules.system.models  # noqa: F401


class GradebookGroup(Base):
    __tablename__ = "gradebook_groups"
    __table_args__ = (
        CheckConstraint("weight_percent BETWEEN 0 AND 100", name="chk_gradebook_group_weight"),
        CheckConstraint("category_scope IN ('assignments', 'attendance', 'final', 'midterm')", name="chk_gradebook_group_scope"),
        CheckConstraint("distribution_mode IN ('EQUAL', 'CUSTOM', 'MULTIPLIER')", name="chk_gradebook_distribution_mode"),
        {"schema": "gradebook"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), nullable=False)
    group_name = Column(String(100), nullable=False)
    category_scope = Column(String(20), nullable=False, default="assignments")
    category_key = Column(String(20), nullable=False, default="assignments")
    weight_percent = Column(Numeric(5, 2), nullable=False)
    distribution_mode = Column(String(20), nullable=False, default="EQUAL")
    drop_lowest_count = Column(Integer, nullable=False, default=0)
    is_hurdle = Column(Boolean, nullable=False, default=False)
    hurdle_min_score = Column(Numeric(4, 2), nullable=True, default=4)
    is_active = Column(Boolean, nullable=False, default=True)
    version = Column(Integer, nullable=False, default=1)


class CourseGradebookCategory(Base):
    __tablename__ = "course_gradebook_categories"
    __table_args__ = (
        CheckConstraint("category_key IN ('assignments', 'attendance', 'final', 'midterm')", name="chk_course_grade_category_key"),
        CheckConstraint("weight_percent BETWEEN 0 AND 100", name="chk_course_grade_category_weight"),
        CheckConstraint("display_order BETWEEN 1 AND 4", name="chk_course_grade_category_order"),
        {"schema": "gradebook"},
    )

    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), primary_key=True)
    category_key = Column(String(20), primary_key=True)
    display_order = Column(SmallInteger, nullable=False)
    weight_percent = Column(Numeric(5, 2), nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)
    version = Column(Integer, nullable=False, default=1)


class GradebookColumn(Base):
    __tablename__ = "gradebook_columns"
    __table_args__ = (
        CheckConstraint("max_points > 0", name="chk_gradebook_column_max_points"),
        CheckConstraint("(weight_within_group IS NULL OR weight_within_group > 0) AND (multiplier IS NULL OR multiplier > 0) AND NOT (weight_within_group IS NOT NULL AND multiplier IS NOT NULL)", name="chk_gradebook_column_weights"),
        {"schema": "gradebook"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), nullable=False)
    group_id = Column(UUID(as_uuid=True), ForeignKey("gradebook.gradebook_groups.id", ondelete="RESTRICT"), nullable=False)
    item_type = Column(String(30), nullable=False)
    item_id = Column(UUID(as_uuid=True), nullable=True)
    title = Column(String(150), nullable=False)
    max_points = Column(Numeric(6, 2), nullable=False, default=10)
    weight_within_group = Column(Numeric(5, 2), nullable=True)
    multiplier = Column(Numeric(6, 2), nullable=True)
    is_muted = Column(Boolean, nullable=False, default=True)
    is_active = Column(Boolean, nullable=False, default=True)
    version = Column(Integer, nullable=False, default=1)


class CourseGradebookVersion(Base):
    """Monotonic structure version used to reject stale gradebook edits."""

    __tablename__ = "course_gradebook_versions"
    __table_args__ = {"schema": "gradebook"}

    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), primary_key=True)
    structure_version = Column(Integer, nullable=False, default=1)


class Grade(Base):
    __tablename__ = "grades"
    __table_args__ = (
        UniqueConstraint("column_id", "user_id", name="uq_column_user_grade"),
        CheckConstraint("official_score IS NULL OR (official_score >= 0 AND official_score <= 1000)", name="chk_gradebook_score_range"),
        {"schema": "gradebook"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    column_id = Column(UUID(as_uuid=True), ForeignKey("gradebook.gradebook_columns.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=False)
    proposed_ai_score = Column(Numeric(5, 2), nullable=True)
    proposed_ai_citations = Column(JSONB, nullable=True)
    official_score = Column(Numeric(5, 2), nullable=True)
    rubric_scores = Column(JSONB, nullable=True)
    instructor_feedback = Column(Text, nullable=True)
    published_score = Column(Numeric(5, 2), nullable=True)
    published_rubric_scores = Column(JSONB, nullable=True)
    published_feedback = Column(Text, nullable=True)
    published_at = Column(DateTime(timezone=True), nullable=True)
    published_attempt_id = Column(UUID(as_uuid=True), nullable=True)
    override_reason = Column(Text, nullable=True)
    is_overridden = Column(Boolean, nullable=False, default=False)
    graded_by = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="SET NULL"), nullable=True)
    graded_at = Column(DateTime(timezone=True), nullable=True)
    source_type = Column(String(20), nullable=False, default="LEGACY")
    source_ref = Column(UUID(as_uuid=True), nullable=True)
    submission_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignment_submissions.id", ondelete="SET NULL"), nullable=True)
    late_penalty_applied = Column(Numeric(8, 2), nullable=False, default=0)
    version = Column(Integer, nullable=False, default=1)


class CourseFinalGrade(Base):
    __tablename__ = "course_final_grades"
    __table_args__ = (
        CheckConstraint("hurdle_status IN ('PASSED', 'FAILED', 'NOT_APPLICABLE')", name="course_final_grades_hurdle_status_check"),
        {"schema": "gradebook"},
    )

    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), primary_key=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), primary_key=True)
    process_score_10 = Column(Numeric(4, 1), nullable=True)
    final_score_10 = Column(Numeric(4, 1), nullable=True)
    category_scores = Column(JSONB, nullable=False, default=dict)
    total_score_10 = Column(Numeric(4, 1), nullable=True)
    # B6 target contract: system calculation is immutable evidence; official
    # value is populated only after publication/lock. Legacy total is retained
    # for backward-compatible API consumers during migration.
    system_total_score_10 = Column(Numeric(4, 1), nullable=True)
    official_total_score_10 = Column(Numeric(4, 1), nullable=True)
    status = Column(String(20), nullable=False, default="PROVISIONAL")
    assignments_score_10 = Column(Numeric(4, 1), nullable=True)
    attendance_score_10 = Column(Numeric(4, 1), nullable=True)
    midterm_score_10 = Column(Numeric(4, 1), nullable=True)
    final_category_score_10 = Column(Numeric(4, 1), nullable=True)
    total_decision_status = Column(String(24), nullable=False, default="PROVISIONAL")
    gpa_4 = Column(Numeric(2, 1), nullable=True)
    letter_grade = Column(String(2), nullable=True)
    hurdle_status = Column(String(20), nullable=False, default="NOT_APPLICABLE")
    is_provisional = Column(Boolean, nullable=False, default=True)
    calculation_version = Column(Integer, nullable=False, default=1)
    calculated_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))


class CourseGradebookLock(Base):
    __tablename__ = "course_gradebook_locks"
    __table_args__ = {"schema": "gradebook"}

    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), primary_key=True)
    is_locked = Column(Boolean, nullable=False, default=False)
    locked_at = Column(DateTime(timezone=True), nullable=True)
    locked_by = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="SET NULL"), nullable=True)
    lock_version = Column(Integer, nullable=False, default=0)
    snapshot_sha256 = Column(String(64), nullable=True)
    unlock_expires_at = Column(DateTime(timezone=True), nullable=True)


class GradebookUnlockRequest(Base):
    __tablename__ = "gradebook_unlock_requests"
    __table_args__ = (
        CheckConstraint("status IN ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED')", name="chk_gradebook_unlock_request_status"),
        {"schema": "gradebook"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), nullable=False)
    requester_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=False)
    approver_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=True)
    decision_reason = Column(Text, nullable=True)
    reference_code = Column(String(120), nullable=False)
    request_reason = Column(Text, nullable=False)
    status = Column(String(20), nullable=False, default="PENDING")
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    decided_at = Column(DateTime(timezone=True), nullable=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)


class GradeAuditLog(Base):
    __tablename__ = "grade_audit_logs"
    __table_args__ = {"schema": "gradebook"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    actor_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=True)
    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="RESTRICT"), nullable=True)
    student_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=True)
    column_id = Column(UUID(as_uuid=True), ForeignKey("gradebook.gradebook_columns.id", ondelete="RESTRICT"), nullable=True)
    grade_id = Column(UUID(as_uuid=True), ForeignKey("gradebook.grades.id", ondelete="RESTRICT"), nullable=True)
    action_type = Column(String(50), nullable=False)
    entity_name = Column(String(100), nullable=False)
    entity_id = Column(UUID(as_uuid=True), nullable=False)
    old_values = Column(JSONB, nullable=True)
    new_values = Column(JSONB, nullable=True)
    old_score = Column(Numeric(5, 2), nullable=True)
    new_score = Column(Numeric(5, 2), nullable=True)
    extra_metadata = Column("metadata", JSONB, nullable=True)
    reason = Column(Text, nullable=True)
    correlation_id = Column(String(100), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))


class AIGradingSuggestion(Base):
    """Versioned, instructor-reviewed AI rubric proposal; never an official grade."""

    __tablename__ = "ai_grading_suggestions"
    __table_args__ = (
        CheckConstraint("evidence_status IN ('SUFFICIENT', 'INSUFFICIENT', 'CONFLICTING', 'HUMAN_REVIEW')", name="chk_ai_grading_evidence_status"),
        CheckConstraint("status IN ('PROCESSING', 'COMPLETED', 'FAILED', 'HUMAN_REVIEW', 'SUPERSEDED')", name="chk_ai_grading_suggestion_status"),
        {"schema": "gradebook"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    submission_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignment_submissions.id", ondelete="CASCADE"), nullable=False)
    assignment_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignments.id", ondelete="CASCADE"), nullable=False)
    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), nullable=False)
    student_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=False)
    submission_version = Column(Integer, nullable=False)
    rubric_id = Column(UUID(as_uuid=True), ForeignKey("assessment.rubrics.id", ondelete="SET NULL"), nullable=True)
    rubric_version = Column(Integer, nullable=True)
    evidence_status = Column(String(20), nullable=False, default="HUMAN_REVIEW")
    status = Column(String(20), nullable=False, default="PROCESSING")
    overall_summary = Column(Text, nullable=True)
    criteria_proposals = Column(JSONB, nullable=False, default=list)
    input_digest_sha256 = Column(String(64), nullable=False)
    provider_model = Column(String(100), nullable=True)
    prompt_version = Column(String(40), nullable=False, default="rubric-proposal-v1")
    version = Column(Integer, nullable=False, default=1)
    base_grade_version = Column(Integer, nullable=False, default=0)
    requested_by = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    completed_at = Column(DateTime(timezone=True), nullable=True)


class GradeCalculationRun(Base):
    """Immutable snapshot of one student's complete Gradebook calculation."""

    __tablename__ = "grade_calculation_runs"
    __table_args__ = (
        UniqueConstraint("course_id", "user_id", "calculation_version", name="uq_grade_calculation_run_version"),
        Index("ix_grade_calculation_runs_student_created", "course_id", "user_id", "calculated_at"),
        {"schema": "gradebook"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=False)
    structure_version = Column(Integer, nullable=False)
    calculation_version = Column(Integer, nullable=False)
    input_digest_sha256 = Column(String(64), nullable=False)
    process_score_10 = Column(Numeric(4, 1), nullable=True)
    final_score_10 = Column(Numeric(4, 1), nullable=True)
    total_score_10 = Column(Numeric(4, 1), nullable=True)
    system_total_score_10 = Column(Numeric(4, 1), nullable=True)
    official_total_score_10 = Column(Numeric(4, 1), nullable=True)
    assignments_score_10 = Column(Numeric(4, 1), nullable=True)
    attendance_score_10 = Column(Numeric(4, 1), nullable=True)
    midterm_score_10 = Column(Numeric(4, 1), nullable=True)
    final_category_score_10 = Column(Numeric(4, 1), nullable=True)
    letter_grade = Column(String(2), nullable=True)
    gpa_4 = Column(Numeric(2, 1), nullable=True)
    hurdle_status = Column(String(20), nullable=False)
    is_provisional = Column(Boolean, nullable=False)
    missing_count = Column(Integer, nullable=False, default=0)
    category_breakdown = Column(JSONB, nullable=False, default=list)
    triggered_by = Column(String(30), nullable=False)
    calculated_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))


class GradeCalculationComponent(Base):
    """Immutable group and column evidence rows for a calculation run."""

    __tablename__ = "grade_calculation_components"
    __table_args__ = (
        CheckConstraint("source_level IN ('GROUP', 'COLUMN')", name="chk_grade_calculation_component_source_level"),
        Index("ix_grade_calculation_components_run", "run_id"),
        {"schema": "gradebook"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    run_id = Column(UUID(as_uuid=True), ForeignKey("gradebook.grade_calculation_runs.id", ondelete="CASCADE"), nullable=False)
    group_id = Column(UUID(as_uuid=True), nullable=False)
    column_id = Column(UUID(as_uuid=True), nullable=True)
    source_level = Column(String(20), nullable=False)
    source_type = Column(String(30), nullable=False)
    source_id = Column(UUID(as_uuid=True), nullable=True)
    group_title = Column(String(100), nullable=False)
    column_title = Column(String(150), nullable=True)
    raw_score = Column(Numeric(8, 2), nullable=True)
    max_points = Column(Numeric(8, 2), nullable=True)
    normalized_score_10 = Column(Numeric(8, 4), nullable=True)
    component_weight = Column(Numeric(8, 4), nullable=True)
    group_weight = Column(Numeric(5, 2), nullable=False)
    late_penalty = Column(Numeric(8, 2), nullable=True)
    peer_factor = Column(Numeric(8, 4), nullable=True)
    contribution_to_group = Column(Numeric(8, 4), nullable=True)
    contribution_to_total = Column(Numeric(8, 4), nullable=True)
    is_missing = Column(Boolean, nullable=False, default=False)
    is_dropped = Column(Boolean, nullable=False, default=False)
    is_hurdle_source = Column(Boolean, nullable=False, default=False)
    rounding_rule = Column(String(40), nullable=False, default="ROUND_HALF_UP_1DP")
    explanation_json = Column(JSONB, nullable=False, default=dict)
