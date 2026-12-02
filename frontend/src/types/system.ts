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

export type SystemRole = "ADMIN" | "USER";

export interface User {
  id: string;
  email: string;
  user_code: string;
  full_name: string;
  system_role: SystemRole;
  is_active: boolean;
  avatar_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaginatedUsersResponse {
  items: User[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface UserCreatePayload {
  email: string;
  user_code: string;
  full_name: string;
  system_role: SystemRole;
  initial_password?: string;
}

export interface UserStatusUpdatePayload {
  is_active: boolean;
  reason?: string;
}

export interface UserSession {
  session_id: string;
  user_id: string;
  email: string;
  user_code: string;
  full_name: string;
  system_role: SystemRole;
  ip_address: string;
  user_agent: string;
  issued_at: string;
  expires_at: string;
  status: "ACTIVE" | "REVOKED";
}

export interface RevokeSessionPayload {
  session_id: string;
  user_id: string;
  reason: string;
}
