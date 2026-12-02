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

from typing import List
import ipaddress
from fastapi import APIRouter, Depends, Request, status, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from app.core.database import get_db
from app.modules.system.gateway_schemas import (
    GatewayMetricsResponse,
    ModuleRestartResponse,
    RateLimitConfig,
    RateLimitUpdateRequest,
    ServiceModuleHealth,
)
from app.modules.system.gateway_service import GatewayAdminService
from app.modules.system.models import User
from app.modules.system.router import get_current_admin

router = APIRouter(prefix="/api/v1/system/gateway", tags=["Platform Admin - Gateway & Traffic"])



@router.get("/metrics", response_model=GatewayMetricsResponse)
async def get_gateway_metrics(
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Get real-time gateway performance metrics and latency telemetry."""
    service = GatewayAdminService(db)
    return await service.get_metrics()


@router.get("/health", response_model=List[ServiceModuleHealth])
async def get_modules_health(
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Probe health status and load across all 5 modular business subsystems."""
    service = GatewayAdminService(db)
    return await service.get_modules_health()


@router.post("/modules/{module_id}/restart", response_model=ModuleRestartResponse)
async def restart_service_module(
    module_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Trigger emergency restart for a degrading or stalled module (AC-03)."""
    service = GatewayAdminService(db)
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    return await service.restart_module(
        module_id=module_id,
        actor=admin,
        ip_address=client_ip,
        user_agent=user_agent,
    )


@router.get("/rate-limits", response_model=RateLimitConfig)
async def get_rate_limits(
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Retrieve current dynamic edge rate limiting policies."""
    service = GatewayAdminService(db)
    return await service.get_rate_limits()


@router.put("/rate-limits", response_model=RateLimitConfig)
async def update_rate_limits(
    payload: RateLimitUpdateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Update dynamic rate limits. Enforces Rule E-GATEWAY-02 and BR-GATEWAY-01."""
    service = GatewayAdminService(db)
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    return await service.update_rate_limits(
        payload=payload,
        actor=admin,
        ip_address=client_ip,
        user_agent=user_agent,
    )


@router.get("/ip-whitelist")
async def get_ip_whitelist(db: AsyncSession = Depends(get_db), admin: User = Depends(get_current_admin)):
    """Return the declarative exam-room CIDR allow-list."""
    rows = (await db.execute(text(
        "SELECT cidr FROM system.gateway_ip_whitelist ORDER BY cidr"))).scalars().all()
    return {"items": list(rows)}


@router.post("/ip-whitelist", status_code=status.HTTP_201_CREATED)
async def add_ip_whitelist(payload: dict, db: AsyncSession = Depends(get_db), admin: User = Depends(get_current_admin)):
    """Validate and add a CIDR used by the gateway exam-room policy."""
    cidr = str(payload.get("cidr", "")).strip()
    try:
        network = str(ipaddress.ip_network(cidr, strict=False))
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail={"code": "E-SYS-02", "message": "Dải mạng CIDR IPv4/IPv6 không hợp lệ."},
        ) from exc
    await db.execute(text(
        "INSERT INTO system.gateway_ip_whitelist (cidr, updated_by) VALUES (:cidr, :user) ON CONFLICT (cidr) DO UPDATE SET updated_at=NOW(), updated_by=:user"),
        {"cidr": network, "user": admin.id})
    await db.commit()
    return {"cidr": network, "items": (await get_ip_whitelist(db, admin))["items"]}


@router.delete("/ip-whitelist/{cidr:path}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_ip_whitelist(cidr: str, db: AsyncSession = Depends(get_db), admin: User = Depends(get_current_admin)):
    await db.execute(text("DELETE FROM system.gateway_ip_whitelist WHERE cidr=:cidr"), {"cidr": cidr})
    await db.commit()
