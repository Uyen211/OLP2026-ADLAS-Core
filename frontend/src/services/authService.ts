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

import type {
  ForgotPasswordResponse,
  LoginRequest,
  LoginResponse,
  MeResponse,
  RegisterRequest,
  RegisterResponse,
  ResetPasswordRequest,
  TokenResponse,
} from "../types/auth";
import { httpRequest } from "./httpClient";

export const authService = {
  register(payload: RegisterRequest): Promise<RegisterResponse> {
    return httpRequest<RegisterResponse>("/auth/register", {
      method: "POST",
      body: payload,
      skipAuth: true,
      skipAuthRefresh: true,
    });
  },

  login(payload: LoginRequest): Promise<LoginResponse> {
    return httpRequest<LoginResponse>("/auth/login", {
      method: "POST",
      body: payload,
      skipAuth: true,
      skipAuthRefresh: true,
    });
  },

  refresh(refreshToken: string): Promise<TokenResponse> {
    return httpRequest<TokenResponse>("/auth/refresh", {
      method: "POST",
      body: { refresh_token: refreshToken },
      skipAuth: true,
      skipAuthRefresh: true,
    });
  },

  getMe(): Promise<MeResponse> {
    return httpRequest<MeResponse>("/auth/me", { method: "GET" });
  },

  updateProfile(payload: { full_name?: string; user_code?: string; avatar_url?: string }): Promise<MeResponse> {
    return httpRequest<MeResponse>("/auth/profile", {
      method: "PATCH",
      body: payload,
    });
  },

  logout(): Promise<void> {
    return httpRequest<void>("/auth/logout", {
      method: "POST",
      skipAuthRefresh: true,
    });
  },

  forgotPassword(email: string): Promise<ForgotPasswordResponse> {
    return httpRequest<ForgotPasswordResponse>("/auth/password/forgot", {
      method: "POST",
      body: { email },
      skipAuth: true,
      skipAuthRefresh: true,
    });
  },

  resetPassword(payload: ResetPasswordRequest): Promise<void> {
    return httpRequest<void>("/auth/password/reset", {
      method: "POST",
      body: payload,
      skipAuth: true,
      skipAuthRefresh: true,
    });
  },
};
