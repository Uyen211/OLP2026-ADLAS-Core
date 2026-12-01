// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// SPDX-License-Identifier: MIT

import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, ShieldCheck } from "lucide-react";
import { authService } from "../../../../services/authService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import { AuthShell } from "../../../../components/layouts";
import { Button } from "../../../../components/ui";
import { CountdownTimer } from "../../components/CountdownTimer";
import { OtpInput } from "../../components/OtpInput";
import { showToast } from "../../components/Toast";
import { resolveLandingPath } from "./LoginPage";

export const MfaVerifyPage: React.FC = () => {
  const navigate = useNavigate();
  const { pendingMfaToken, setSession, setPendingMfaToken } = useAuthStore();

  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lockSeconds, setLockSeconds] = useState(0);

  useEffect(() => {
    if (!pendingMfaToken) {
      navigate("/login", { replace: true });
    }
  }, [pendingMfaToken, navigate]);

  const isLocked = lockSeconds > 0;

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!pendingMfaToken || isLocked || loading) return;

    if (code.length !== 6) {
      setErrorMessage("Vui lòng nhập đầy đủ 6 chữ số xác thực.");
      return;
    }

    setErrorMessage(null);
    setLoading(true);

    try {
      const response = await authService.verifyMfa({
        mfa_token: pendingMfaToken,
        code,
      });
      setSession(response);
      showToast("success", "Đăng nhập thành công!");
      navigate(resolveLandingPath(response.user.landing), { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "E-6") {
          setLockSeconds(err.retryAfterSeconds ?? 900);
        }
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Không thể xác thực mã OTP. Vui lòng thử lại.");
      }
      setCode("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Xác thực hai lớp (MFA)"
      subtitle="Nhập mã 6 chữ số từ ứng dụng Authenticator của bạn"
    >
      <form onSubmit={handleVerify} className="space-y-5">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-[#EAF6FA] border border-[#7FBBDD] flex items-center justify-center text-[#0F2236]">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-center text-sm text-[#4A5F75]">
            Bạn có thể dán trực tiếp chuỗi 6 chữ số từ ứng dụng xác thực.
          </p>
          <OtpInput
            value={code}
            onChange={(val) => {
              setCode(val);
              if (errorMessage) setErrorMessage(null);
            }}
            hasError={Boolean(errorMessage)}
            disabled={isLocked || loading}
          />
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[10px] border border-[rgba(185,28,28,0.3)] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-medium">{errorMessage}</p>
              {isLocked && (
                <p className="mt-1 text-xs">
                  Mở khóa sau:{" "}
                  <CountdownTimer
                    initialSeconds={lockSeconds}
                    onExpire={() => {
                      setLockSeconds(0);
                      setErrorMessage(null);
                    }}
                    className="font-mono font-semibold tabular-nums"
                  />
                </p>
              )}
            </div>
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          disabled={isLocked || code.length !== 6}
          className="w-full"
        >
          Xác nhận mã OTP
        </Button>

        <div className="text-center">
          <Link
            to="/login"
            onClick={() => setPendingMfaToken(null)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4A5F75] hover:text-[#0F2236]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Quay lại đăng nhập</span>
          </Link>
        </div>
      </form>
    </AuthShell>
  );
};
