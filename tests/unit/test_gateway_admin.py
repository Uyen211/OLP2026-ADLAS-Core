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
import pytest
from unittest.mock import AsyncMock, MagicMock
from fastapi import HTTPException
from app.modules.system.gateway_schemas import (
    RateLimitUpdateRequest,
)
from app.modules.system.gateway_service import GatewayAdminService
from app.modules.system.models import User


@pytest.fixture
def mock_db_session():
    session = AsyncMock()
    session.add = MagicMock()
    session.commit = AsyncMock()
    return session


@pytest.fixture
def mock_admin_user():
    return User(
        id=uuid.UUID("00000000-0000-0000-0000-000000000001"),
        email="admin@adlas.edu.vn",
        user_code="SYSADMIN",
        full_name="Platform System Administrator",
        password_hash="system_managed",
        system_role="ADMIN",
        is_active=True,
    )


@pytest.mark.asyncio
async def test_gateway_metrics_schema_reports_unavailable_fields_when_kong_is_down(mock_db_session, monkeypatch):
    import httpx
    async def mock_get_error(*args, **kwargs):
        raise httpx.ConnectError("Kong unavailable")
    monkeypatch.setattr("httpx.AsyncClient.get", mock_get_error)
    service = GatewayAdminService(mock_db_session)
    metrics = await service.get_metrics()

    assert metrics.status == "DEGRADED"
    assert metrics.telemetry_source == "UNAVAILABLE"
    assert metrics.total_rps is None
    assert metrics.average_latency_ms is None
    assert metrics.success_rate_pct is None


@pytest.mark.asyncio
async def test_modules_health_probes(mock_db_session):
    service = GatewayAdminService(mock_db_session)
    modules = await service.get_modules_health()

    assert len(modules) == 5
    assert {item.module_id for item in modules} == {"course", "learning", "examination", "gradebook", "ai"}
    assert all(item.status == "UNKNOWN" and item.latency_ms is None for item in modules)


@pytest.mark.asyncio
async def test_module_restart_action(mock_db_session, mock_admin_user):
    service = GatewayAdminService(mock_db_session)
    with pytest.raises(HTTPException) as exc_info:
        await service.restart_module("assessment", mock_admin_user)
    assert exc_info.value.status_code == 409


@pytest.mark.asyncio
async def test_rate_limit_validation_out_of_range_e_gateway_02(mock_db_session, mock_admin_user):
    service = GatewayAdminService(mock_db_session)

    # Standard RPM too low (< 10)
    low_payload = RateLimitUpdateRequest(
        standard_rpm=5,
        exam_rpm=300,
    )
    with pytest.raises(HTTPException) as exc_info:
        await service.update_rate_limits(low_payload, mock_admin_user)
    assert exc_info.value.status_code == 422
    assert exc_info.value.detail["code"] == "E-GATEWAY-02"

    # Standard RPM too high (> 10000)
    high_payload = RateLimitUpdateRequest(
        standard_rpm=20000,
        exam_rpm=300,
    )
    with pytest.raises(HTTPException) as exc_info:
        await service.update_rate_limits(high_payload, mock_admin_user)
    assert exc_info.value.status_code == 422
    assert exc_info.value.detail["code"] == "E-GATEWAY-02"


@pytest.mark.asyncio
async def test_exam_rate_limit_protection_br_gateway_01(mock_db_session, mock_admin_user):
    service = GatewayAdminService(mock_db_session)

    # Exam RPM must be at least 300 (BR-GATEWAY-01)
    payload = RateLimitUpdateRequest(
        standard_rpm=100,
        exam_rpm=250,  # Below 300
    )
    with pytest.raises(HTTPException) as exc_info:
        await service.update_rate_limits(payload, mock_admin_user)
    assert exc_info.value.status_code == 422
    assert exc_info.value.detail["code"] == "BR-GATEWAY-01"


@pytest.mark.asyncio
async def test_gateway_metrics_kong_live_telemetry(mock_db_session, monkeypatch):
    service = GatewayAdminService(mock_db_session)

    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {
        "server": {
            "total_requests": 15420,
            "connections_active": 42,
            "connections_reading": 2,
            "connections_writing": 5,
            "connections_waiting": 35,
        },
        "database": {"reachable": True},
    }

    async def mock_get(*args, **kwargs):
        return mock_response

    monkeypatch.setattr("httpx.AsyncClient.get", mock_get)

    metrics = await service.get_metrics()
    assert metrics.status == "ONLINE"
    assert metrics.telemetry_source == "KONG_LIVE"
    assert metrics.kong_telemetry is not None
    assert metrics.kong_telemetry.is_live is True
    assert metrics.kong_telemetry.connections_active == 42
    assert metrics.kong_telemetry.total_requests == 15420
    assert metrics.kong_telemetry.database_reachable is True
    assert metrics.active_connections == 42


@pytest.mark.asyncio
async def test_gateway_metrics_fallback_resilient_on_kong_offline(mock_db_session, monkeypatch):
    import httpx
    service = GatewayAdminService(mock_db_session)

    async def mock_get_error(*args, **kwargs):
        raise httpx.ConnectError("Connection refused by target host")

    monkeypatch.setattr("httpx.AsyncClient.get", mock_get_error)

    metrics = await service.get_metrics()
    assert metrics.status == "DEGRADED"
    assert metrics.telemetry_source == "UNAVAILABLE"
    assert metrics.kong_telemetry is None
    assert metrics.total_rps is None
    assert metrics.active_connections is None
