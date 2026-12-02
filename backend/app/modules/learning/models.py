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

"""SQLAlchemy 2.0 ORM models for learning.modules and learning.learning_materials."""

from datetime import datetime, timezone
import uuid
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship
from app.core.database import Base
import app.modules.course.models  # noqa: F401 - ensure course.courses and course.learning_objectives are in metadata


class LearningModule(Base):
    """Hierarchical course chapter/topic module in learning.modules."""

    __tablename__ = "modules"
    __table_args__ = {"schema": "learning"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    course_id = Column(
        UUID(as_uuid=True),
        ForeignKey("course.courses.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title = Column(String(200), nullable=False)
    order_index = Column(Integer, nullable=False, default=1)
    unlock_at = Column(DateTime(timezone=True), nullable=True)
    prerequisite_module_id = Column(
        UUID(as_uuid=True),
        ForeignKey("learning.modules.id", ondelete="SET NULL"),
        nullable=True,
    )
    is_published = Column(Boolean, nullable=False, default=False)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    # Relationships
    materials = relationship(
        "LearningMaterial",
        back_populates="module",
        cascade="all, delete-orphan",
        order_by="LearningMaterial.created_at",
    )


class LearningMaterial(Base):
    """Digital learning resource (Slide, PDF, Video, Document) in learning.learning_materials."""

    __tablename__ = "learning_materials"
    __table_args__ = {"schema": "learning"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    module_id = Column(
        UUID(as_uuid=True),
        ForeignKey("learning.modules.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    lo_id = Column(
        UUID(as_uuid=True),
        ForeignKey("course.learning_objectives.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    title = Column(String(200), nullable=False)
    material_type = Column(String(30), nullable=False)
    file_url = Column(String(500), nullable=True)
    is_mandatory = Column(Boolean, nullable=False, default=True)
    est_duration_minutes = Column(Integer, default=30)
    is_published = Column(Boolean, nullable=False, default=False)
    sections_cache = Column(JSONB, nullable=True)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    # Relationships
    module = relationship("LearningModule", back_populates="materials")
    checkpoints = relationship(
        "MaterialCheckpoint",
        back_populates="material",
        cascade="all, delete-orphan",
        order_by="MaterialCheckpoint.stop_time_seconds, MaterialCheckpoint.section_index",
    )


class MaterialCheckpoint(Base):
    """Interactive quiz checkpoint on video timeline or document section in learning.material_checkpoints."""

    __tablename__ = "material_checkpoints"
    __table_args__ = {"schema": "learning"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    material_id = Column(
        UUID(as_uuid=True),
        ForeignKey("learning.learning_materials.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    lo_id = Column(
        UUID(as_uuid=True),
        ForeignKey("course.learning_objectives.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    stop_time_seconds = Column(Integer, nullable=True)
    section_index = Column(Integer, nullable=True)
    question_text = Column(Text, nullable=False)
    question_type = Column(String(30), nullable=False, default="MULTIPLE_CHOICE")
    options = Column(JSONB, nullable=True)
    correct_option = Column(String(10), nullable=True)
    expected_concept = Column(Text, nullable=True)
    bloom_level = Column(String(20), nullable=True)
    source_citation = Column(Text, nullable=True)
    is_blocking = Column(Boolean, nullable=False, default=True)
    time_limit_seconds = Column(Integer, nullable=False, default=10)
    rewind_seconds = Column(Integer, nullable=False, default=15)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    # Relationships
    material = relationship("LearningMaterial", back_populates="checkpoints")
    attempts = relationship(
        "StudentCheckpointAttempt",
        back_populates="checkpoint",
        cascade="all, delete-orphan",
    )


class StudentCheckpointAttempt(Base):
    """Student answer attempt and pass status per checkpoint in learning.student_checkpoint_attempts."""

    __tablename__ = "student_checkpoint_attempts"
    __table_args__ = {"schema": "learning"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("identity.users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    checkpoint_id = Column(
        UUID(as_uuid=True),
        ForeignKey("learning.material_checkpoints.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    selected_option = Column(String(10), nullable=True)
    is_correct = Column(Boolean, nullable=False, default=False)
    attempt_count = Column(Integer, nullable=False, default=1)
    passed_at = Column(DateTime(timezone=True), nullable=True)
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    # Relationships
    checkpoint = relationship("MaterialCheckpoint", back_populates="attempts")


class SocraticExercise(Base):
    """Versioned instructor prompt attached to one material position."""

    __tablename__ = "socratic_exercises"
    __table_args__ = (
        CheckConstraint("section_index >= 1"),
        CheckConstraint("revision >= 1"),
        CheckConstraint("archived_at IS NOT NULL OR lo_id IS NOT NULL", name="chk_socratic_exercise_active_lo"),
        CheckConstraint(
            "CASE WHEN jsonb_typeof(criteria) = 'array' THEN jsonb_array_length(criteria) BETWEEN 2 AND 3 "
            "ELSE FALSE END",
            name="chk_socratic_exercise_criteria",
        ),
        Index(
            "uq_socratic_exercise_active_position",
            "material_id",
            "section_index",
            unique=True,
            postgresql_where=text("archived_at IS NULL"),
        ),
        Index("ix_socratic_exercise_material", "material_id"),
        Index("ix_socratic_exercise_lo", "lo_id", postgresql_where=text("archived_at IS NULL")),
        {"schema": "learning"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, server_default=func.gen_random_uuid())
    material_id = Column(
        UUID(as_uuid=True), ForeignKey("learning.learning_materials.id", ondelete="CASCADE"), nullable=False
    )
    section_index = Column(Integer, nullable=False)
    lo_id = Column(UUID(as_uuid=True), ForeignKey("course.learning_objectives.id", ondelete="SET NULL"))
    bloom_level = Column(String(20), nullable=False, default="APPLY", server_default=text("'APPLY'"))
    is_required = Column(Boolean, nullable=False, default=False, server_default=text("false"))
    revision = Column(Integer, nullable=False, default=1, server_default=text("1"))
    question_text = Column(Text, nullable=False)
    criteria = Column(JSONB, nullable=False)
    created_by = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="SET NULL"))
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())
    archived_at = Column(DateTime(timezone=True))


class SocraticSession(Base):
    """Student session with a snapshot of the exercise and document source."""

    __tablename__ = "socratic_sessions"
    __table_args__ = (
        CheckConstraint("section_index >= 1"),
        CheckConstraint("jsonb_typeof(prompt_snapshot) = 'object'"),
        CheckConstraint(
            "(mode = 'ASSIGNED' AND exercise_id IS NOT NULL AND exercise_revision IS NOT NULL "
            "AND exercise_revision >= 1) "
            "OR (mode = 'SELECTED_TEXT' AND exercise_id IS NULL AND exercise_revision IS NULL)",
            name="chk_socratic_session_mode",
        ),
        CheckConstraint(
            "state IN ('AWAITING_INITIAL', 'FEEDBACK_PENDING', 'AWAITING_FOLLOW_UP', 'CLOSED')",
            name="chk_socratic_session_state",
        ),
        CheckConstraint(
            "(state = 'CLOSED') = (closed_at IS NOT NULL) AND (closed_at IS NULL OR closed_at >= created_at)",
            name="chk_socratic_session_closed",
        ),
        CheckConstraint(
            "confidence_level IS NULL OR "
            "(state = 'CLOSED' AND confidence_level IN ('GUESSING', 'FAIRLY_CONFIDENT', 'VERY_CONFIDENT'))",
            name="chk_socratic_session_confidence",
        ),
        Index(
            "uq_socratic_session_assigned",
            "exercise_id",
            "user_id",
            unique=True,
            postgresql_where=text("mode = 'ASSIGNED'"),
        ),
        Index(
            "uq_socratic_session_open_selection",
            "user_id",
            "material_id",
            "section_index",
            unique=True,
            postgresql_where=text("mode = 'SELECTED_TEXT' AND closed_at IS NULL"),
        ),
        Index("ix_socratic_session_user_created", "user_id", "created_at"),
        Index("ix_socratic_session_material", "material_id"),
        Index("ix_socratic_session_exercise", "exercise_id"),
        {"schema": "learning"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, server_default=func.gen_random_uuid())
    user_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="SET NULL"))
    material_id = Column(
        UUID(as_uuid=True), ForeignKey("learning.learning_materials.id", ondelete="CASCADE"), nullable=False
    )
    section_index = Column(Integer, nullable=False)
    exercise_id = Column(UUID(as_uuid=True), ForeignKey("learning.socratic_exercises.id", ondelete="CASCADE"))
    exercise_revision = Column(Integer)
    source_revision = Column(String(64), nullable=False)
    mode = Column(String(20), nullable=False)
    prompt_snapshot = Column(JSONB, nullable=False)
    state = Column(String(24), nullable=False, default="AWAITING_INITIAL", server_default="AWAITING_INITIAL")
    confidence_level = Column(String(20))
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    closed_at = Column(DateTime(timezone=True))


class SocraticTurn(Base):
    """One sealed student response, with idempotency and its controlled feedback."""

    __tablename__ = "socratic_turns"
    __table_args__ = (
        CheckConstraint("turn_index BETWEEN 1 AND 3"),
        CheckConstraint("length(btrim(student_message)) >= 1 AND length(student_message) <= 1500"),
        UniqueConstraint("session_id", "turn_index", name="uq_socratic_turn_position"),
        UniqueConstraint("session_id", "request_id", name="uq_socratic_turn_request"),
        CheckConstraint(
            "(feedback_status = 'pending' AND responded_at IS NULL AND response_text IS NULL) OR "
            "(feedback_status IN ('ready', 'unavailable') AND responded_at IS NOT NULL "
            "AND responded_at >= submitted_at AND response_text IS NOT NULL)",
            name="chk_socratic_turn_feedback",
        ),
        {"schema": "learning"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, server_default=func.gen_random_uuid())
    session_id = Column(
        UUID(as_uuid=True), ForeignKey("learning.socratic_sessions.id", ondelete="RESTRICT"), nullable=False
    )
    turn_index = Column(Integer, nullable=False)
    request_id = Column(UUID(as_uuid=True), nullable=False)
    student_message = Column(Text, nullable=False)
    submitted_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    response_text = Column(Text)
    criterion_observations = Column(JSONB(none_as_null=True))
    feedback_status = Column(String(12), nullable=False, default="pending", server_default="pending")
    feedback_started_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    responded_at = Column(DateTime(timezone=True))
