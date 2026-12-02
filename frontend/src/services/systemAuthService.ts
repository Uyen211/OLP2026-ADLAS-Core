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
  PaginatedUsersResponse,
  RevokeSessionPayload,
  User,
  UserCreatePayload,
  UserSession,
  UserStatusUpdatePayload,
} from "../types/system";

export class SystemAuthService {
  static listUsers(params: {
    query?: string;
    role?: string;
    isActive?: boolean;
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedUsersResponse> {
    const queryParams = new URLSearchParams();
    if (params.query) queryParams.set("q", params.query);
    if (params.role) queryParams.set("role", params.role);
    if (params.isActive !== undefined) queryParams.set("is_active", String(params.isActive));
    if (params.page) queryParams.set("page", String(params.page));
    if (params.pageSize) queryParams.set("page_size", String(params.pageSize));

    return httpRequest<PaginatedUsersResponse>(
      `/system/auth/users?${queryParams.toString()}`
    );
  }

  static createUser(payload: UserCreatePayload): Promise<User> {
    return httpRequest<User>("/system/auth/users", {
      method: "POST",
      body: payload,
    });
  }

  static updateUserStatus(
    userId: string,
    payload: UserStatusUpdatePayload
  ): Promise<User> {
    return httpRequest<User>(`/system/auth/users/${encodeURIComponent(userId)}/status`, {
      method: "PUT",
      body: payload,
    });
  }

  static revokeSession(payload: RevokeSessionPayload): Promise<{
    status: string;
    message: string;
  }> {
    return httpRequest("/system/auth/revoke-session", {
      method: "POST",
      body: payload,
    });
  }

  static listActiveSessions(): Promise<UserSession[]> {
    return httpRequest<UserSession[]>("/system/auth/sessions");
  }
}
