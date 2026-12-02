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

from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field


class KongLiveTelemetry(BaseModel):
    is_live: bool = Field(False, description="Whether live Kong Admin API connection is active")
    server_version: Optional[str] = Field(None, description="Kong Gateway version")
    connections_active: int = Field(0, ge=0, description="Nginx active connections")
    connections_reading: int = Field(0, ge=0, description="Nginx reading connections")
    connections_writing: int = Field(0, ge=0, description="Nginx writing connections")
    connections_waiting: int = Field(0, ge=0, description="Nginx waiting connections")
    total_requests: int = Field(0, ge=0, description="Total handled requests")
    database_reachable: bool = Field(True, description="Kong database connection status")


class GatewayMetricsResponse(BaseModel):
    status: Literal["ONLINE", "DEGRADED", "OFFLINE"] = "DEGRADED"
    telemetry_source: Literal["KONG_LIVE", "UNAVAILABLE"] = "UNAVAILABLE"
    total_rps: Optional[float] = Field(None, ge=0, description="Unavailable unless collected from a metrics source")
    average_latency_ms: Optional[float] = Field(None, ge=0)
    success_rate_pct: Optional[float] = Field(None, ge=0, le=100)
    p95_latency_ms: Optional[float] = Field(None, ge=0)
    p99_latency_ms: Optional[float] = Field(None, ge=0)
    active_connections: Optional[int] = Field(None, ge=0)
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    kong_telemetry: Optional[KongLiveTelemetry] = None


class ServiceModuleHealth(BaseModel):
    module_id: str
    name: str
    route_prefix: str
    status: Literal["HEALTHY", "HIGH_LOAD", "UNREACHABLE", "UNKNOWN"]
    req_per_min: Optional[int] = None
    error_rate_pct: Optional[float] = None
    latency_ms: Optional[float] = None
    last_restart: Optional[datetime] = None
    source: Optional[str] = None
    measured_at: Optional[datetime] = None
    freshness_seconds: Optional[int] = None


class RateLimitConfig(BaseModel):
    standard_rpm: int = Field(120, ge=10, le=10000, description="Rate limit for regular students/teachers")
    exam_rpm: int = Field(300, ge=300, le=10000, description="Rate limit for exam room autosave (BR-GATEWAY-01)")
    exam_mode_enabled: bool = Field(False, description="Whether strict exam prioritization is active")
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class RateLimitUpdateRequest(BaseModel):
    standard_rpm: int = Field(..., description="Regular rate limit in requests per minute")
    exam_rpm: int = Field(..., description="Exam room rate limit in requests per minute")
    exam_mode_enabled: Optional[bool] = False


class ModuleRestartResponse(BaseModel):
    module_id: str
    status: str
    message: str
    restarted_at: datetime
