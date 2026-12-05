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

import React, { useMemo, useRef, useState } from "react";
import { AlertCircle, Check, Eye, EyeOff, UserPlus } from "lucide-react";
import { authService } from "../../../../../services/authService";
import { ApiError } from "../../../../../services/httpClient";
import { showToast } from "../../../components/Toast";

interface AuthRegisterFormProps {
  sharedEmail: string;
  onSharedEmailChange: (val: string) => void;
  onSuccessToLogin: (email: string, msg: string) => void;
}

export const AuthRegisterForm: React.FC<AuthRegisterFormProps> = ({
  sharedEmail,
  onSharedEmailChange,
  onSuccessToLogin,
}) => {
  const [role, setRole] = useState<"STUDENT" | "INSTRUCTOR">("STUDENT");
  const [fullName, setFullName] = useState("");
  const [userCode, setUserCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{
    fullName?: string;
    userCode?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
    general?: string;
  }>({});

  const passwordChecks = useMemo(
    () => [
      { ok: password.length >= 8, label: "Ít nhất 8 ký tự" },
      { ok: /[A-Z]/.test(password), label: "Ít nhất 1 chữ hoa" },
      { ok: /[a-z]/.test(password), label: "Ít nhất 1 chữ thường" },
      { ok: /[0-9]/.test(password), label: "Ít nhất 1 chữ số" },
    ],
    [password]
  );

  const fullNameRef = useRef<HTMLInputElement>(null);
  const userCodeRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  const validate = () => {
    const next: typeof errors = {};
    const name = fullName.trim();
    if (!name) next.fullName = "Vui lòng không để trống trường này.";
    else if (name.length < 3 || name.length > 50) next.fullName = "Họ và tên phải từ 3 đến 50 ký tự.";

    if (role === "STUDENT" && !userCode.trim()) next.userCode = "Sinh viên bắt buộc nhập MSSV.";

    const mail = sharedEmail.trim();
    if (!mail) next.email = "Vui lòng không để trống trường này.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) next.email = "Địa chỉ email không đúng định dạng chuẩn.";

    if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      next.password = "Mật khẩu chưa đáp ứng đủ 4 tiêu chí bảo mật.";
    }
    if (password !== confirmPassword) next.confirmPassword = "Mật khẩu xác nhận không khớp.";

    setErrors(next);
    if (next.fullName) fullNameRef.current?.focus();
    else if (next.userCode) userCodeRef.current?.focus();
    else if (next.email) emailRef.current?.focus();
    else if (next.password) passwordRef.current?.focus();
    else if (next.confirmPassword) confirmRef.current?.focus();
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || loading) return;

    setLoading(true);
    setErrors({});

    try {
      await authService.register({
        full_name: fullName.trim(),
        user_code: userCode.trim() || undefined,
        email: sharedEmail.trim(),
        password,
        role,
      });
      showToast("success", "Đăng ký tài khoản thành công!");
      const msg =
        role === "INSTRUCTOR"
          ? "Đăng ký thành công. Quyền Giảng viên cần Quản trị viên xác minh trước khi kích hoạt."
          : "Đăng ký tài khoản thành công! Vui lòng đăng nhập để tiếp tục.";
      onSuccessToLogin(sharedEmail.trim(), msg);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "E-AUTH-02" || err.code === "E-4" || err.message.toLowerCase().includes("email")) {
          setErrors({ email: "Email hoặc mã định danh này đã được sử dụng." });
        } else {
          setErrors({ general: err.message });
        }
      } else {
        setErrors({ general: "Đăng ký không thành công. Vui lòng thử lại." });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4 text-left">
      {errors.general && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errors.general}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Vai trò đăng ký">
        {(["STUDENT", "INSTRUCTOR"] as const).map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={role === r}
            onClick={() => setRole(r)}
            className={`h-11 rounded-[10px] border text-sm font-semibold transition ${
              role === r ? "border-[#0a52c4] bg-[#eff6ff] text-[#08306b]" : "border-sky-200 bg-white text-slate-600 hover:bg-sky-50"
            }`}
          >
            {r === "STUDENT" ? "Sinh viên" : "Giảng viên"}
          </button>
        ))}
      </div>

      {role === "INSTRUCTOR" && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          Tài khoản Giảng viên cần Quản trị viên xác minh hoặc gán quyền theo môn học.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="reg-fullname" className="mb-1.5 block text-sm font-semibold text-[#08306b]">Họ và tên *</label>
          <input
            id="reg-fullname"
            ref={fullNameRef}
            aria-invalid={Boolean(errors.fullName)}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nguyễn Văn An"
            className="h-12 w-full rounded-[11px] border-[1.5px] border-sky-200 bg-white/95 px-3.5 text-[15px] text-[#0c1733] outline-none focus:border-[#0a52c4]"
          />
          {errors.fullName && <p className="mt-1 text-xs text-red-700">{errors.fullName}</p>}
        </div>
        <div>
          <label htmlFor="reg-usercode" className="mb-1.5 block text-sm font-semibold text-[#08306b]">
            {role === "STUDENT" ? "MSSV *" : "Mã giảng viên (tùy chọn)"}
          </label>
          <input
            id="reg-usercode"
            ref={userCodeRef}
            aria-invalid={Boolean(errors.userCode)}
            value={userCode}
            onChange={(e) => setUserCode(e.target.value.toUpperCase())}
            placeholder={role === "STUDENT" ? "SV2026001" : "GV0012"}
            className="h-12 w-full rounded-[11px] border-[1.5px] border-sky-200 bg-white/95 px-3.5 font-mono text-[15px] uppercase text-[#0c1733] outline-none focus:border-[#0a52c4]"
          />
          {errors.userCode && <p className="mt-1 text-xs text-red-700">{errors.userCode}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="reg-email" className="mb-1.5 block text-sm font-semibold text-[#08306b]">Địa chỉ Email *</label>
        <input
          id="reg-email"
          ref={emailRef}
          aria-invalid={Boolean(errors.email)}
          type="email"
          autoComplete="email"
          value={sharedEmail}
          onChange={(e) => onSharedEmailChange(e.target.value)}
          placeholder="tenban@adlas.edu.vn"
          className="h-12 w-full rounded-[11px] border-[1.5px] border-sky-200 bg-white/95 px-4 text-[15px] text-[#0c1733] outline-none focus:border-[#0a52c4]"
        />
        {errors.email && <p className="mt-1 text-xs text-red-700">{errors.email}</p>}
      </div>

      <div>
        <label htmlFor="reg-password" className="mb-1.5 block text-sm font-semibold text-[#08306b]">Mật khẩu *</label>
        <div className="relative flex items-center">
          <input
            id="reg-password"
            ref={passwordRef}
            aria-invalid={Boolean(errors.password)}
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Tối thiểu 8 ký tự"
            className="h-12 w-full rounded-[11px] border-[1.5px] border-sky-200 bg-white/95 pl-4 pr-11 text-[15px] text-[#0c1733] outline-none focus:border-[#0a52c4]"
          />
          <button
            type="button"
            onClick={() => setShowPassword((p) => !p)}
            aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            className="absolute right-3 text-slate-500 hover:text-[#08306b]"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {password.length > 0 && (
          <ul className="mt-2 grid grid-cols-2 gap-1.5">
            {passwordChecks.map((item) => (
              <li key={item.label} className={`flex items-center gap-1.5 text-xs ${item.ok ? "font-semibold text-emerald-700" : "text-slate-500"}`}>
                <Check className={`h-3.5 w-3.5 ${item.ok ? "opacity-100" : "opacity-30"}`} />
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        )}
        {errors.password && <p className="mt-1 text-xs text-red-700">{errors.password}</p>}
      </div>

      <div>
        <label htmlFor="reg-confirm-password" className="mb-1.5 block text-sm font-semibold text-[#08306b]">Xác nhận mật khẩu *</label>
        <input
          id="reg-confirm-password"
          ref={confirmRef}
          aria-invalid={Boolean(errors.confirmPassword)}
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Nhập lại mật khẩu"
          className="h-12 w-full rounded-[11px] border-[1.5px] border-sky-200 bg-white/95 px-4 text-[15px] text-[#0c1733] outline-none focus:border-[#0a52c4]"
        />
        {errors.confirmPassword && <p className="mt-1 text-xs text-red-700">{errors.confirmPassword}</p>}
      </div>

      <button
        type="submit"
        disabled={loading}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-[11px] bg-gradient-to-r from-[#0a52c4] to-[#1372dc] text-[15px] font-semibold text-white shadow-md transition hover:-translate-y-0.5 disabled:opacity-60"
      >
        <UserPlus className="h-4 w-4" />
        <span>{loading ? "Đang tạo tài khoản..." : "Đăng ký tài khoản"}</span>
      </button>
    </form>
  );
};
