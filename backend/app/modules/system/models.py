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

import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from app.core.database import Base


class User(Base):
    """Identity User Entity representing all system actors."""
    __tablename__ = "users"
    __table_args__ = {"schema": "identity"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(150), unique=True, nullable=False, index=True)
    user_code = Column(String(50), unique=True, nullable=True, index=True)
    full_name = Column(String(150), nullable=False)
    password_hash = Column(String(255), nullable=False)
    avatar_url = Column(String(255), nullable=True)
    system_role = Column(String(30), nullable=False, default="USER")
    is_active = Column(Boolean, nullable=False, default=True)
    force_password_change = Column(Boolean, nullable=False, default=False)
    failed_login_count = Column(Integer, nullable=False, default=0)
    locked_until = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))


class RevokedToken(Base):
    """Persistent single-token revocation shared by every API worker."""
    __tablename__ = "revoked_tokens"
    __table_args__ = {"schema": "identity"}

    jti = Column(String(64), primary_key=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="CASCADE"), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False, index=True)
    revoked_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    reason = Column(String(255), nullable=True)


class LoginAttempt(Base):
    """Append-only authentication history used for security review."""

    __tablename__ = "login_attempts"
    __table_args__ = {"schema": "identity"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="SET NULL"), nullable=True, index=True)
    success = Column(Boolean, nullable=False)
    ip_address = Column(String(45), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc), index=True)


class SystemAuthSession(Base):
    """Token identifiers and metadata for active-session monitoring; JWTs are never stored."""
    __tablename__ = "auth_sessions"
    __table_args__ = {"schema": "identity"}

    access_jti = Column(String(64), primary_key=True)
    refresh_jti = Column(String(64), nullable=False, unique=True, index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="CASCADE"), nullable=False, index=True)
    ip_address = Column(String(45), nullable=True)
    user_agent = Column(String(255), nullable=True)
    issued_at = Column(DateTime(timezone=True), nullable=False)
    access_expires_at = Column(DateTime(timezone=True), nullable=False, index=True)
    refresh_expires_at = Column(DateTime(timezone=True), nullable=False)
    revoked_at = Column(DateTime(timezone=True), nullable=True)


class SystemQuota(Base):
    """System Quotas configuration for global storage limits."""
    __tablename__ = "system_quotas"
    __table_args__ = {"schema": "system"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    max_slide_mb = Column(Integer, nullable=False, default=50)
    max_video_mb = Column(Integer, nullable=False, default=500)
    max_submission_mb = Column(Integer, nullable=False, default=25)
    max_course_storage_gb = Column(Integer, nullable=False, default=10)
    warning_threshold_pct = Column(Integer, nullable=False, default=85)
    updated_by = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="SET NULL"), nullable=True)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))


class GatewayRateLimitPolicy(Base):
    """Persisted gateway policy; runtime application is reported separately."""

    __tablename__ = "gateway_rate_limit_policies"
    __table_args__ = {"schema": "system"}

    id = Column(Integer, primary_key=True, default=1)
    standard_rpm = Column(Integer, nullable=False, default=120)
    exam_rpm = Column(Integer, nullable=False, default=300)
    # Legacy compatibility column; API no longer exposes IP/account blocking.
    ip_block_duration_minutes = Column(Integer, nullable=False, default=5)
    exam_mode_enabled = Column(Boolean, nullable=False, default=False)
    updated_by = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="SET NULL"), nullable=True)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))


class SystemAuditLog(Base):
    """Append-only audit log for system administrator actions."""
    __tablename__ = "system_audit_logs"
    __table_args__ = {"schema": "system"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    actor_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="SET NULL"), nullable=True)
    actor_email = Column(String(150), nullable=True)
    action = Column(String(100), nullable=False, index=True)
    module = Column(String(50), nullable=False, index=True)
    severity = Column(String(20), nullable=False, default="INFO")
    ip_address = Column(String(45), nullable=True)
    user_agent = Column(String(255), nullable=True)
    details = Column(JSONB, nullable=True, default=dict)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc), index=True)


class OutboxEvent(Base):
    """Transactional Outbox table ensuring at-least-once message delivery."""
    __tablename__ = "outbox_events"
    __table_args__ = {"schema": "system"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    event_type = Column(String(100), nullable=False, index=True)
    aggregate_type = Column(String(50), nullable=False)
    aggregate_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    payload = Column(JSONB, nullable=False)
    dedupe_key = Column(String(200), nullable=True)
    status = Column(String(30), nullable=False, default="PENDING", index=True)
    retry_count = Column(Integer, nullable=False, default=0)
    next_retry_at = Column(DateTime(timezone=True), nullable=True)
    last_error = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    processed_at = Column(DateTime(timezone=True), nullable=True)


class UserNotification(Base):
    """Recipient-scoped in-app notification persisted from domain events."""
    __tablename__ = "user_notifications"
    __table_args__ = {"schema": "system"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    recipient_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=False, index=True)
    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="SET NULL"), nullable=True)
    source_event_id = Column(UUID(as_uuid=True), ForeignKey("system.outbox_events.id", ondelete="SET NULL"), nullable=True)
    event_type = Column(String(100), nullable=False)
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=False, default="")
    target_type = Column(String(80), nullable=True)
    target_id = Column(UUID(as_uuid=True), nullable=True)
    target_url = Column(Text, nullable=True)
    dedupe_key = Column(String(200), nullable=False)
    payload = Column(JSONB, nullable=False, default=dict)
    occurred_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    read_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))


class DeadLetterQueue(Base):
    """Dead-Letter Queue storing failed events for manual or automatic retry."""
    __tablename__ = "dead_letter_queue"
    __table_args__ = {"schema": "system"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    outbox_event_id = Column(UUID(as_uuid=True), ForeignKey("system.outbox_events.id", ondelete="CASCADE"), nullable=True)
    event_type = Column(String(100), nullable=False, index=True)
    payload = Column(JSONB, nullable=False)
    error_message = Column(Text, nullable=False)
    stack_trace = Column(Text, nullable=True)
    retry_attempts = Column(Integer, nullable=False, default=3)
    status = Column(String(30), nullable=False, default="DEAD_LETTER", index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    resolved_at = Column(DateTime(timezone=True), nullable=True)


class BackupHistory(Base):
    """Record of manual and scheduled academic data backups."""
    __tablename__ = "backup_history"
    __table_args__ = {"schema": "system"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    backup_name = Column(String(200), nullable=False)
    file_size_bytes = Column(BigInteger, nullable=False, default=0)
    storage_path = Column(String(500), nullable=True)
    created_by = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    status = Column(String(30), nullable=False, default="COMPLETED")
