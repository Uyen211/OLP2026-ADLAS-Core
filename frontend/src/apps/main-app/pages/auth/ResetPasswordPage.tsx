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

import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, KeyRound } from "lucide-react";
import { authService } from "../../../../services/authService";
import { ApiError } from "../../../../services/httpClient";
import { Button, Input } from "../../../../components/ui";
import { showToast } from "../../components/Toast";
import { ShinkaiAuthLayout } from "./ShinkaiAuthLayout";

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get("token") ?? "";

  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token.trim()) {
      setError("Thiếu mã xác thực đặt lại mật khẩu.");
      return;
    }
    if (!newPassword || !confirmPassword) {
      setError("Vui lòng nhập đầy đủ mật khẩu mới và xác nhận mật khẩu.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không trùng khớp.");
      return;
    }

    setError(null);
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
        setError(err.message);
      } else {
        setError("Không thể đặt lại mật khẩu. Vui lòng thử lại.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ShinkaiAuthLayout
      title="Đặt lại mật khẩu"
      subtitle="Tạo mật khẩu mới có ít nhất 8 ký tự gồm chữ hoa, chữ thường và chữ số"
    >
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[10px] border border-[rgba(185,28,28,0.3)] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {!initialToken && (
          <Input
            label="Mã đặt lại mật khẩu"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Dán mã token nhận được từ email"
            className="font-mono"
          />
        )}

        <Input
          label="Mật khẩu mới"
          required
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Tối thiểu 8 ký tự"
        />

        <Input
          label="Xác nhận mật khẩu mới"
          required
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Nhập lại mật khẩu mới"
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
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4A5F75] hover:text-[#0F2236]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Quay lại đăng nhập</span>
          </Link>
        </div>
      </form>
    </ShinkaiAuthLayout>
  );
};
