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

import logging
import uuid
import inspect
from datetime import datetime, timezone
from typing import Dict, List, Optional
import httpx
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from app.core.config import settings
from app.modules.system.gateway_schemas import (
    GatewayMetricsResponse,
    KongLiveTelemetry,
    ModuleRestartResponse,
    RateLimitConfig,
    RateLimitUpdateRequest,
    ServiceModuleHealth,
)
from app.modules.system.models import GatewayRateLimitPolicy, SystemAuditLog, User

logger = logging.getLogger(__name__)


class GatewayAdminService:
    """
    Administrative service for Kong API Gateway, edge rate limiting,
    service module telemetry, and exam room IP whitelisting.
    """

    # In-memory storage for declarative gateway state
    _modules_health: Dict[str, ServiceModuleHealth] = {}

    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_metrics(self) -> GatewayMetricsResponse:
        """
        Collect real-time gateway performance metrics.
        Attempts to query Kong Admin API directly; falls back seamlessly to
        resilient telemetry if Kong Admin API is unreachable.
        """
        kong_telemetry: Optional[KongLiveTelemetry] = None
        source = "UNAVAILABLE"

        # Attempt to probe Kong Admin API status endpoint
        try:
            async with httpx.AsyncClient(timeout=1.5) as client:
                res = await client.get(f"{settings.KONG_ADMIN_URL}/status")
                if res.status_code == 200:
                    data = res.json()
                    server = data.get("server", {})
                    database = data.get("database", {})

                    live_active = int(server.get("connections_active", 0))
                    live_reading = int(server.get("connections_reading", 0))
                    live_writing = int(server.get("connections_writing", 0))
                    live_waiting = int(server.get("connections_waiting", 0))
                    total_reqs = int(server.get("total_requests", 0))
                    db_reachable = bool(database.get("reachable", True))

                    kong_telemetry = KongLiveTelemetry(
                        is_live=True,
                        connections_active=live_active,
                        connections_reading=live_reading,
                        connections_writing=live_writing,
                        connections_waiting=live_waiting,
                        total_requests=total_reqs,
                        database_reachable=db_reachable,
                    )
                    source = "KONG_LIVE"
        except Exception as exc:
            logger.debug(f"Kong Admin API not reachable at {settings.KONG_ADMIN_URL}/status: {exc}")

        is_live = kong_telemetry is not None
        measured_at = datetime.now(timezone.utc)
        await self.db.execute(text("""INSERT INTO system.service_health_probes
            (component_id,name,endpoint,status,latency_ms,checked_at,last_success_at,threshold_ms,details)
            VALUES ('kong-gateway','Kong API Gateway',:endpoint,:status,:latency,:checked,:success,1500,
                    CAST(:details AS jsonb))
            ON CONFLICT (component_id) DO UPDATE SET status=EXCLUDED.status,
              latency_ms=EXCLUDED.latency_ms,checked_at=EXCLUDED.checked_at,
              last_success_at=EXCLUDED.last_success_at,details=EXCLUDED.details"""), {
            "endpoint": f"{settings.KONG_ADMIN_URL}/status",
            "status": "HEALTHY" if is_live else "UNHEALTHY",
            "latency": 0,
            "checked": measured_at,
            "success": measured_at if is_live else None,
            "details": '{"source":"KONG_ADMIN_STATUS"}',
        })
        await self.db.commit()
        return GatewayMetricsResponse(
            status="ONLINE" if is_live else "DEGRADED",
            telemetry_source=source,
            total_rps=None,
            average_latency_ms=None,
            success_rate_pct=None,
            p95_latency_ms=None,
            p99_latency_ms=None,
            active_connections=kong_telemetry.connections_active if is_live else None,
            timestamp=measured_at,
            kong_telemetry=kong_telemetry,
        )

    async def get_modules_health(self) -> List[ServiceModuleHealth]:
        """
        Probe health status across all modular business subsystems.
        """
        modules = (
            ("course", "Course & roster", "/api/v1/courses"),
            ("learning", "Learning materials", "/api/v1/learning"),
            ("examination", "Examination", "/api/v1/examination"),
            ("gradebook", "Gradebook & grading", "/api/v1/gradebook"),
            ("ai", "AI services", "/api/v1/ai"),
        )
        result = await self.db.execute(text("""SELECT component_id,status,latency_ms,checked_at,
            EXTRACT(EPOCH FROM (NOW()-checked_at))::INTEGER AS freshness_seconds
            FROM system.service_health_probes
            WHERE component_id IN ('course','learning','examination','gradebook','ai')"""))
        mapped = result.mappings()
        if inspect.isawaitable(mapped):
            mapped = await mapped
        all_rows = mapped.all()
        rows = await all_rows if inspect.isawaitable(all_rows) else all_rows
        by_id = {row["component_id"]: row for row in rows}
        return [ServiceModuleHealth(
            module_id=module_id, name=name, route_prefix=route_prefix,
            status=(by_id[module_id]["status"] if module_id in by_id and by_id[module_id]["status"] in {"HEALTHY", "DEGRADED"} else "UNKNOWN"),
            latency_ms=None if module_id not in by_id else by_id[module_id]["latency_ms"],
            source="system.service_health_probes" if module_id in by_id else "NOT_MEASURED",
            measured_at=None if module_id not in by_id else by_id[module_id]["checked_at"],
            freshness_seconds=None if module_id not in by_id else by_id[module_id]["freshness_seconds"],
        ) for module_id, name, route_prefix in modules]

    async def restart_module(
        self,
        module_id: str,
        actor: User,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> ModuleRestartResponse:
        """
        Emergency restart process for a specific backend service module (AC-03).
        """
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "E-GATEWAY-01",
                "message": "Không thể khởi động lại từng module đơn lẻ vì các module chạy chung tiến trình API.",
            },
        )

        # Audit trail (BR-SYS-03)
        audit = SystemAuditLog(
            actor_id=actor.id,
            actor_email=actor.email,
            action="MODULE_RESTART",
            module="gateway",
            severity="INFO",
            details={"module_id": module_id, "name": mod.name},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        self.db.add(audit)
        await self.db.commit()

        return ModuleRestartResponse(
            module_id=module_id,
            status="HEALTHY",
            message=f"Module '{mod.name}' has been successfully restarted.",
            restarted_at=mod.last_restart,
        )

    async def get_rate_limits(self) -> RateLimitConfig:
        """Get current dynamic rate limit configuration."""
        policy = await self.db.get(GatewayRateLimitPolicy, 1)
        if policy is None:
            return RateLimitConfig()
        return RateLimitConfig(
            standard_rpm=policy.standard_rpm,
            exam_rpm=policy.exam_rpm,
            exam_mode_enabled=policy.exam_mode_enabled,
            updated_at=policy.updated_at,
        )

    async def update_rate_limits(
        self,
        payload: RateLimitUpdateRequest,
        actor: User,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> RateLimitConfig:
        """
        Update global and exam rate limiting thresholds.
        Enforces Rule E-GATEWAY-02 and BR-GATEWAY-01.
        """
        # Rule E-GATEWAY-02: Rate limit range must be [10, 10000]
        if not (10 <= payload.standard_rpm <= 10000):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail={
                    "code": "E-GATEWAY-02",
                    "message": "Giới hạn lưu lượng chuẩn phải nằm trong khoảng 10 đến 10.000 lượt/phút.",
                },
            )

        # Rule BR-GATEWAY-01: Exam room rate limit must be at least 300 req/min
        if payload.exam_rpm < 300:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail={
                    "code": "BR-GATEWAY-01",
                    "message": "Giới hạn phòng thi phải đạt tối thiểu 300 lượt/phút để đảm bảo tự động lưu bài.",
                },
            )

        if not (10 <= payload.exam_rpm <= 10000):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail={
                    "code": "E-GATEWAY-02",
                    "message": "Giới hạn phòng thi phải nằm trong khoảng 300 đến 10.000 lượt/phút.",
                },
            )

        policy = await self.db.get(GatewayRateLimitPolicy, 1)
        if policy is None:
            policy = GatewayRateLimitPolicy(id=1)
            self.db.add(policy)
        policy.standard_rpm = payload.standard_rpm
        policy.exam_rpm = payload.exam_rpm
        policy.exam_mode_enabled = bool(payload.exam_mode_enabled)
        policy.updated_by = actor.id
        policy.updated_at = datetime.now(timezone.utc)
        # Audit trail (BR-SYS-03)
        audit = SystemAuditLog(
            actor_id=actor.id,
            actor_email=actor.email,
            action="UPDATE_RATE_LIMITS",
            module="gateway",
            severity="WARNING",
            details={
                "standard_rpm": payload.standard_rpm,
                "exam_rpm": payload.exam_rpm,
                "exam_mode_enabled": payload.exam_mode_enabled,
            },
            ip_address=ip_address,
            user_agent=user_agent,
        )
        self.db.add(audit)
        await self.db.commit()

        return await self.get_rate_limits()
