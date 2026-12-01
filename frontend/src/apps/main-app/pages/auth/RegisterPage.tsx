// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, Check, Eye, EyeOff, Info, UserPlus } from "lucide-react";
import { authService } from "../../../../services/authService";
import { ApiError } from "../../../../services/httpClient";
import { AuthShell } from "../../../../components/layouts";
import { Button, Input } from "../../../../components/ui";
import { showToast } from "../../components/Toast";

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
      next.fullName = "Hãy nhập họ và tên đầy đủ của bạn để hiển thị trong lớp học.";
    } else if (trimmedName.length < 3 || trimmedName.length > 50) {
      next.fullName = "Họ và tên cần dài từ 3 đến 50 ký tự.";
    }

    if (role === "STUDENT" && !userCode.trim()) {
      next.userCode = "Hãy nhập Mã số sinh viên (MSSV) để liên kết với bảng điểm lớp học.";
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      next.email = "Hãy nhập địa chỉ email trường để nhận thông báo học tập.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      next.email = "Địa chỉ email cần có dạng tenban@adlas.edu.vn.";
    }

    if (
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      next.password =
        "Hãy hoàn thành đủ 4 tiêu chí bảo mật bên dưới để bảo vệ tài khoản.";
    }

    if (password !== confirmPassword) {
      next.confirmPassword =
        "Mật khẩu xác nhận chưa trùng khớp — hãy kiểm tra và nhập lại.";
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
        if (
          err.code === "E-AUTH-02" ||
          err.code === "E-4" ||
          err.message.toLowerCase().includes("email")
        ) {
          setErrors({
            email:
              "Email hoặc mã định danh này đã có tài khoản. Bạn có thể đăng nhập hoặc dùng mục Quên mật khẩu.",
          });
        } else {
          setErrors({ general: err.message });
        }
      } else {
        setErrors({
          general:
            "Hệ thống chưa thể hoàn tất đăng ký lúc này. Bạn hãy thử lại sau giây lát.",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Đăng ký tài khoản"
      subtitle="Tạo tài khoản cá nhân để tham gia học tập và khảo thí trên ADLAS"
      footer={
        <span>
          Đã có tài khoản?{" "}
          <Link
            to="/login"
            className="font-semibold text-sky-link hover:text-ink underline underline-offset-2 transition-colors"
          >
            Đăng nhập ngay
          </Link>
        </span>
      }
    >
      {errors.general && (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-semantic-danger-bg px-4 py-3 text-sm font-medium text-semantic-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errors.general}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <span className="block text-sm font-semibold text-ink">Vai trò đăng ký</span>
          <div
            className="grid grid-cols-2 gap-2.5"
            role="radiogroup"
            aria-label="Vai trò đăng ký"
          >
            <button
              type="button"
              role="radio"
              aria-checked={role === "STUDENT"}
              onClick={() => setRole("STUDENT")}
              className={`min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-[var(--radius-md)] border text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${
                role === "STUDENT"
                  ? "bg-sky-ice text-ink border-sky-link shadow-xs"
                  : "bg-canvas text-ink-secondary border-[var(--border-default)] hover:bg-sky-whisper hover:text-ink"
              }`}
            >
              Sinh viên
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={role === "INSTRUCTOR"}
              onClick={() => setRole("INSTRUCTOR")}
              className={`min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-[var(--radius-md)] border text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${
                role === "INSTRUCTOR"
                  ? "bg-sky-ice text-ink border-sky-link shadow-xs"
                  : "bg-canvas text-ink-secondary border-[var(--border-default)] hover:bg-sky-whisper hover:text-ink"
              }`}
            >
              Giảng viên
            </button>
          </div>
          {role === "INSTRUCTOR" && (
            <div className="flex items-start gap-2 text-xs text-semantic-warning bg-semantic-warning-bg border border-[var(--status-warning-border)] rounded-[var(--radius-md)] px-3 py-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Lưu ý: Tài khoản đăng ký vai trò Giảng viên cần Quản trị viên xác minh
                hoặc được gán quyền theo môn học.
              </span>
            </div>
          )}
        </div>

        <Input
          label="Họ và tên đầy đủ"
          required
          value={fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
          }}
          placeholder="Ví dụ: Nguyễn Văn An"
          error={errors.fullName}
        />

        <Input
          label={
            role === "STUDENT"
              ? "Mã số sinh viên (MSSV)"
              : "Mã giảng viên (tùy chọn)"
          }
          required={role === "STUDENT"}
          value={userCode}
          onChange={(e) => {
            setUserCode(e.target.value.toUpperCase());
            if (errors.userCode) setErrors((prev) => ({ ...prev, userCode: undefined }));
          }}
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
          onChange={(e) => {
            setEmail(e.target.value);
            if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
          }}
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
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
            }}
            placeholder="Tối thiểu 8 ký tự"
            error={errors.password}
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
          {password.length > 0 && (
            <ul className="grid grid-cols-2 gap-1.5 pt-1" aria-label="Tiêu chí mật khẩu">
              {passwordChecks.map((item) => (
                <li
                  key={item.label}
                  className={`flex items-center gap-1.5 text-xs ${
                    item.ok
                      ? "text-semantic-success font-semibold"
                      : "text-ink-secondary"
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
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (errors.confirmPassword) {
              setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
            }
          }}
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
    </AuthShell>
  );
};
