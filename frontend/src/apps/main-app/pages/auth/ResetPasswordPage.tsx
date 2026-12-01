// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, Check, Eye, EyeOff, KeyRound } from "lucide-react";
import { authService } from "../../../../services/authService";
import { ApiError } from "../../../../services/httpClient";
import { AuthShell } from "../../../../components/layouts";
import { Button, Input } from "../../../../components/ui";
import { showToast } from "../../components/Toast";

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get("token") ?? "";

  const tokenRef = useRef<HTMLInputElement | null>(null);
  const newPasswordRef = useRef<HTMLInputElement | null>(null);
  const confirmPasswordRef = useRef<HTMLInputElement | null>(null);

  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    token?: string;
    newPassword?: string;
    confirmPassword?: string;
  }>({});
  const [bannerError, setBannerError] = useState<string | null>(null);

  const passwordChecks = useMemo(
    () => [
      { ok: newPassword.length >= 8, label: "Ít nhất 8 ký tự" },
      { ok: /[A-Z]/.test(newPassword), label: "Ít nhất 1 chữ hoa" },
      { ok: /[a-z]/.test(newPassword), label: "Ít nhất 1 chữ thường" },
      { ok: /[0-9]/.test(newPassword), label: "Ít nhất 1 chữ số" },
    ],
    [newPassword]
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: typeof fieldErrors = {};

    if (!token.trim()) {
      nextErrors.token =
        "Hãy dán mã xác thực từ email đặt lại mật khẩu để tiếp tục.";
    }
    if (
      newPassword.length < 8 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword)
    ) {
      nextErrors.newPassword =
        "Hãy hoàn thành đủ 4 tiêu chí bảo mật bên dưới để tạo mật khẩu mới.";
    }
    if (!confirmPassword || newPassword !== confirmPassword) {
      nextErrors.confirmPassword =
        "Mật khẩu xác nhận chưa trùng khớp — hãy kiểm tra và nhập lại.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setBannerError(null);
      if (nextErrors.token) {
        tokenRef.current?.focus();
      } else if (nextErrors.newPassword) {
        newPasswordRef.current?.focus();
      } else if (nextErrors.confirmPassword) {
        confirmPasswordRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    setBannerError(null);
    setLoading(true);

    try {
      await authService.resetPassword({
        token: token.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      showToast("success", "Đặt lại mật khẩu thành công! Vui lòng đăng nhập lại.");
      navigate("/login", { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setBannerError(err.message);
      } else {
        setBannerError(
          "Hệ thống chưa thể cập nhật mật khẩu lúc này. Bạn hãy thử lại hoặc yêu cầu liên kết mới."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Đặt lại mật khẩu"
      subtitle="Tạo mật khẩu mới có ít nhất 8 ký tự gồm chữ hoa, chữ thường và chữ số"
    >
      {bannerError && (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-semantic-danger-bg px-4 py-3 text-sm text-semantic-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{bannerError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {!initialToken && (
          <Input
            ref={tokenRef}
            label="Mã đặt lại mật khẩu"
            required
            value={token}
            onChange={(e) => {
              setToken(e.target.value);
              if (fieldErrors.token) {
                setFieldErrors((prev) => ({ ...prev, token: undefined }));
              }
            }}
            placeholder="Dán mã token nhận được từ email"
            className="font-mono"
            error={fieldErrors.token}
          />
        )}

        <div className="space-y-2">
          <Input
            ref={newPasswordRef}
            label="Mật khẩu mới"
            required
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              if (fieldErrors.newPassword) {
                setFieldErrors((prev) => ({ ...prev, newPassword: undefined }));
              }
            }}
            placeholder="Tối thiểu 8 ký tự"
            error={fieldErrors.newPassword}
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
          {newPassword.length > 0 && (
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
          ref={confirmPasswordRef}
          label="Xác nhận mật khẩu mới"
          required
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (fieldErrors.confirmPassword) {
              setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
            }
          }}
          placeholder="Nhập lại mật khẩu mới"
          error={fieldErrors.confirmPassword}
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          leftIcon={<KeyRound className="w-4 h-4" />}
          className="w-full"
        >
          Lưu mật khẩu mới
        </Button>

        <div className="text-center pt-1">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Quay lại đăng nhập</span>
          </Link>
        </div>
      </form>
    </AuthShell>
  );
};
