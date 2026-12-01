// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock, LogIn } from "lucide-react";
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
  const { setSession, setPendingMfaToken } = useAuthStore();

  const locationState =
    (location.state as { registeredEmail?: string; message?: string } | null) ?? null;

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
      nextErrors.identifier =
        "Hãy nhập email trường hoặc MSSV / Mã giảng viên để tiếp tục.";
    }
    if (!password) {
      nextErrors.password = "Hãy nhập mật khẩu của tài khoản này.";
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

      if (response.requires_mfa && response.mfa_token) {
        setPendingMfaToken(response.mfa_token);
        navigate("/mfa-verify");
        return;
      }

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
        if (
          redirectTarget &&
          redirectTarget.startsWith("/") &&
          !redirectTarget.startsWith("//")
        ) {
          navigate(redirectTarget, { replace: true });
        } else {
          navigate(resolveLandingPath(response.user.landing), { replace: true });
        }
      }
    } catch (err) {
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
        setBannerError(
          "Hệ thống chưa thể kết nối để đăng nhập lúc này. Bạn hãy thử lại sau giây lát."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Đăng nhập ADLAS"
      subtitle="Sử dụng email trường hoặc MSSV / Mã giảng viên để tiếp tục"
      footer={
        <span>
          Chưa có tài khoản?{" "}
          <Link
            to="/register"
            className="font-semibold text-sky-link hover:text-ink underline underline-offset-2 transition-colors"
          >
            Đăng ký tài khoản mới
          </Link>
        </span>
      }
    >
      {locationState?.message && !bannerError && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--status-success-border)] bg-semantic-success-bg px-4 py-3 text-sm font-medium text-semantic-success"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{locationState.message}</span>
        </div>
      )}

      {bannerError && (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-semantic-danger-bg px-4 py-3 text-semantic-danger"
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
          id="login-identifier"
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
          id="login-password"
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
              className="p-1.5 rounded-[var(--radius-sm)] text-ink-secondary hover:text-ink hover:bg-sky-whisper transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          }
        />

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <label className="inline-flex items-center gap-2 text-xs text-ink-secondary cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded-[var(--radius-sm)] border-[var(--border-strong)] accent-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
            />
            <span>Ghi nhớ đăng nhập 7 ngày</span>
          </label>
          <Link
            to="/forgot-password"
            className="text-xs font-semibold text-sky-link hover:text-ink transition-colors"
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
