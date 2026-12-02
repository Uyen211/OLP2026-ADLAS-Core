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

import { httpRequest } from "../core/api/httpClient";
import {
  CoreInfrastructureHealth,
  DeadLetterItem,
  OutboxEventItem,
  PaginatedAuditLogsResponse,
  TaskQueueSummary,
} from "../types/workflow";

export class WorkflowService {
  static getOutboxEvents(limit = 20): Promise<OutboxEventItem[]> {
    return httpRequest<OutboxEventItem[]>(`/system/events/outbox?limit=${limit}`);
  }

  static getActiveTasks(): Promise<TaskQueueSummary[]> {
    return httpRequest<TaskQueueSummary[]>("/system/tasks/active");
  }

  static getDlqEvents(): Promise<DeadLetterItem[]> {
    return httpRequest<DeadLetterItem[]>("/system/tasks/dlq");
  }

  static retryDlqEvent(dlqId: string): Promise<{
    dlq_id: string;
    status: string;
    message: string;
  }> {
    return httpRequest(`/system/tasks/dlq/${encodeURIComponent(dlqId)}/retry`, {
      method: "POST",
    });
  }

  static discardDlqEvent(dlqId: string): Promise<void> {
    return httpRequest<void>(`/system/tasks/dlq/${encodeURIComponent(dlqId)}/discard`, {
      method: "POST",
    });
  }

  static getInfrastructureHealth(): Promise<CoreInfrastructureHealth[]> {
    return httpRequest<CoreInfrastructureHealth[]>("/system/infrastructure/health");
  }

  static getAuditLogs(params: {
    module?: string;
    action?: string;
    severity?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedAuditLogsResponse> {
    const queryParams = new URLSearchParams();
    if (params.module) queryParams.set("module", params.module);
    if (params.action) queryParams.set("action", params.action);
    if (params.severity) queryParams.set("severity", params.severity);
    if (params.page) queryParams.set("page", String(params.page));
    if (params.pageSize) queryParams.set("page_size", String(params.pageSize));
    return httpRequest<PaginatedAuditLogsResponse>(
      `/system/audit-logs?${queryParams.toString()}`
    );
  }
}
