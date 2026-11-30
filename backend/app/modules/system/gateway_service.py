# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

import ipaddress
import logging
import uuid
from datetime import datetime, timezone
from typing import Dict, List, Optional
import httpx
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.modules.system.gateway_schemas import (
    AddIpWhitelistRequest,
    GatewayMetricsResponse,
    IpWhitelistEntry,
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
    _current_rate_limits: RateLimitConfig = RateLimitConfig(
        standard_rpm=120,
        exam_rpm=300,
        ip_block_duration_minutes=5,
        exam_mode_enabled=False,
    )

    _ip_whitelist: Dict[uuid.UUID, IpWhitelistEntry] = {}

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
        return GatewayMetricsResponse(
            status="ONLINE" if is_live else "DEGRADED",
            telemetry_source=source,
            total_rps=None,
            average_latency_ms=None,
            success_rate_pct=None,
            p95_latency_ms=None,
            p99_latency_ms=None,
            active_connections=kong_telemetry.connections_active if is_live else None,
            timestamp=datetime.utcnow(),
            kong_telemetry=kong_telemetry,
        )

    async def get_modules_health(self) -> List[ServiceModuleHealth]:
        """
        Probe health status across all modular business subsystems.
        """
        # Business modules share one process; per-module traffic telemetry is not instrumented.
        return [ServiceModuleHealth(
            module_id="application-api",
            name="ADLAS API (modular monolith)",
            route_prefix="/api/v1",
            status="UNKNOWN",
        )]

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
            detail="Per-module restart is unavailable because modules share the API process.",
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
            return self._current_rate_limits
        return RateLimitConfig.model_validate(policy, from_attributes=True)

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
                detail="Rate limit value must be between 10 and 10,000 req/min (Rule E-GATEWAY-02).",
            )

        # Rule BR-GATEWAY-01: Exam room rate limit must be at least 300 req/min
        if payload.exam_rpm < 300:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Exam room rate limit must be at least 300 req/min to guarantee uninterrupted autosave (Rule BR-GATEWAY-01).",
            )

        if not (10 <= payload.exam_rpm <= 10000):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Exam rate limit must be between 300 and 10,000 req/min (Rule E-GATEWAY-02).",
            )

        if payload.ip_block_duration_minutes not in [1, 5, 15]:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Block duration must be 1, 5, or 15 minutes.",
            )

        policy = await self.db.get(GatewayRateLimitPolicy, 1)
        if policy is None:
            policy = GatewayRateLimitPolicy(id=1)
            self.db.add(policy)
        policy.standard_rpm = payload.standard_rpm
        policy.exam_rpm = payload.exam_rpm
        policy.ip_block_duration_minutes = payload.ip_block_duration_minutes
        policy.exam_mode_enabled = bool(payload.exam_mode_enabled)
        policy.updated_by = actor.id
        policy.updated_at = datetime.now(timezone.utc)
        self._current_rate_limits = RateLimitConfig(
            standard_rpm=payload.standard_rpm,
            exam_rpm=payload.exam_rpm,
            ip_block_duration_minutes=payload.ip_block_duration_minutes,
            exam_mode_enabled=bool(payload.exam_mode_enabled),
            updated_at=datetime.utcnow(),
        )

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
                "ip_block_duration_minutes": payload.ip_block_duration_minutes,
                "exam_mode_enabled": payload.exam_mode_enabled,
            },
            ip_address=ip_address,
            user_agent=user_agent,
        )
        self.db.add(audit)
        await self.db.commit()

        return await self.get_rate_limits()

    async def list_ip_whitelist(self) -> List[IpWhitelistEntry]:
        """List all exam room CIDR whitelists."""
        return list(self._ip_whitelist.values())

    async def add_ip_whitelist(
        self,
        payload: AddIpWhitelistRequest,
        actor: User,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> IpWhitelistEntry:
        """
        Register a new CIDR block for exam room security (BR-SYS-04).
        Validates CIDR using standard ipaddress library (Rule E-SYS-02).
        """
        clean_cidr = payload.cidr.strip()
        try:
            # Validate CIDR format
            network = ipaddress.ip_network(clean_cidr, strict=False)
            normalized_cidr = str(network)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid CIDR address format '{clean_cidr}' (Rule E-SYS-02).",
            )

        entry_id = uuid.uuid4()
        entry = IpWhitelistEntry(
            id=entry_id,
            cidr=normalized_cidr,
            description=payload.description.strip(),
            created_at=datetime.utcnow(),
            created_by=actor.email,
            is_active=True,
        )
        self._ip_whitelist[entry_id] = entry

        # Audit trail
        audit = SystemAuditLog(
            actor_id=actor.id,
            actor_email=actor.email,
            action="ADD_IP_WHITELIST",
            module="gateway",
            severity="WARNING",
            details={"cidr": normalized_cidr, "description": entry.description},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        self.db.add(audit)
        await self.db.commit()

        return entry

    async def delete_ip_whitelist(
        self,
        entry_id: uuid.UUID,
        actor: User,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> None:
        """Remove a CIDR block from the exam whitelist."""
        if entry_id not in self._ip_whitelist:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="IP whitelist entry not found.",
            )

        removed = self._ip_whitelist.pop(entry_id)

        # Audit trail
        audit = SystemAuditLog(
            actor_id=actor.id,
            actor_email=actor.email,
            action="DELETE_IP_WHITELIST",
            module="gateway",
            severity="WARNING",
            details={"cidr": removed.cidr, "description": removed.description},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        self.db.add(audit)
        await self.db.commit()
