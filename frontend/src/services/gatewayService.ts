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
  AddIpWhitelistPayload,
  GatewayMetrics,
  IpWhitelistEntry,
  RateLimitConfig,
  RateLimitUpdatePayload,
  ServiceModuleHealth,
} from "../types/gateway";

export class GatewayService {
  static getMetrics(): Promise<GatewayMetrics> {
    return httpRequest<GatewayMetrics>("/system/gateway/metrics");
  }

  static getModulesHealth(): Promise<ServiceModuleHealth[]> {
    return httpRequest<ServiceModuleHealth[]>("/system/gateway/health");
  }

  static restartModule(moduleId: string): Promise<{
    module_id: string;
    status: string;
    message: string;
  }> {
    return httpRequest(`/system/gateway/modules/${encodeURIComponent(moduleId)}/restart`, {
      method: "POST",
    });
  }

  static getRateLimits(): Promise<RateLimitConfig> {
    return httpRequest<RateLimitConfig>("/system/gateway/rate-limits");
  }

  static updateRateLimits(payload: RateLimitUpdatePayload): Promise<RateLimitConfig> {
    return httpRequest<RateLimitConfig>("/system/gateway/rate-limits", {
      method: "PUT",
      body: payload,
    });
  }

  static async listIpWhitelist(): Promise<IpWhitelistEntry[]> {
    const res = await httpRequest<IpWhitelistEntry[] | { items: IpWhitelistEntry[] }>(
      "/system/gateway/ip-whitelist"
    );
    return Array.isArray(res) ? res : (res.items ?? []);
  }

  static addIpWhitelist(payload: AddIpWhitelistPayload): Promise<IpWhitelistEntry> {
    return httpRequest<IpWhitelistEntry>("/system/gateway/ip-whitelist", {
      method: "POST",
      body: payload,
    });
  }

  static deleteIpWhitelist(cidrOrId: string): Promise<void> {
    return httpRequest<void>(
      `/system/gateway/ip-whitelist/${encodeURIComponent(cidrOrId)}`,
      { method: "DELETE" }
    );
  }
}
