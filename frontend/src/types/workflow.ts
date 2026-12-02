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

export interface OutboxEventItem {
  id: string;
  event_type: string;
  aggregate_type: string;
  aggregate_id: string;
  payload: Record<string, unknown>;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  retry_count: number;
  created_at: string;
  processed_at?: string | null;
}

export interface TaskQueueSummary {
  event_type: string;
  pending_count: number;
  processing_count: number;
  failed_count: number;
  retry_count: number;
  oldest_pending_at?: string | null;
  snapshot_at: string;
}

export interface DeadLetterItem {
  id: string;
  outbox_event_id?: string | null;
  event_type: string;
  payload: Record<string, unknown>;
  error_message: string;
  stack_trace?: string | null;
  retry_attempts: number;
  status: "DEAD_LETTER" | "RETRYING" | "RESOLVED";
  created_at: string;
  resolved_at?: string | null;
}

export interface CoreInfrastructureHealth {
  component_id: string;
  name: string;
  endpoint: string;
  status: "HEALTHY" | "DEGRADED" | "UNHEALTHY" | "UNKNOWN" | "STALE";
  latency_ms: number;
  details: Record<string, unknown>;
  last_heartbeat: string;
  last_success_at?: string | null;
  threshold_ms: number;
  stale_after_seconds: number;
}

export interface AuditLogItem {
  id: string;
  actor_id?: string | null;
  actor_email?: string | null;
  action: string;
  module: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  ip_address?: string | null;
  user_agent?: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface PaginatedAuditLogsResponse {
  items: AuditLogItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}
