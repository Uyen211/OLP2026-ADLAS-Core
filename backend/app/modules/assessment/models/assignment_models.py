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


class Assignment(Base):
    """Assignment or Project task in assessment.assignments."""

    __tablename__ = "assignments"
    __table_args__ = {"schema": "assessment"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(200), nullable=False)
    instructions = Column(Text, nullable=False)
    attachment_url = Column(String(500), nullable=True)
    submission_type = Column(String(50), nullable=False, default="FILE_UPLOAD")  # FILE_UPLOAD, GIT_REPOSITORY, HYBRID
    allowed_extensions = Column(String(100), nullable=False, default=".zip,.pdf,.docx")
    max_file_size_mb = Column(Integer, nullable=False, default=25)
    is_group_assignment = Column(Boolean, nullable=False, default=False)
    is_transfer_task = Column(Boolean, nullable=False, default=False)
    assignment_type = Column(String(20), nullable=False, default="standard")  # standard, milestone, group_project
    group_formation_mode = Column(String(30), nullable=False, default="SELF_FORM")
    group_min_size = Column(Integer, nullable=False, default=3)
    group_max_size = Column(Integer, nullable=False, default=5)
    group_formation_deadline = Column(DateTime(timezone=True), nullable=True)
    topic_management_mode = Column(String(30), nullable=False, default="INSTRUCTOR_PROVIDED")
    is_peer_review_required = Column(Boolean, nullable=False, default=True)
    submission_schedule_mode = Column(String(20), nullable=False, default="SINGLE")
    grade_group_id = Column(UUID(as_uuid=True), nullable=True)
    is_graded = Column(Boolean, nullable=False, default=True)
    grade_category = Column(String(20), nullable=True)
    weight_percent = Column(Numeric(5, 2), nullable=True)
    due_date = Column(DateTime(timezone=True), nullable=False)
    until_date = Column(DateTime(timezone=True), nullable=True)
    until_date_source = Column(String(10), nullable=False, server_default='LEGACY')
    late_penalty_percent = Column(Numeric(4, 2), nullable=False, default=5.0)
    is_viva_required = Column(Boolean, nullable=False, default=True)
    viva_question_count = Column(Integer, nullable=False, default=3)
    viva_difficulty = Column(String(10), nullable=False, default="MEDIUM")
    ai_policy_level = Column(String(20), nullable=False, default="YELLOW")
    is_published = Column(Boolean, nullable=False, default=False)
    available_from = Column(DateTime(timezone=True), nullable=True)
    max_points = Column(Numeric(4, 1), nullable=False, default=10.0)
    max_attempts = Column(Integer, nullable=True)
    repo_rules = Column(JSONB, nullable=True)
    created_by = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    submissions = relationship("AssignmentSubmission", back_populates="assignment", cascade="all, delete-orphan")
    rubric = relationship("Rubric", back_populates="assignment", uselist=False, cascade="all, delete-orphan")
    milestones = relationship("AssignmentMilestone", back_populates="assignment", cascade="all, delete-orphan", order_by="AssignmentMilestone.sort_order")
    topics = relationship("ProjectTopic", back_populates="assignment", cascade="all, delete-orphan")
    groups = relationship("StudentGroup", back_populates="assignment", cascade="all, delete-orphan")
    course = relationship("Course")


class Rubric(Base):
    """Rubric scoring table in assessment.rubrics."""

    __tablename__ = "rubrics"
    __table_args__ = {"schema": "assessment"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    assignment_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignments.id", ondelete="CASCADE"), nullable=False, unique=True)
    title = Column(String(200), nullable=False)
    total_points = Column(Numeric(4, 1), nullable=False, default=10.0)
    is_frozen = Column(Boolean, nullable=False, default=False)
    version = Column(Integer, nullable=False, default=1)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))

    assignment = relationship("Assignment", back_populates="rubric")
    criteria = relationship("RubricCriteria", back_populates="rubric", cascade="all, delete-orphan", order_by="RubricCriteria.order_index")


class RubricCriteria(Base):
    """Multi-dimensional scoring criteria in assessment.rubric_criteria."""

    __tablename__ = "rubric_criteria"
    __table_args__ = {"schema": "assessment"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    rubric_id = Column(UUID(as_uuid=True), ForeignKey("assessment.rubrics.id", ondelete="CASCADE"), nullable=False)
    lo_id = Column(UUID(as_uuid=True), ForeignKey("course.learning_objectives.id", ondelete="SET NULL"), nullable=True)
    competency_code = Column(String(20), nullable=True)  # C1-C7
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    max_points = Column(Numeric(4, 1), nullable=False)
    rating_levels = Column(JSONB, nullable=False)
    order_index = Column(Integer, nullable=False, default=1)

    rubric = relationship("Rubric", back_populates="criteria")



class AssignmentMilestone(Base):
    """Phased milestone tracking in assessment.assignment_milestones."""

    __tablename__ = "assignment_milestones"
    __table_args__ = {"schema": "assessment"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    assignment_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignments.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(200), nullable=False)
    weight_percent = Column(Numeric(5, 2), nullable=False)
    due_date = Column(DateTime(timezone=True), nullable=False)
    until_date = Column(DateTime(timezone=True), nullable=True)
    until_date_source = Column(String(10), nullable=False, server_default='LEGACY')
    sort_order = Column(Integer, nullable=False, default=1)
    is_viva_required = Column(Boolean, nullable=False, default=False)
    viva_difficulty = Column(String(10), nullable=False, default="MEDIUM")
    viva_question_count = Column(Integer, nullable=False, default=3)
    note = Column(Text, nullable=True)
    guide_artifact_key = Column(String(500), nullable=True)
    grade_category = Column(String(20), nullable=True)
    is_graded = Column(Boolean, nullable=False, default=True)
    repo_rules = Column(JSONB, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))

    assignment = relationship("Assignment", back_populates="milestones")
    submissions = relationship("AssignmentSubmission", back_populates="milestone")
    peer_reviews = relationship("PeerReview", back_populates="milestone")
