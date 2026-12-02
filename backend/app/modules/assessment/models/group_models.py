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


class ProjectTopic(Base):
    """Project topic list with capped registration in assessment.project_topics."""

    __tablename__ = "project_topics"
    __table_args__ = {"schema": "assessment"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    assignment_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignments.id", ondelete="CASCADE"), nullable=False)
    topic_code = Column(String(50), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    max_groups = Column(Integer, nullable=False, default=1)
    current_groups_count = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)

    assignment = relationship("Assignment", back_populates="topics")
    groups = relationship("StudentGroup", back_populates="topic")


class StudentGroup(Base):
    """Student group for collaborative project in assessment.student_groups."""

    __tablename__ = "student_groups"
    __table_args__ = {"schema": "assessment"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    assignment_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignments.id", ondelete="CASCADE"), nullable=False)
    group_name = Column(String(100), nullable=False)
    join_code = Column(String(10), nullable=True, unique=True)
    topic_id = Column(UUID(as_uuid=True), ForeignKey("assessment.project_topics.id", ondelete="SET NULL"), nullable=True)
    leader_student_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=False)
    is_finalized = Column(Boolean, nullable=False, default=False)
    is_archived = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    assignment = relationship("Assignment", back_populates="groups")
    topic = relationship("ProjectTopic", back_populates="groups")
    leader = relationship("User", foreign_keys=[leader_student_id])
    members = relationship("GroupMember", back_populates="group", cascade="all, delete-orphan")


class GroupLeaderNomination(Base):
    __tablename__ = "group_leader_nominations"
    __table_args__ = (
        UniqueConstraint("group_id", "candidate_id", name="uq_group_leader_nomination"),
        {"schema": "assessment"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    group_id = Column(UUID(as_uuid=True), ForeignKey("assessment.student_groups.id", ondelete="RESTRICT"), nullable=False)
    candidate_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=False)
    nominated_by = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=False)
    status = Column(String(20), nullable=False, default="OPEN")
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    closed_at = Column(DateTime(timezone=True), nullable=True)


class GroupLeaderVote(Base):
    __tablename__ = "group_leader_votes"
    __table_args__ = (
        UniqueConstraint("nomination_id", "voter_id", name="uq_group_leader_vote"),
        {"schema": "assessment"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    group_id = Column(UUID(as_uuid=True), ForeignKey("assessment.student_groups.id", ondelete="RESTRICT"), nullable=False)
    nomination_id = Column(UUID(as_uuid=True), ForeignKey("assessment.group_leader_nominations.id", ondelete="RESTRICT"), nullable=False)
    voter_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=False)
    decision = Column(String(8), nullable=False, default="YES")
    voted_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))


class GroupManagementAudit(Base):
    __tablename__ = "group_management_audit"
    __table_args__ = {"schema": "assessment"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    group_id = Column(UUID(as_uuid=True), ForeignKey("assessment.student_groups.id", ondelete="RESTRICT"), nullable=False)
    actor_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=False)
    action = Column(String(40), nullable=False)
    details = Column(JSONB, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))


class GroupMember(Base):
    """Group membership entity in assessment.group_members."""

    __tablename__ = "group_members"
    __table_args__ = (
        UniqueConstraint("group_id", "student_id", name="uq_group_student"),
        {"schema": "assessment"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    group_id = Column(UUID(as_uuid=True), ForeignKey("assessment.student_groups.id", ondelete="CASCADE"), nullable=False)
    student_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="CASCADE"), nullable=False)
    joined_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    role = Column(String(20), nullable=False, default="MEMBER")  # LEADER, MEMBER

    group = relationship("StudentGroup", back_populates="members")
    student = relationship("User", foreign_keys=[student_id])


class GroupJoinRequest(Base):
    """Approval request; membership is not granted until the leader accepts."""
    __tablename__ = "group_join_requests"
    __table_args__ = {"schema": "assessment"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    group_id = Column(UUID(as_uuid=True), ForeignKey("assessment.student_groups.id", ondelete="RESTRICT"), nullable=False)
    requester_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=False)
    status = Column(String(20), nullable=False, default="PENDING")
    requested_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    decided_at = Column(DateTime(timezone=True), nullable=True)
    decided_by = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="SET NULL"), nullable=True)
    decision_note = Column(Text, nullable=True)
    requester = relationship("User", foreign_keys=[requester_id])
    decider = relationship("User", foreign_keys=[decided_by])


class PeerReview(Base):
    """Blind peer evaluation entry in assessment.peer_reviews."""

    __tablename__ = "peer_reviews"
    __table_args__ = (
        UniqueConstraint("assignment_id", "milestone_id", "reviewer_id", "reviewee_id", name="uq_peer_review_entry"),
        {"schema": "assessment"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    assignment_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignments.id", ondelete="CASCADE"), nullable=False)
    milestone_id = Column(UUID(as_uuid=True), ForeignKey("assessment.assignment_milestones.id", ondelete="SET NULL"), nullable=True)
    reviewer_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="CASCADE"), nullable=False)
    reviewee_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="CASCADE"), nullable=False)
    criteria_scores_json = Column(JSONB, nullable=False, default=dict)
    total_score = Column(Numeric(5, 2), nullable=False)
    comment = Column(Text, nullable=True)
    submitted_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))

    assignment = relationship("Assignment")
    milestone = relationship("AssignmentMilestone", back_populates="peer_reviews")
    reviewer = relationship("User", foreign_keys=[reviewer_id])
    reviewee = relationship("User", foreign_keys=[reviewee_id])
