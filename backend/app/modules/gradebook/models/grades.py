# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""SQLAlchemy mappings for grades, final grades, AI suggestions, and calculation runs."""

from datetime import datetime, timezone
import uuid

from sqlalchemy import Boolean, CheckConstraint, Column, DateTime, ForeignKey, Index, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB, UUID
from app.core.database import Base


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
    override_reason = Column(Text, nullable=True)
    is_overridden = Column(Boolean, nullable=False, default=False)
    graded_by = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="SET NULL"), nullable=True)
    graded_at = Column(DateTime(timezone=True), nullable=True)
    source_type = Column(String(20), nullable=False, default="LEGACY")
    source_ref = Column(UUID(as_uuid=True), nullable=True)
    submission_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignment_submissions.id", ondelete="SET NULL"), nullable=True)
    late_penalty_applied = Column(Numeric(8, 2), nullable=False, default=0)
    version = Column(Integer, nullable=False, default=1)
    published_score = Column(Numeric(5, 2), nullable=True)
    published_rubric_scores = Column(JSONB, nullable=True)
    published_feedback = Column(Text, nullable=True)
    published_at = Column(DateTime(timezone=True), nullable=True)
    published_attempt_id = Column(UUID(as_uuid=True), nullable=True)


class CourseFinalGrade(Base):
    __tablename__ = "course_final_grades"
    __table_args__ = (
        CheckConstraint("hurdle_status IN ('PASSED', 'FAILED', 'NOT_APPLICABLE')", name="course_final_grades_hurdle_status_check"),
        {"schema": "gradebook"},
    )

    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), primary_key=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), primary_key=True)
    process_score_10 = Column(Numeric(5, 2), nullable=True)
    final_score_10 = Column(Numeric(5, 2), nullable=True)
    category_scores = Column(JSONB, nullable=False, default=dict)
    total_score_10 = Column(Numeric(5, 2), nullable=True)
    system_total_score_10 = Column(Numeric(5, 2), nullable=True)
    official_total_score_10 = Column(Numeric(5, 2), nullable=True)
    status = Column(String(20), nullable=False, default="PROVISIONAL")
    assignments_score_10 = Column(Numeric(5, 2), nullable=True)
    attendance_score_10 = Column(Numeric(5, 2), nullable=True)
    midterm_score_10 = Column(Numeric(5, 2), nullable=True)
    final_category_score_10 = Column(Numeric(5, 2), nullable=True)
    total_decision_status = Column(String(24), nullable=False, default="PROVISIONAL")
    gpa_4 = Column(Numeric(2, 1), nullable=True)
    letter_grade = Column(String(2), nullable=True)
    hurdle_status = Column(String(20), nullable=False, default="NOT_APPLICABLE")
    is_provisional = Column(Boolean, nullable=False, default=True)
    calculation_version = Column(Integer, nullable=False, default=1)
    calculated_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))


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
    member_proposals = Column(JSONB, nullable=False, default=list)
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
    process_score_10 = Column(Numeric(5, 2), nullable=True)
    final_score_10 = Column(Numeric(5, 2), nullable=True)
    total_score_10 = Column(Numeric(5, 2), nullable=True)
    system_total_score_10 = Column(Numeric(5, 2), nullable=True)
    official_total_score_10 = Column(Numeric(5, 2), nullable=True)
    assignments_score_10 = Column(Numeric(5, 2), nullable=True)
    attendance_score_10 = Column(Numeric(5, 2), nullable=True)
    midterm_score_10 = Column(Numeric(5, 2), nullable=True)
    final_category_score_10 = Column(Numeric(5, 2), nullable=True)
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
