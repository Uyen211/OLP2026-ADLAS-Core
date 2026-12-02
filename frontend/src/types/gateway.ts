// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    ADLAS Team (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

export interface KongLiveTelemetry {
  is_live: boolean;
  server_version?: string | null;
  connections_active: number;
  connections_reading: number;
  connections_writing: number;
  connections_waiting: number;
  total_requests: number;
  database_reachable: boolean;
}

export interface GatewayMetrics {
  status: "ONLINE" | "DEGRADED" | "OFFLINE";
  telemetry_source?: "KONG_LIVE" | "UNAVAILABLE";
  total_rps: number | null;
  average_latency_ms: number | null;
  success_rate_pct: number | null;
  p95_latency_ms: number | null;
  p99_latency_ms: number | null;
  active_connections: number | null;
  timestamp: string;
  kong_telemetry?: KongLiveTelemetry | null;
}

export interface ServiceModuleHealth {
  module_id: string;
  name: string;
  route_prefix: string;
  status: "HEALTHY" | "HIGH_LOAD" | "UNREACHABLE" | "UNKNOWN";
  req_per_min?: number | null;
  error_rate_pct?: number | null;
  latency_ms?: number | null;
  last_restart?: string | null;
}

export interface RateLimitConfig {
  standard_rpm: number;
  exam_rpm: number;
  ip_block_duration_minutes: number;
  exam_mode_enabled: boolean;
  updated_at: string;
}

export interface RateLimitUpdatePayload {
  standard_rpm: number;
  exam_rpm: number;
  ip_block_duration_minutes: number;
  exam_mode_enabled?: boolean;
}

export interface IpWhitelistEntry {
  id: string;
  cidr: string;
  description: string;
  created_at: string;
  created_by: string;
  is_active: boolean;
}

export interface AddIpWhitelistPayload {
  cidr: string;
  description: string;
}
