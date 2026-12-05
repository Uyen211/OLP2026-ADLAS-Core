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
import { ArrowLeft } from "lucide-react";
import { AdlasMarkIcon } from "../../../../components/ui/AdlasLogo";
import { AuthForgotResetView } from "./auth/AuthForgotResetView";
import { AuthLoginForm, resolveLandingPath } from "./auth/AuthLoginForm";
import { AuthRegisterForm } from "./auth/AuthRegisterForm";

export type AuthPortalMode = "login" | "register" | "forgot" | "reset";
export { resolveLandingPath };

interface LandingAuthPortalProps {
  open: boolean;
  mode: AuthPortalMode;
  onModeChange: (mode: AuthPortalMode) => void;
  onClose: () => void;
  redirectTarget?: string | null;
  resetToken?: string;
}

const HEADINGS: Record<AuthPortalMode, { title: string; subtitle: string }> = {
  login: {
    title: "Đăng nhập A!HOC",
    subtitle: "Chào mừng trở lại giảng đường số. Nhập tài khoản để tiếp tục học tập và thi cử.",
  },
  register: {
    title: "Tạo tài khoản A!HOC",
    subtitle: "Đăng ký tài khoản mới để tham gia lớp học, làm bài tập và kiểm tra trực tuyến.",
  },
  forgot: {
    title: "Khôi phục mật khẩu",
    subtitle: "Nhập địa chỉ email đã đăng ký để nhận liên kết đặt lại mật khẩu.",
  },
  reset: {
    title: "Đặt lại mật khẩu mới",
    subtitle: "Tạo mật khẩu mới có ít nhất 8 ký tự gồm chữ hoa, chữ thường và chữ số.",
  },
};

export const LandingAuthPortal: React.FC<LandingAuthPortalProps> = ({
  open,
  mode,
  onModeChange,
  onClose,
  redirectTarget,
  resetToken = "",
}) => {
  const [sharedEmail, setSharedEmail] = useState("");
  const [loginStatusMsg, setLoginStatusMsg] = useState<string | null>(null);
  const { title, subtitle } = HEADINGS[mode];

  return (
    <section
      aria-label="Cổng xác thực tài khoản A!HOC"
      aria-hidden={!open}
      className="relative z-10 w-full max-w-[400px] rounded-[28px] border border-white/80 p-8 shadow-[0_20px_50px_rgba(15,23,42,0.08)]"
      style={{
        background: "linear-gradient(180deg, #D8F1FC 0%, #FFFFFF 40%, #FFFFFF 100%)",
      }}
    >
      <div className="mx-auto flex h-[52px] w-[52px] items-center justify-center rounded-[16px] border border-white bg-white/90 shadow-sm">
        <AdlasMarkIcon size={28} />
      </div>

      <h1 className="mt-4 text-center text-[22px] font-bold leading-snug tracking-tight text-[#111827]">
        {title}
      </h1>
      <p className="mx-auto mt-1.5 mb-6 max-w-[300px] text-center text-[13px] leading-relaxed text-[#6B7280] line-clamp-2">
        {subtitle}
      </p>

      <div key={mode}>
        {mode === "login" && (
          <AuthLoginForm
            sharedEmail={sharedEmail}
            onSharedEmailChange={setSharedEmail}
            statusMessage={loginStatusMsg}
            redirectTarget={redirectTarget}
            autoFocus={open}
            onGoForgot={() => onModeChange("forgot")}
          />
        )}

        {mode === "register" && (
          <AuthRegisterForm
            sharedEmail={sharedEmail}
            onSharedEmailChange={setSharedEmail}
            onSuccessToLogin={(email, msg) => {
              setSharedEmail(email);
              setLoginStatusMsg(msg);
              onModeChange("login");
            }}
          />
        )}

        {(mode === "forgot" || mode === "reset") && (
          <AuthForgotResetView
            mode={mode}
            sharedEmail={sharedEmail}
            onSharedEmailChange={setSharedEmail}
            initialToken={resetToken}
            onBackToLogin={(msg) => {
              if (msg) setLoginStatusMsg(msg);
              onModeChange("login");
            }}
            onSwitchToReset={() => onModeChange("reset")}
          />
        )}
      </div>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 border-t border-dotted border-slate-300" />
        <span className="text-[11px] font-medium text-[#9CA3AF]">hoặc</span>
        <span className="h-px flex-1 border-t border-dotted border-slate-300" />
      </div>

      <div className="flex flex-col items-center gap-2.5 text-center text-[13px]">
        {(mode === "login" || mode === "register") && (
          <p className="text-[#6B7280]">
            {mode === "login" ? "Chưa có tài khoản?" : "Đã có tài khoản?"}{" "}
            <button
              type="button"
              onClick={() => onModeChange(mode === "login" ? "register" : "login")}
              className="font-semibold text-[#111827] hover:underline"
            >
              {mode === "login" ? "Đăng ký ngay" : "Đăng nhập"}
            </button>
          </p>
        )}

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4B5563] hover:text-[#111827]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Quay lại trang giới thiệu A!HOC</span>
        </button>
      </div>
    </section>
  );
};
