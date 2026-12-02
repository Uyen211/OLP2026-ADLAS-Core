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

import React, { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, Eye, EyeOff, Lock, LogIn } from "lucide-react";
import { authService } from "../../../../services/authService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import type { LandingTarget } from "../../../../types/auth";
import { AuthShell } from "../../../../components/layouts";
import { Button, Input } from "../../../../components/ui";
import { CountdownTimer } from "../../components/CountdownTimer";
import { showToast } from "../../components/Toast";

export function resolveLandingPath(landing: LandingTarget): string {
  if (landing === "ADMIN_CONSOLE") return "/admin/identity";
  if (landing === "TEACHING") return "/courses?filter=teaching";
  return "/courses?filter=learning";
}

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { setSession } = useAuthStore();

  const locationState = (location.state as { registeredEmail?: string; message?: string } | null) ?? null;

  const identifierRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);

  const [identifier, setIdentifier] = useState(locationState?.registeredEmail ?? "");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<{
    identifier?: string;
    password?: string;
  }>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [lockSeconds, setLockSeconds] = useState<number>(0);

  const isLocked = lockSeconds > 0;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isLocked || loading) return;

    const nextErrors: { identifier?: string; password?: string } = {};
    if (!identifier.trim()) {
      nextErrors.identifier = "Vui lòng không để trống trường này.";
    }
    if (!password) {
      nextErrors.password = "Vui lòng không để trống trường này.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setBannerError(null);
      if (nextErrors.identifier) {
        identifierRef.current?.focus();
      } else if (nextErrors.password) {
        passwordRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    setBannerError(null);
    setLoading(true);

    try {
      const response = await authService.login({
        identifier: identifier.trim(),
        password,
        remember_me: rememberMe,
      });

      if (response.access_token && response.refresh_token && response.user) {
        setSession({
          access_token: response.access_token,
          refresh_token: response.refresh_token,
          token_type: response.token_type,
          expires_in: response.expires_in,
          user: response.user,
        });
        showToast("success", "Đăng nhập thành công!");
        const params = new URLSearchParams(window.location.search);
        const redirectTarget = params.get("redirect");
        const isSafeRedirect =
          redirectTarget &&
          redirectTarget.startsWith("/") &&
          !redirectTarget.startsWith("//") &&
          !redirectTarget.startsWith("/login") &&
          !redirectTarget.startsWith("/register") &&
          !(response.user.landing === "ADMIN_CONSOLE" && redirectTarget === "/courses");
        const targetPath = isSafeRedirect
          ? redirectTarget
          : resolveLandingPath(response.user.landing);
        setLoading(false);
        navigate(targetPath, { replace: true });
        return;
      }
    } catch (err) {
      setLoading(false);
      if (err instanceof ApiError) {
        if (err.code === "E-6") {
          setLockSeconds(err.retryAfterSeconds ?? 900);
          setBannerError(err.message);
          setPassword("");
        } else if (err.code === "E-5") {
          const attemptsNote =
            typeof err.remainingAttempts === "number"
              ? ` Bạn còn ${err.remainingAttempts} lần thử.`
              : "";
          setBannerError(`${err.message}${attemptsNote}`);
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
    <AuthShell
      title="Đăng nhập ADLAS"
      subtitle="Sử dụng email trường hoặc MSSV / Mã giảng viên để tiếp tục"
      footer={
        <span>
          Chưa có tài khoản?{" "}
          <Link to="/register" className="font-semibold text-[#2A6E94] hover:text-[#0F2236] underline">
            Đăng ký tài khoản mới
          </Link>
        </span>
      }
    >
      {locationState?.message && !bannerError && (
        <div
          role="status"
          className="rounded-[10px] border border-[rgba(21,128,61,0.3)] bg-[#ECFDF5] px-4 py-3 text-sm font-medium text-[#15803D]"
        >
          {locationState.message}
        </div>
      )}

      {bannerError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[10px] border border-[rgba(185,28,28,0.3)] bg-[#FEF2F2] px-4 py-3 text-[#B91C1C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="text-sm leading-snug">
            <p className="font-medium">{bannerError}</p>
            {isLocked && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mở khóa sau:</span>
                <CountdownTimer
                  initialSeconds={lockSeconds}
                  onExpire={() => {
                    setLockSeconds(0);
                    setBannerError(null);
                  }}
                  className="font-mono text-xs font-semibold tabular-nums"
                />
              </p>
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          ref={identifierRef}
          label="Email hoặc MSSV / Mã giảng viên"
          required
          type="text"
          autoComplete="username"
          disabled={isLocked || loading}
          value={identifier}
          onChange={(e) => {
            setIdentifier(e.target.value);
            if (fieldErrors.identifier) {
              setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
            }
          }}
          placeholder="vd: gv001@adlas.edu.vn hoặc SV2026001"
          error={fieldErrors.identifier}
        />

        <Input
          ref={passwordRef}
          label="Mật khẩu"
          required
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          disabled={isLocked || loading}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (fieldErrors.password) {
              setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }
          }}
          placeholder="Nhập mật khẩu của bạn"
          error={fieldErrors.password}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="p-1.5 rounded-md text-[#4A5F75] hover:text-[#0F2236]"
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          }
        />

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <label className="inline-flex items-center gap-2 text-xs text-[#2B4257] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-[rgba(15,34,54,0.3)] text-[#0F2236] focus:ring-[#7FBBDD]"
            />
            <span>Ghi nhớ đăng nhập 7 ngày</span>
          </label>
          <Link
            to="/forgot-password"
            className="text-xs font-semibold text-[#2A6E94] hover:text-[#0F2236]"
          >
            Quên mật khẩu?
          </Link>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          disabled={isLocked}
          leftIcon={<LogIn className="w-4 h-4" />}
          className="w-full mt-2"
        >
          Đăng nhập
        </Button>
      </form>
    </AuthShell>
  );
};
