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

import asyncio
import json
import math
import os
import uuid
from datetime import datetime, timedelta, timezone
from typing import List, Optional
from urllib.parse import urlsplit, urlunsplit
import httpx
from fastapi import HTTPException
from sqlalchemy import desc, func, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.system.models import DeadLetterQueue, OutboxEvent, SystemAuditLog, User
from app.modules.system.workflow_schemas import (
    AuditLogResponse,
    CoreInfrastructureHealth,
    DeadLetterItem,
    DlqRetryResponse,
    OutboxEventItem,
    TaskQueueSummary,
    PaginatedAuditLogsResponse,
)


class WorkflowAdminService:
    """
    Administrative service for In-process Event Bus, Transactional Outbox,
    Dead-Letter Queue (DLQ), infrastructure health checks, and audit logging.
    """

    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_outbox_events(self, limit: int = 20) -> List[OutboxEventItem]:
        """Fetch latest transactional outbox events (Rule BR-SYS-08)."""
        query = select(OutboxEvent).order_by(desc(OutboxEvent.created_at)).limit(limit)
        result = await self.db.execute(query)
        rows = result.scalars().all()

        return [
            OutboxEventItem(
                id=r.id,
                event_type=r.event_type,
                aggregate_type=r.aggregate_type,
                aggregate_id=r.aggregate_id,
                # Admin monitoring needs event metadata, not learner artifacts or private grading payloads.
                payload={},
                status=r.status,  # type: ignore
                retry_count=r.retry_count,
                created_at=r.created_at,
                processed_at=r.processed_at,
            )
            for r in rows
        ]

    async def get_active_tasks(self) -> List[TaskQueueSummary]:
        """Summarize persisted outbox work by actual event type and database state."""
        now = datetime.now(timezone.utc)
        rows = (await self.db.execute(
            select(
                OutboxEvent.event_type,
                OutboxEvent.status,
                func.count().label("items"),
                func.coalesce(func.sum(OutboxEvent.retry_count), 0).label("retries"),
                func.min(OutboxEvent.created_at).label("oldest_pending_at"),
            )
            .where(OutboxEvent.status.in_(("PENDING", "PROCESSING", "FAILED")))
            .group_by(OutboxEvent.event_type, OutboxEvent.status)
            .order_by(OutboxEvent.event_type, OutboxEvent.status)
        )).all()
        grouped: dict[str, dict[str, int | datetime | None]] = {}
        for event_type, state, count, retries, oldest in rows:
            item = grouped.setdefault(event_type, {
                "pending_count": 0, "processing_count": 0, "failed_count": 0,
                "retry_count": 0, "oldest_pending_at": None,
            })
            if state == "PENDING":
                item["pending_count"] = int(item["pending_count"]) + int(count)
                current_oldest = item["oldest_pending_at"]
                item["oldest_pending_at"] = min(current_oldest, oldest) if current_oldest else oldest
            elif state == "PROCESSING":
                item["processing_count"] = int(item["processing_count"]) + int(count)
            elif state == "FAILED":
                item["failed_count"] = int(item["failed_count"]) + int(count)
            item["retry_count"] = int(item["retry_count"]) + int(retries)
        return [TaskQueueSummary(event_type=kind, snapshot_at=now, **values) for kind, values in grouped.items()]

    async def get_dlq_events(self) -> List[DeadLetterItem]:
        """Fetch dead-letter queue items that failed 3 retries (Rule BR-SYS-09)."""
        query = select(DeadLetterQueue).order_by(desc(DeadLetterQueue.created_at))
        result = await self.db.execute(query)
        rows = result.scalars().all()

        return [
            DeadLetterItem(
                id=r.id,
                outbox_event_id=r.outbox_event_id,
                event_type=r.event_type,
                payload={},
                error_message="Sự kiện đã vượt giới hạn retry; xem mã lỗi đã lưu trong outbox.",
                stack_trace=None,
                retry_attempts=r.retry_attempts,
                status=r.status,  # type: ignore
                created_at=r.created_at,
                resolved_at=r.resolved_at,
            )
            for r in rows
        ]

    async def retry_dlq_event(
        self,
        dlq_id: uuid.UUID,
        actor: User,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> DlqRetryResponse:
        """
        Manually re-dispatch a failed event from DLQ into the Event Bus.
        """
        now = datetime.utcnow()
        query = select(DeadLetterQueue).where(DeadLetterQueue.id == dlq_id)
        result = await self.db.execute(query)
        record = result.scalar_one_or_none()
        if record is None:
            raise HTTPException(status_code=404, detail="Không tìm thấy sự kiện lỗi cần thử lại.")
        if record.status == "RESOLVED":
            raise HTTPException(status_code=409, detail="Sự kiện DLQ này đã được xử lý.")
        event = await self.db.get(OutboxEvent, record.outbox_event_id) if record.outbox_event_id else None
        if event is None:
            raise HTTPException(status_code=409, detail="DLQ không còn liên kết tới outbox event để thử lại.")
        event.status = "PENDING"
        event.retry_count = 0
        event.next_retry_at = None
        event.last_error = None
        event.processed_at = None
        record.status = "RESOLVED"
        record.resolved_at = now

        audit = SystemAuditLog(
            actor_id=actor.id,
            actor_email=actor.email,
            action="RETRY_DLQ_EVENT",
            module="workflow",
            severity="WARNING",
            details={"dlq_id": str(dlq_id), "outbox_event_id": str(event.id), "outbox_status": "PENDING"},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        self.db.add(audit)
        await self.db.commit()

        return DlqRetryResponse(
            dlq_id=dlq_id,
            status="PENDING",
            message=f"Event '{event.id}' đã được đưa lại vào hàng đợi; trạng thái sẽ cập nhật sau khi worker xử lý.",
            resolved_at=now,
        )

    async def discard_dlq_event(
        self,
        dlq_id: uuid.UUID,
        actor: User,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> None:
        """Discard an unrecoverable dead letter event from the queue."""
        query = select(DeadLetterQueue).where(DeadLetterQueue.id == dlq_id)
        result = await self.db.execute(query)
        record = result.scalar_one_or_none()

        if record is None:
            raise HTTPException(status_code=404, detail="Không tìm thấy sự kiện DLQ cần đóng.")
        if record.status == "RESOLVED":
            raise HTTPException(status_code=409, detail="Sự kiện DLQ này đã được xử lý.")
        record.status = "RESOLVED"
        record.resolved_at = datetime.now(timezone.utc)

        audit = SystemAuditLog(
            actor_id=actor.id,
            actor_email=actor.email,
            action="DISCARD_DLQ_EVENT",
            module="workflow",
            severity="WARNING",
            details={"dlq_id": str(dlq_id), "status": "DISCARDED"},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        self.db.add(audit)
        await self.db.commit()

    async def get_core_infrastructure_health(self) -> List[CoreInfrastructureHealth]:
        """Probe configured runtime dependencies and persist each observed result."""
        now = datetime.now(timezone.utc)
        timeout_seconds = float(os.getenv("ADMIN_HEALTH_TIMEOUT_SECONDS", "2"))
        threshold_ms = int(os.getenv("ADMIN_HEALTH_SLOW_THRESHOLD_MS", "1000"))
        stale_after = int(os.getenv("ADMIN_HEALTH_STALE_AFTER_SECONDS", "120"))
        auth_url = os.getenv("SUPABASE_AUTH_HEALTH_URL", "http://auth:9999/health")
        kong_url = os.getenv("KONG_HEALTH_URL", "http://kong:8000/")
        from app.core.config import settings
        default_storage_url = f"{settings.MINIO_ENDPOINT.rstrip('/')}/minio/health/live"
        storage_url = os.getenv("OBJECT_STORAGE_HEALTH_URL", default_storage_url)
        backend_url = os.getenv("BACKEND_HEALTH_URL", "http://backend:8080/health")
        ai_url = os.getenv("AI_PROVIDER_HEALTH_URL", "https://generativelanguage.googleapis.com")
        ai_configured = any(os.getenv(name) for name in ("GEMINI_API_KEY", "GOOGLE_API_KEY", "OPENAI_API_KEY"))

        async def http_probe(component_id: str, name: str, endpoint: str, configured: bool = True):
            if not configured:
                return component_id, name, endpoint, "UNKNOWN", 0.0, {"reason": "provider_credentials_not_configured"}
            started = asyncio.get_running_loop().time()
            try:
                async with httpx.AsyncClient(timeout=timeout_seconds, follow_redirects=False) as client:
                    response = await client.get(endpoint)
                elapsed = (asyncio.get_running_loop().time() - started) * 1000
                if response.status_code >= 500:
                    status = "UNHEALTHY"
                elif elapsed > threshold_ms:
                    status = "DEGRADED"
                else:
                    status = "HEALTHY"
                return component_id, name, endpoint, status, elapsed, {"http_status": response.status_code, "timeout_seconds": timeout_seconds}
            except (httpx.HTTPError, OSError) as exc:
                elapsed = (asyncio.get_running_loop().time() - started) * 1000
                error_kind = "timeout" if isinstance(exc, httpx.TimeoutException) else "connection_error"
                return component_id, name, endpoint, "UNHEALTHY", elapsed, {"error": error_kind, "timeout_seconds": timeout_seconds}

        definitions = [
            http_probe("application-api", "ADLAS API", backend_url),
            http_probe("gotrue-auth", "GoTrue Auth", auth_url),
            http_probe("kong-gateway", "Kong API Gateway", kong_url),
            http_probe("object-storage", "S3-Compatible Storage", storage_url),
            http_probe("ai-provider", "Configured AI Provider", ai_url, configured=ai_configured),
        ]
        observations = await asyncio.gather(*definitions)
        db_started = asyncio.get_running_loop().time()
        try:
            await self.db.execute(select(1))
            db_elapsed = (asyncio.get_running_loop().time() - db_started) * 1000
            db_status = "DEGRADED" if db_elapsed > threshold_ms else "HEALTHY"
            db_details = {"query": "SELECT 1", "timeout_seconds": timeout_seconds}
        except Exception as exc:
            db_elapsed = (asyncio.get_running_loop().time() - db_started) * 1000
            db_status = "UNHEALTHY"
            db_details = {"error": type(exc).__name__, "timeout_seconds": timeout_seconds}
        observations.append(("postgres-db", "PostgreSQL", "database://current-connection", db_status, db_elapsed, db_details))

        results: list[CoreInfrastructureHealth] = []
        for component_id, name, endpoint, status, latency_ms, details in observations:
            safe_endpoint = urlunsplit((urlsplit(endpoint).scheme, urlsplit(endpoint).hostname or "", urlsplit(endpoint).path, "", ""))
            prior = (await self.db.execute(text(
                "SELECT last_success_at FROM system.service_health_probes WHERE component_id=:component_id"
            ), {"component_id": component_id})).scalar_one_or_none()
            success_at = now if status in ("HEALTHY", "DEGRADED") else prior
            await self.db.execute(text("""
                INSERT INTO system.service_health_probes
                    (component_id, name, endpoint, status, latency_ms, checked_at, last_success_at, threshold_ms, details)
                VALUES (:component_id, :name, :endpoint, :status, :latency_ms, :checked_at, :last_success_at, :threshold_ms, CAST(:details AS jsonb))
                ON CONFLICT (component_id) DO UPDATE SET
                    name=EXCLUDED.name, endpoint=EXCLUDED.endpoint, status=EXCLUDED.status,
                    latency_ms=EXCLUDED.latency_ms, checked_at=EXCLUDED.checked_at,
                    last_success_at=EXCLUDED.last_success_at, threshold_ms=EXCLUDED.threshold_ms, details=EXCLUDED.details
            """), {
                "component_id": component_id, "name": name, "endpoint": safe_endpoint,
                "status": status, "latency_ms": round(latency_ms, 2), "checked_at": now,
                "last_success_at": success_at, "threshold_ms": threshold_ms,
                "details": json.dumps(details),
            })
            results.append(CoreInfrastructureHealth(
                component_id=component_id, name=name, endpoint=safe_endpoint, status=status,
                latency_ms=round(latency_ms, 2), details=details, last_heartbeat=now,
                last_success_at=success_at, threshold_ms=threshold_ms, stale_after_seconds=stale_after,
            ))
        await self.db.flush()
        return results

    async def get_audit_logs(
        self,
        module: Optional[str] = None,
        action: Optional[str] = None,
        severity: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> PaginatedAuditLogsResponse:
        """
        Query immutable audit trail with filtering and pagination (Rule BR-SYS-11).
        """
        stmt = select(SystemAuditLog)

        if module:
            stmt = stmt.where(SystemAuditLog.module == module)
        if action:
            stmt = stmt.where(SystemAuditLog.action.ilike(f"%{action}%"))
        if severity:
            stmt = stmt.where(SystemAuditLog.severity == severity)

        # Count total
        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = (await self.db.execute(count_stmt)).scalar() or 0

        # Paginate
        stmt = stmt.order_by(desc(SystemAuditLog.created_at))
        stmt = stmt.offset((page - 1) * page_size).limit(page_size)

        rows = (await self.db.execute(stmt)).scalars().all()
        total_pages = math.ceil(total / page_size) if total > 0 else 1

        items = [
            AuditLogResponse(
                id=r.id,
                actor_id=r.actor_id,
                actor_email=r.actor_email,
                action=r.action,
                module=r.module,
                severity=r.severity,  # type: ignore
                ip_address=r.ip_address,
                user_agent=r.user_agent,
                details=r.details or {},
                created_at=r.created_at,
            )
            for r in rows
        ]

        return PaginatedAuditLogsResponse(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )
