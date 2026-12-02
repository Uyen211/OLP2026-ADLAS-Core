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

export type LandingTarget = "ADMIN_CONSOLE" | "TEACHING" | "LEARNING";

export interface CourseRoleClaim {
  course_id: string;
  role: string;
  course_code?: string | null;
  course_name?: string | null;
}

export interface MeResponse {
  id: string;
  email: string;
  user_code?: string | null;
  full_name: string;
  avatar_url?: string | null;
  system_role: string;
  mfa_enabled: boolean;
  course_roles: CourseRoleClaim[];
  landing: LandingTarget;
}

export interface LoginRequest {
  identifier: string;
  password: string;
  remember_me: boolean;
}

export interface LoginResponse {
  requires_mfa?: boolean;
  access_token?: string | null;
  refresh_token?: string | null;
  token_type: string;
  expires_in: number;
  user?: MeResponse | null;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: MeResponse;
}

export interface ForgotPasswordResponse {
  message: string;
}

export interface ResetPasswordRequest {
  token: string;
  new_password: string;
  confirm_password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  full_name: string;
  user_code?: string;
  role?: "STUDENT" | "INSTRUCTOR";
}

export interface RegisterResponse {
  id: string;
  email: string;
  full_name: string;
  role: string;
  status: string;
  created_at: string;
}
