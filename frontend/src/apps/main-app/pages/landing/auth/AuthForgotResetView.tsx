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

import React, { useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Mail } from "lucide-react";
import { authService } from "../../../../../services/authService";
import { ApiError } from "../../../../../services/httpClient";
import { showToast } from "../../../components/Toast";

interface AuthForgotResetViewProps {
  mode: "forgot" | "reset";
  sharedEmail: string;
  onSharedEmailChange: (val: string) => void;
  initialToken?: string;
  onBackToLogin: (msg?: string) => void;
  onSwitchToReset: () => void;
}

export const AuthForgotResetView: React.FC<AuthForgotResetViewProps> = ({
  mode,
  sharedEmail,
  onSharedEmailChange,
  initialToken = "",
  onBackToLogin,
  onSwitchToReset,
}) => {
  const [submittedForgot, setSubmittedForgot] = useState(false);
  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialToken) setToken(initialToken);
  }, [initialToken]);

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sharedEmail.trim();
    if (!cleaned || !cleaned.includes("@")) {
      setError("Vui lòng nhập địa chỉ email hợp lệ.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await authService.forgotPassword(cleaned);
      setSubmittedForgot(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể gửi yêu cầu lúc này. Vui lòng thử lại sau.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return setError("Thiếu mã xác thực đặt lại mật khẩu.");
    if (!newPassword || !confirmPassword) return setError("Vui lòng nhập đầy đủ mật khẩu mới và xác nhận mật khẩu.");
    if (newPassword.length < 8) return setError("Mật khẩu mới phải có ít nhất 8 ký tự.");
    if (newPassword !== confirmPassword) return setError("Mật khẩu xác nhận không trùng khớp.");

    setError(null);
    setLoading(true);
    try {
      await authService.resetPassword({
        token: token.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      showToast("success", "Đặt lại mật khẩu thành công! Vui lòng đăng nhập lại.");
      onBackToLogin("Đặt lại mật khẩu thành công! Vui lòng đăng nhập với mật khẩu mới.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể đặt lại mật khẩu. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  if (mode === "forgot") {
    if (submittedForgot) {
      return (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <p className="text-xs leading-relaxed text-slate-700">
            Nếu địa chỉ email <span className="font-semibold text-[#0c1733]">{sharedEmail}</span> tồn tại trong hệ thống, liên kết đặt lại mật khẩu (hiệu lực 15 phút) đã được gửi đến hộp thư của bạn.
          </p>
          <p className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
            Nếu không nhận được email hoặc cần hỗ trợ khẩn cấp, hãy liên hệ Quản trị viên học vụ để được cấp lại mật khẩu.
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onSwitchToReset}
              className="h-10 w-full rounded-[10px] bg-gradient-to-r from-[#0a52c4] to-[#1372dc] text-xs font-semibold text-white"
            >
              Đã có mã khôi phục? Nhập mã ngay
            </button>
            <button
              type="button"
              onClick={() => onBackToLogin()}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 text-xs font-semibold text-[#0a52c4] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Quay lại đăng nhập</span>
            </button>
          </div>
        </div>
      );
    }

    return (
      <form onSubmit={handleForgotSubmit} noValidate className="space-y-4 text-left">
        {error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-[#08306b]">Email đã đăng ký *</label>
          <input
            type="email"
            autoComplete="email"
            value={sharedEmail}
            onChange={(e) => {
              onSharedEmailChange(e.target.value);
              if (error) setError(null);
            }}
            placeholder="vd: sinhvien@adlas.edu.vn"
            className="h-12 w-full rounded-[11px] border-[1.5px] border-sky-200 bg-white/95 px-4 text-[15px] text-[#0c1733] outline-none focus:border-[#0a52c4]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-[11px] bg-gradient-to-r from-[#0a52c4] to-[#1372dc] text-[15px] font-semibold text-white shadow-md disabled:opacity-60"
        >
          <Mail className="h-4 w-4" />
          <span>{loading ? "Đang gửi..." : "Gửi liên kết đặt lại mật khẩu"}</span>
        </button>
        <div className="flex items-center justify-between pt-1 text-sm">
          <button type="button" onClick={() => onBackToLogin()} className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-[#08306b]">
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại đăng nhập</span>
          </button>
          <button type="button" onClick={onSwitchToReset} className="font-semibold text-[#0a52c4] hover:underline">
            Đã có mã khôi phục?
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleResetSubmit} noValidate className="space-y-4 text-left">
      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <div>
        <label className="mb-1.5 block text-sm font-semibold text-[#08306b]">Mã đặt lại mật khẩu *</label>
        <input
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Dán mã token nhận được từ email"
          className="h-12 w-full rounded-[11px] border-[1.5px] border-sky-200 bg-white/95 px-4 font-mono text-[15px] text-[#0c1733] outline-none focus:border-[#0a52c4]"
        />
      </div>
      <div>
        <label htmlFor="reset-new-password" className="mb-1.5 block text-sm font-semibold text-[#08306b]">Mật khẩu mới *</label>
        <div className="relative flex items-center">
          <input
            id="reset-new-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Tối thiểu 8 ký tự"
            className="h-12 w-full rounded-[11px] border-[1.5px] border-sky-200 bg-white/95 pl-4 pr-11 text-[15px] text-[#0c1733] outline-none focus:border-[#0a52c4]"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            className="absolute right-3 text-slate-500 hover:text-[#08306b]"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>
      <div>
        <label htmlFor="reset-confirm-password" className="mb-1.5 block text-sm font-semibold text-[#08306b]">Xác nhận mật khẩu mới *</label>
        <input
          id="reset-confirm-password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Nhập lại mật khẩu mới"
          className="h-12 w-full rounded-[11px] border-[1.5px] border-sky-200 bg-white/95 px-4 text-[15px] text-[#0c1733] outline-none focus:border-[#0a52c4]"
        />
      </div>
      <button
        type="submit"
        disabled={loading}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-[11px] bg-gradient-to-r from-[#0a52c4] to-[#1372dc] text-[15px] font-semibold text-white shadow-md disabled:opacity-60"
      >
        <KeyRound className="h-4 w-4" />
        <span>{loading ? "Đang lưu..." : "Lưu mật khẩu mới"}</span>
      </button>
      <div className="pt-1 text-center">
        <button type="button" onClick={() => onBackToLogin()} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#08306b]">
          <ArrowLeft className="h-4 w-4" />
          <span>Quay lại đăng nhập</span>
        </button>
      </div>
    </form>
  );
};
