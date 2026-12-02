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

"""SQLAlchemy mappings for gradebook locks, unlock requests, and audit logs."""

from datetime import datetime, timezone
import uuid

from sqlalchemy import Boolean, CheckConstraint, Column, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from app.core.database import Base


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
