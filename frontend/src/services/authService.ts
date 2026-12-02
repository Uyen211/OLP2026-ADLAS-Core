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
