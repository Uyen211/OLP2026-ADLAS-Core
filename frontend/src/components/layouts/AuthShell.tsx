// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    ADLAS Team (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React from "react";
import { ShieldCheck, Sparkles, BookOpenCheck } from "lucide-react";

export interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const AuthShell: React.FC<AuthShellProps> = ({
  title,
  subtitle,
  children,
  footer,
}) => {
  return (
    <div className="min-h-screen bg-[#F5FBFD] text-[#0F2236] flex flex-col lg:grid lg:grid-cols-12">
      {/* Left Discovery / Editorial Showcase Panel */}
      <aside className="lg:col-span-5 bg-[#0F2236] text-white p-8 lg:p-12 flex flex-col justify-between relative overflow-hidden">
        <div
          className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-[#2A6E94]/25 pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-[#F58B05]/15 pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 space-y-8">
          <div className="inline-flex items-center gap-3">
            <div className="w-10 h-10 rounded-[12px] bg-[#F58B05] text-[#1A1400] font-display font-bold text-lg flex items-center justify-center shadow-sm">
              A
            </div>
            <div>
              <p className="font-display font-bold text-lg tracking-tight text-white">
                ADLAS
              </p>
              <p className="text-xs text-[#C4E9F2]">
                Nền tảng Thẩm định Năng lực Đa chiều
              </p>
            </div>
          </div>

          <div className="space-y-4 max-w-md">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#173452] border border-[#7FBBDD]/40 text-xs font-semibold text-[#C4E9F2]">
              <Sparkles className="w-3.5 h-3.5 text-[#FFC22F]" aria-hidden="true" />
              Khung đánh giá EBAF chuẩn mực
            </span>
            <h1 className="font-display text-2xl lg:text-3xl font-bold text-white leading-tight">
              Đánh giá thực chất theo quá trình học tập và minh chứng số
            </h1>
            <p className="text-sm text-[#C4E9F2]/90 leading-relaxed">
              Kết hợp nộp bài đa phiên bản, vấn đáp thích ứng cô lập và buồng lái chấm điểm
              SpeedGrader giúp minh bạch hóa năng lực người học trong kỷ nguyên GenAI.
            </p>
          </div>

          <div className="space-y-3 pt-2 hidden sm:block">
            <div className="flex items-start gap-3 p-3.5 rounded-[12px] bg-[#173452]/80 border border-[#7FBBDD]/25">
              <ShieldCheck className="w-5 h-5 text-[#FFC22F] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-white">
                  3 Rào chắn Liêm chính Học thuật
                </p>
                <p className="text-xs text-[#C4E9F2]/80 mt-0.5">
                  Cam kết sử dụng AI minh bạch, vấn đáp Viva khóa dán và đối soát giảng viên.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3.5 rounded-[12px] bg-[#173452]/80 border border-[#7FBBDD]/25">
              <BookOpenCheck className="w-5 h-5 text-[#7FBBDD] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-white">
                  Khảo thí Autosave 2 Tầng An toàn
                </p>
                <p className="text-xs text-[#C4E9F2]/80 mt-0.5">
                  Lưu bài tức thì tại trình duyệt và đồng bộ tự động chống gián đoạn mạng.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-[#C4E9F2]/65 pt-8">
          ADLAS Open-Core Platform (MIT License)
        </p>
      </aside>

      {/* Right Form Container */}
      <main className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[460px] space-y-6">
          <div className="bg-white rounded-[18px] border border-[rgba(15,34,54,0.12)] shadow-[var(--shadow-card)] p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold text-[#0F2236]">{title}</h2>
              <p className="text-sm text-[#4A5F75]">{subtitle}</p>
            </div>
            {children}
          </div>
          {footer && <div className="text-center text-sm text-[#4A5F75]">{footer}</div>}
        </div>
      </main>
    </div>
  );
};
