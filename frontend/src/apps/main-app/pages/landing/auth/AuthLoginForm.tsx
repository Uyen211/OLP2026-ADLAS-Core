// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { authService } from "../../../../../services/authService";
import { ApiError } from "../../../../../services/httpClient";
import { useAuthStore } from "../../../../../stores/authStore";
import type { LandingTarget } from "../../../../../types/auth";
import { CountdownTimer } from "../../../components/CountdownTimer";
import { showToast } from "../../../components/Toast";

export function resolveLandingPath(landing: LandingTarget): string {
  if (landing === "ADMIN_CONSOLE") return "/admin/identity";
  if (landing === "TEACHING") return "/courses?filter=teaching";
  return "/courses?filter=learning";
}

interface AuthLoginFormProps {
  sharedEmail: string;
  onSharedEmailChange: (val: string) => void;
  statusMessage?: string | null;
  redirectTarget?: string | null;
  autoFocus?: boolean;
  onGoForgot: () => void;
}

export const AuthLoginForm: React.FC<AuthLoginFormProps> = ({
  sharedEmail,
  onSharedEmailChange,
  statusMessage,
  redirectTarget,
  autoFocus,
  onGoForgot,
}) => {
  const navigate = useNavigate();
  const { setSession } = useAuthStore();
  const identifierRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);

  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ identifier?: string; password?: string }>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [lockSeconds, setLockSeconds] = useState(0);

  const isLocked = lockSeconds > 0;

  useEffect(() => {
    if (autoFocus) {
      const t = window.setTimeout(() => identifierRef.current?.focus(), 180);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [autoFocus]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked || loading) return;

    const nextErrors: { identifier?: string; password?: string } = {};
    if (!sharedEmail.trim()) nextErrors.identifier = "Vui lòng không để trống trường này.";
    if (!password) nextErrors.password = "Vui lòng không để trống trường này.";
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setBannerError(null);
      if (nextErrors.identifier) identifierRef.current?.focus();
      else passwordRef.current?.focus();
      return;
    }

    setFieldErrors({});
    setBannerError(null);
    setLoading(true);

    try {
      const res = await authService.login({
        identifier: sharedEmail.trim(),
        password,
        remember_me: rememberMe,
      });
      if (res.access_token && res.refresh_token && res.user) {
        setSession({
          access_token: res.access_token,
          refresh_token: res.refresh_token,
          token_type: res.token_type,
          expires_in: res.expires_in,
          user: res.user,
        });
        showToast("success", "Đăng nhập thành công!");
        const isSafeRedirect =
          redirectTarget &&
          redirectTarget.startsWith("/") &&
          !redirectTarget.startsWith("//") &&
          !redirectTarget.startsWith("/login") &&
          !redirectTarget.startsWith("/register") &&
          !(res.user.landing === "ADMIN_CONSOLE" && redirectTarget === "/courses");
        setLoading(false);
        navigate(isSafeRedirect ? redirectTarget : resolveLandingPath(res.user.landing), { replace: true });
      }
    } catch (err) {
      setLoading(false);
      if (err instanceof ApiError) {
        if (err.code === "E-6") {
          setLockSeconds(err.retryAfterSeconds ?? 900);
          setBannerError(err.message);
          setPassword("");
        } else if (err.code === "E-5") {
          const note = typeof err.remainingAttempts === "number" ? ` Bạn còn ${err.remainingAttempts} lần thử.` : "";
          setBannerError(`${err.message}${note}`);
          setPassword("");
          passwordRef.current?.focus();
        } else {
          setBannerError(err.message);
        }
      } else {
        setBannerError("Đã xảy ra lỗi khi đăng nhập. Vui lòng thử lại.");
      }
    }
  };

  return (
    <div className="space-y-5 text-left">
      {statusMessage && !bannerError && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {statusMessage}
        </div>
      )}

      {bannerError && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">{bannerError}</p>
            {isLocked && (
              <p className="mt-1.5 flex items-center gap-1.5">
                <Lock className="h-4 w-4" />
                <span>Mở khóa sau:</span>
                <CountdownTimer
                  initialSeconds={lockSeconds}
                  onExpire={() => {
                    setLockSeconds(0);
                    setBannerError(null);
                  }}
                  className="font-mono font-bold tabular-nums"
                />
              </p>
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-[14px]">
        <div>
          <div className="relative flex items-center">
            <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#6B7280]" aria-hidden="true" />
            <input
              ref={identifierRef}
              id="spa-login-id"
              aria-label="Email hoặc mã sinh viên / mã giảng viên"
              type="text"
              autoComplete="username"
              disabled={isLocked || loading}
              value={sharedEmail}
              onChange={(e) => {
                onSharedEmailChange(e.target.value);
                if (fieldErrors.identifier) setFieldErrors((p) => ({ ...p, identifier: undefined }));
              }}
              placeholder="Email hoặc mã số (vd: sv2026@ahoc.edu.vn)"
              className={`h-[44px] w-full rounded-[12px] pl-10 pr-4 text-[14px] text-[#111827] placeholder:text-[#9CA3AF] outline-none transition border ${
                fieldErrors.identifier
                  ? "border-red-400 bg-red-50"
                  : "border-transparent bg-[#F3F4F6] focus:bg-white focus:border-[#7DD3FC] focus:ring-2 focus:ring-[#38BDF8]/20"
              }`}
            />
          </div>
          {fieldErrors.identifier && <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.identifier}</p>}
        </div>

        <div>
          <div className="relative flex items-center">
            <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#6B7280]" aria-hidden="true" />
            <input
              ref={passwordRef}
              id="spa-login-pw"
              aria-label="Mật khẩu"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              disabled={isLocked || loading}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
              }}
              placeholder="Mật khẩu"
              className={`h-[44px] w-full rounded-[12px] pl-10 pr-10 text-[14px] text-[#111827] placeholder:text-[#9CA3AF] outline-none transition border ${
                fieldErrors.password
                  ? "border-red-400 bg-red-50"
                  : "border-transparent bg-[#F3F4F6] focus:bg-white focus:border-[#7DD3FC] focus:ring-2 focus:ring-[#38BDF8]/20"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              className="absolute right-2.5 grid h-8 w-8 place-items-center rounded-lg text-[#6B7280] hover:text-[#111827]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {fieldErrors.password && <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.password}</p>}

          <div className="mt-2 flex items-center justify-between text-[12.5px] text-[#4B5563]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[#111318]"
              />
              <span>Ghi nhớ 7 ngày</span>
            </label>
            <button type="button" onClick={onGoForgot} className="font-medium text-[#4B5563] hover:text-[#111827] hover:underline">
              Quên mật khẩu?
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLocked || loading}
          className="flex h-[44px] w-full items-center justify-center rounded-[12px] bg-gradient-to-b from-[#2B303A] to-[#111318] text-[14px] font-medium text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
        >
          {loading ? "Đang xác thực..." : "Đăng nhập"}
        </button>
      </form>
    </div>
  );
};
