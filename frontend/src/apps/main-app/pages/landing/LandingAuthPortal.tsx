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
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, Eye, EyeOff, Lock, LogIn, Sparkles, X } from "lucide-react";
import { authService } from "../../../../services/authService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import type { LandingTarget } from "../../../../types/auth";
import { CountdownTimer } from "../../components/CountdownTimer";
import { showToast } from "../../components/Toast";

export function resolveLandingPath(landing: LandingTarget): string {
  if (landing === "ADMIN_CONSOLE") return "/admin/identity";
  if (landing === "TEACHING") return "/courses?filter=teaching";
  return "/courses?filter=learning";
}

interface LandingAuthPortalProps {
  open: boolean;
  onClose: () => void;
  initialIdentifier?: string;
  initialMessage?: string;
  redirectTarget?: string | null;
}

export const LandingAuthPortal: React.FC<LandingAuthPortalProps> = ({
  open,
  onClose,
  initialIdentifier = "",
  initialMessage,
  redirectTarget,
}) => {
  const navigate = useNavigate();
  const { setSession } = useAuthStore();
  const identifierRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);

  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ identifier?: string; password?: string }>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [lockSeconds, setLockSeconds] = useState(0);

  const isLocked = lockSeconds > 0;

  useEffect(() => {
    if (initialIdentifier) setIdentifier(initialIdentifier);
  }, [initialIdentifier]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => identifierRef.current?.focus(), 200);
    return () => window.clearTimeout(timer);
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked || loading) return;

    const nextErrors: { identifier?: string; password?: string } = {};
    if (!identifier.trim()) nextErrors.identifier = "Vui lòng không để trống trường này.";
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
    <section className="auth-portal" aria-label="Cổng xác thực tài khoản ADLAS" aria-hidden={!open}>
      <div className="book-page-card">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="inline-flex rounded-[10px] border border-[#bfdbfe] bg-[#eff6ff] p-0.5 text-xs font-semibold">
            <span className="rounded-[8px] bg-[#0a52c4] px-3 py-1 text-[#fffdf7] shadow-sm">
              Đăng nhập
            </span>
            <Link to="/register" className="rounded-[8px] px-3 py-1 text-[#1e3a8a] hover:bg-white/70">
              Đăng ký
            </Link>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-white/80 px-2.5 py-1 text-xs font-semibold text-[#0c1733] transition hover:bg-[#0c1733] hover:text-[#fffdf7]"
          >
            <X className="h-3.5 w-3.5" />
            <span>Đóng</span>
          </button>
        </div>

        <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400e]">
          <Sparkles className="h-3 w-3 text-[#d97706]" />
          <span>Trang sách tri thức · ADLAS</span>
        </div>
        <h2 className="text-[22px] font-bold leading-tight tracking-tight text-[#0c1733]">
          Chào mừng trở lại ADLAS
        </h2>
        <p className="mt-1 mb-4 text-[13px] text-slate-600">
          Đăng nhập bằng email trường hoặc MSSV / Mã giảng viên để tiếp tục lộ trình.
        </p>

        {initialMessage && !bannerError && (
          <div role="status" className="mb-3.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-800">
            {initialMessage}
          </div>
        )}

        {bannerError && (
          <div role="alert" className="mb-3.5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">{bannerError}</p>
              {isLocked && (
                <p className="mt-1 flex items-center gap-1">
                  <Lock className="h-3.5 w-3.5" />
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

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5 text-left">
          <div>
            <label htmlFor="landing-identifier" className="mb-1 block text-xs font-semibold text-[#08306b]">
              Email hoặc MSSV / Mã giảng viên
            </label>
            <input
              ref={identifierRef}
              id="landing-identifier"
              type="text"
              autoComplete="username"
              disabled={isLocked || loading}
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (fieldErrors.identifier) setFieldErrors((p) => ({ ...p, identifier: undefined }));
              }}
              placeholder="vd: gv001@adlas.edu.vn hoặc SV2026001"
              className={`h-[42px] w-full rounded-[10px] border-[1.5px] bg-white/95 px-3 text-sm text-[#0c1733] outline-none transition focus:border-[#0a52c4] focus:ring-2 focus:ring-[#38bdf8]/30 ${
                fieldErrors.identifier ? "border-red-500 bg-red-50" : "border-sky-200"
              }`}
            />
            {fieldErrors.identifier && <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.identifier}</p>}
          </div>

          <div>
            <label htmlFor="landing-password" className="mb-1 block text-xs font-semibold text-[#08306b]">
              Mật khẩu
            </label>
            <div className="relative flex items-center">
              <input
                ref={passwordRef}
                id="landing-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                disabled={isLocked || loading}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                }}
                placeholder="Nhập mật khẩu của bạn"
                className={`h-[42px] w-full rounded-[10px] border-[1.5px] bg-white/95 pl-3 pr-10 text-sm text-[#0c1733] outline-none transition focus:border-[#0a52c4] focus:ring-2 focus:ring-[#38bdf8]/30 ${
                  fieldErrors.password ? "border-red-500 bg-red-50" : "border-sky-200"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute right-2 grid h-7 w-7 place-items-center rounded text-slate-500 hover:bg-sky-50 hover:text-[#08306b]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.password && <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.password}</p>}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-700">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded accent-[#0a52c4]"
              />
              <span>Ghi nhớ đăng nhập 7 ngày</span>
            </label>
            <Link to="/forgot-password" className="font-semibold text-[#0a52c4] hover:underline">
              Quên mật khẩu?
            </Link>
          </div>

          <button
            type="submit"
            disabled={isLocked || loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-gradient-to-r from-[#0a52c4] to-[#1372dc] text-sm font-semibold text-white shadow-[0_8px_20px_rgba(10,82,196,0.32)] transition hover:-translate-y-0.5 hover:from-[#0847b8] hover:to-[#0a52c4] disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            <span>{loading ? "Đang xác thực..." : "Đăng nhập vào giảng đường"}</span>
          </button>
        </form>
      </div>
    </section>
  );
};
