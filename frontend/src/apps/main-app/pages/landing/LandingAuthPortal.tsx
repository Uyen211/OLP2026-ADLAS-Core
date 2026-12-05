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
import { Sparkles, X } from "lucide-react";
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
    title: "Chào mừng trở lại ADLAS",
    subtitle: "Đăng nhập bằng email trường hoặc MSSV / Mã giảng viên để tiếp tục.",
  },
  register: {
    title: "Tạo tài khoản học thuật",
    subtitle: "Đăng ký tài khoản để tham gia học tập và khảo thí trên ADLAS.",
  },
  forgot: {
    title: "Khôi phục mật khẩu",
    subtitle: "Nhập email đã đăng ký để nhận mã/liên kết đặt lại mật khẩu.",
  },
  reset: {
    title: "Đặt lại mật khẩu mới",
    subtitle: "Tạo mật khẩu mới có ít nhất 8 ký tự gồm chữ hoa, thường và số.",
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
  const isRegister = mode === "register";

  return (
    <section className="auth-portal" aria-label="Cổng xác thực tài khoản ADLAS" aria-hidden={!open}>
      <div className="book-page-card">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="spring-tabs" role="tablist" aria-label="Chế độ xác thực">
            <span className={`spring-slider ${isRegister ? "is-right" : ""}`} aria-hidden="true" />
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => onModeChange("login")}
              className={`spring-tab-btn ${!isRegister ? "active" : ""}`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRegister}
              onClick={() => onModeChange("register")}
              className={`spring-tab-btn ${isRegister ? "active" : ""}`}
            >
              Đăng ký
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-white/85 px-2.5 py-1.5 text-xs font-semibold text-[#0c1733] transition hover:bg-[#0c1733] hover:text-[#fffdf7]"
          >
            <X className="h-3.5 w-3.5" />
            <span>Đóng</span>
          </button>
        </div>

        <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400e]">
          <Sparkles className="h-3 w-3 text-[#d97706]" aria-hidden="true" />
          <span>Trang sách tri thức · ADLAS</span>
        </div>

        <div key={mode} className="auth-inline-view">
          <h2 className="text-[21px] font-bold leading-tight tracking-tight text-[#0c1733]">{title}</h2>
          <p className="mt-1 mb-4 text-[12.5px] text-slate-600">{subtitle}</p>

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
      </div>
    </section>
  );
};
