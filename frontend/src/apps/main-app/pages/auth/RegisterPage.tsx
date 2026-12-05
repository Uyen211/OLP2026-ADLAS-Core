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

import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, Check, Eye, EyeOff, UserPlus } from "lucide-react";
import { authService } from "../../../../services/authService";
import { ApiError } from "../../../../services/httpClient";
import { Button, Input } from "../../../../components/ui";
import { showToast } from "../../components/Toast";
import { ShinkaiAuthLayout } from "./ShinkaiAuthLayout";

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();

  const [role, setRole] = useState<"STUDENT" | "INSTRUCTOR">("STUDENT");
  const [fullName, setFullName] = useState("");
  const [userCode, setUserCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [errors, setErrors] = useState<{
    fullName?: string;
    userCode?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
    general?: string;
  }>({});
  const [loading, setLoading] = useState(false);

  const passwordChecks = useMemo(
    () => [
      { ok: password.length >= 8, label: "Ít nhất 8 ký tự" },
      { ok: /[A-Z]/.test(password), label: "Ít nhất 1 chữ hoa" },
      { ok: /[a-z]/.test(password), label: "Ít nhất 1 chữ thường" },
      { ok: /[0-9]/.test(password), label: "Ít nhất 1 chữ số" },
    ],
    [password]
  );

  const validate = () => {
    const next: typeof errors = {};
    const trimmedName = fullName.trim();
    if (!trimmedName) {
      next.fullName = "Vui lòng không để trống trường này.";
    } else if (trimmedName.length < 3 || trimmedName.length > 50) {
      next.fullName = "Họ và tên phải từ 3 đến 50 ký tự.";
    }

    if (role === "STUDENT" && !userCode.trim()) {
      next.userCode = "Sinh viên bắt buộc nhập MSSV.";
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      next.email = "Vui lòng không để trống trường này.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      next.email = "Địa chỉ email không đúng định dạng chuẩn.";
    }

    if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      next.password = "Mật khẩu chưa đáp ứng đủ 4 tiêu chí bảo mật.";
    }

    if (password !== confirmPassword) {
      next.confirmPassword = "Mật khẩu xác nhận không khớp.";
    }

    setErrors(next);
    if (Object.keys(next).length > 0) {
      window.setTimeout(() => {
        const firstInvalid = document.querySelector<HTMLElement>('[aria-invalid="true"]');
        firstInvalid?.focus();
      }, 0);
      return false;
    }
    return true;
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
        email: email.trim(),
        password,
        role,
      });
      showToast("success", "Đăng ký tài khoản thành công!");
      navigate("/login", {
        replace: true,
        state: {
          registeredEmail: email.trim(),
          message:
            role === "INSTRUCTOR"
              ? "Đăng ký thành công. Quyền Giảng viên cần Quản trị viên xác minh trước khi kích hoạt."
              : "Đăng ký tài khoản thành công! Vui lòng đăng nhập để tiếp tục.",
        },
      });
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
    <ShinkaiAuthLayout
      title="Đăng ký tài khoản"
      subtitle="Tạo tài khoản cá nhân để tham gia học tập và khảo thí trên ADLAS"
      maxWidthClass="max-w-[480px]"
      footer={
        <span>
          Đã có tài khoản?{" "}
          <Link to="/login" className="font-semibold text-[#0a52c4] hover:text-[#08306b] underline">
            Đăng nhập ngay
          </Link>
        </span>
      }
    >
      {errors.general && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[10px] border border-[rgba(185,28,28,0.3)] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#B91C1C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errors.general}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <span className="block text-sm font-semibold text-[#0F2236]">Vai trò đăng ký</span>
          <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Vai trò đăng ký">
            <button
              type="button"
              role="radio"
              aria-checked={role === "STUDENT"}
              onClick={() => setRole("STUDENT")}
                className={`min-h-[42px] px-3 py-2 rounded-[10px] border text-sm font-semibold transition-colors ${
                role === "STUDENT"
                  ? "bg-[#eff6ff] text-[#08306b] border-[#0a52c4]"
                  : "bg-white text-slate-600 border-sky-200 hover:bg-sky-50"
              }`}
            >
              Sinh viên
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={role === "INSTRUCTOR"}
              onClick={() => setRole("INSTRUCTOR")}
                className={`min-h-[42px] px-3 py-2 rounded-[10px] border text-sm font-semibold transition-colors ${
                role === "INSTRUCTOR"
                  ? "bg-[#eff6ff] text-[#08306b] border-[#0a52c4]"
                  : "bg-white text-slate-600 border-sky-200 hover:bg-sky-50"
              }`}
            >
              Giảng viên
            </button>
          </div>
          {role === "INSTRUCTOR" && (
            <p className="text-xs text-[#7A4100] bg-[#FFFBEB] border border-[rgba(245,139,5,0.35)] rounded-[8px] px-3 py-2">
              Lưu ý: Tài khoản đăng ký vai trò Giảng viên cần Quản trị viên xác minh hoặc được gán quyền theo môn học.
            </p>
          )}
        </div>

        <Input
          label="Họ và tên đầy đủ"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Ví dụ: Nguyễn Văn An"
          error={errors.fullName}
        />

        <Input
          label={role === "STUDENT" ? "Mã số sinh viên (MSSV)" : "Mã giảng viên (tùy chọn)"}
          required={role === "STUDENT"}
          value={userCode}
          onChange={(e) => setUserCode(e.target.value.toUpperCase())}
          placeholder={role === "STUDENT" ? "Ví dụ: SV2026001" : "Ví dụ: GV0012"}
          className="font-mono uppercase"
          error={errors.userCode}
        />

        <Input
          label="Địa chỉ Email"
          required
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="tenban@adlas.edu.vn"
          error={errors.email}
        />

        <div className="space-y-2">
          <Input
            label="Mật khẩu"
            required
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Tối thiểu 8 ký tự"
            error={errors.password}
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
          {password.length > 0 && (
            <ul className="grid grid-cols-2 gap-1.5 pt-1">
              {passwordChecks.map((item) => (
                <li
                  key={item.label}
                  className={`flex items-center gap-1.5 text-xs ${
                    item.ok ? "text-[#15803D] font-semibold" : "text-[#4A5F75]"
                  }`}
                >
                  <Check
                    className={`w-3.5 h-3.5 ${item.ok ? "opacity-100" : "opacity-30"}`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Input
          label="Xác nhận mật khẩu"
          required
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Nhập lại mật khẩu"
          error={errors.confirmPassword}
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          leftIcon={<UserPlus className="w-4 h-4" />}
          className="w-full"
        >
          Đăng ký tài khoản
        </Button>
      </form>
    </ShinkaiAuthLayout>
  );
};
