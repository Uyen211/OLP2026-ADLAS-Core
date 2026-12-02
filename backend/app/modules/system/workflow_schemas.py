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
from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class OutboxEventItem(BaseModel):
    id: uuid.UUID
    event_type: str
    aggregate_type: str
    aggregate_id: uuid.UUID
    payload: Dict[str, Any]
    status: Literal["PENDING", "PROCESSING", "COMPLETED", "FAILED"]
    retry_count: int
    created_at: datetime
    processed_at: Optional[datetime] = None


class TaskQueueSummary(BaseModel):
    event_type: str
    pending_count: int = Field(ge=0)
    processing_count: int = Field(ge=0)
    failed_count: int = Field(ge=0)
    retry_count: int = Field(ge=0)
    oldest_pending_at: Optional[datetime] = None
    snapshot_at: datetime


class DeadLetterItem(BaseModel):
    id: uuid.UUID
    outbox_event_id: Optional[uuid.UUID] = None
    event_type: str
    payload: Dict[str, Any]
    error_message: str
    stack_trace: Optional[str] = None
    retry_attempts: int
    status: Literal["DEAD_LETTER", "RETRYING", "RESOLVED"]
    created_at: datetime
    resolved_at: Optional[datetime] = None


class DlqRetryResponse(BaseModel):
    dlq_id: uuid.UUID
    status: str
    message: str
    resolved_at: datetime


class CoreInfrastructureHealth(BaseModel):
    component_id: str
    name: str
    endpoint: str
    status: Literal["HEALTHY", "DEGRADED", "UNHEALTHY", "UNKNOWN"]
    latency_ms: float
    details: Dict[str, Any]
    last_heartbeat: datetime
    last_success_at: Optional[datetime] = None
    threshold_ms: int = Field(gt=0)
    stale_after_seconds: int = Field(gt=0)


class AuditLogResponse(BaseModel):
    id: uuid.UUID
    actor_id: Optional[uuid.UUID] = None
    actor_email: Optional[str] = None
    action: str
    module: str
    severity: Literal["INFO", "WARNING", "CRITICAL"]
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    details: Dict[str, Any]
    created_at: datetime


class PaginatedAuditLogsResponse(BaseModel):
    items: List[AuditLogResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
