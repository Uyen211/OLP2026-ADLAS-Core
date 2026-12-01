// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import { authService } from "../../../../services/authService";
import { ApiError } from "../../../../services/httpClient";
import { AuthShell } from "../../../../components/layouts";
import { Button, Input } from "../../../../components/ui";

export const ForgotPasswordPage: React.FC = () => {
  const emailRef = useRef<HTMLInputElement | null>(null);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setError(
        "Hãy nhập địa chỉ email đúng định dạng (ví dụ: sinhvien@adlas.edu.vn) để nhận liên kết đặt lại mật khẩu."
      );
      emailRef.current?.focus();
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
        setError(
          "Hệ thống chưa thể gửi yêu cầu lúc này. Bạn hãy thử lại sau giây lát."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Quên mật khẩu"
      subtitle="Nhập email đã đăng ký để nhận hướng dẫn đặt lại mật khẩu"
    >
      {submitted ? (
        <div className="space-y-5 text-center" role="status" aria-live="polite">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-semantic-success-bg border border-[var(--status-success-border)] text-semantic-success">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm leading-relaxed text-ink-secondary">
            Nếu địa chỉ email{" "}
            <span className="font-semibold text-ink">{email.trim()}</span> tồn tại trong
            hệ thống, liên kết đặt lại mật khẩu (hiệu lực 15 phút) đã được gửi đến hộp
            thư của bạn.
          </p>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Trường hợp môi trường chạy ngoại tuyến không có máy chủ thư, bạn hãy liên hệ
            Quản trị viên để cấp lại mật khẩu.
          </p>
          <Link to="/login" className="block">
            <Button
              variant="secondary"
              className="w-full"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
            >
              Quay lại đăng nhập
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input
            ref={emailRef}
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
              className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink transition-colors"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Quay lại đăng nhập</span>
            </Link>
          </div>
        </form>
      )}
    </AuthShell>
  );
};
