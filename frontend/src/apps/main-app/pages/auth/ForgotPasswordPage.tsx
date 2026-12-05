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
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import { authService } from "../../../../services/authService";
import { ApiError } from "../../../../services/httpClient";
import { Button, Input } from "../../../../components/ui";
import { ShinkaiAuthLayout } from "./ShinkaiAuthLayout";

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes("@")) {
      setError("Vui lòng nhập địa chỉ email hợp lệ.");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      await authService.forgotPassword(cleaned);
      setSubmitted(true);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Không thể gửi yêu cầu lúc này. Vui lòng thử lại sau.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ShinkaiAuthLayout
      title="Quên mật khẩu"
      subtitle="Nhập email đã đăng ký để nhận hướng dẫn đặt lại mật khẩu"
    >
      {submitted ? (
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF5] border border-[rgba(21,128,61,0.3)] text-[#15803D]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm leading-relaxed text-[#2B4257]">
            Nếu địa chỉ email <span className="font-semibold text-[#0F2236]">{email}</span>{" "}
            tồn tại trong hệ thống, liên kết đặt lại mật khẩu (hiệu lực 15 phút) đã được
            gửi đến hộp thư của bạn.
          </p>
          <p className="text-xs text-[#4A5F75]">
            Trường hợp môi trường chạy ngoại tuyến không có máy chủ thư, vui lòng liên hệ Quản trị viên để cấp lại mật khẩu.
          </p>
          <Link to="/login" className="block">
            <Button variant="secondary" className="w-full" leftIcon={<ArrowLeft className="w-4 h-4" />}>
              Quay lại đăng nhập
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input
            label="Email đã đăng ký"
            required
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            placeholder="vd: sinhvien@adlas.edu.vn"
            error={error ?? undefined}
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            leftIcon={<Mail className="w-4 h-4" />}
            className="w-full"
          >
            Gửi liên kết đặt lại mật khẩu
          </Button>

          <div className="pt-1 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4A5F75] hover:text-[#0F2236]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Quay lại đăng nhập</span>
            </Link>
          </div>
        </form>
      )}
    </ShinkaiAuthLayout>
  );
};
