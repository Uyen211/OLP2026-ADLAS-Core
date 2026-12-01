// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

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
    <div className="min-h-screen bg-sky-whisper text-ink flex flex-col lg:grid lg:grid-cols-12">
      {/* Left Institutional Brand Panel — Deep Navy + Crisp Sky accents */}
      <aside className="lg:col-span-5 bg-navy text-navy-on p-8 lg:p-12 flex flex-col justify-between relative overflow-hidden">
        <div
          className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-sky-cerulean/15 pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-solar/15 pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 space-y-8">
          <div className="inline-flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-[var(--radius-lg)] bg-solar text-solar-on font-display font-bold text-lg flex items-center justify-center shadow-xs"
              translate="no"
            >
              A
            </div>
            <div>
              <p
                className="font-display font-bold text-lg tracking-tight text-navy-on"
                translate="no"
              >
                ADLAS
              </p>
              <p className="text-xs text-sky-ice">
                Nền tảng Thẩm định Năng lực Đa chiều
              </p>
            </div>
          </div>

          <div className="space-y-4 max-w-md">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-navy-hover border border-sky-cerulean/40 text-xs font-semibold text-sky-ice">
              <Sparkles className="w-3.5 h-3.5 text-sunshine" aria-hidden="true" />
              Khung đánh giá EBAF chuẩn mực
            </span>
            <h1 className="font-display text-2xl lg:text-3xl font-bold text-navy-on leading-tight tracking-tight">
              Đánh giá thực chất theo quá trình học tập và minh chứng số
            </h1>
            <p className="text-sm text-sky-ice/90 leading-relaxed">
              Kết hợp nộp bài đa phiên bản, vấn đáp thích ứng cô lập và buồng lái chấm điểm
              SpeedGrader giúp minh bạch hóa năng lực người học trong kỷ nguyên GenAI.
            </p>
          </div>

          <div className="space-y-3 pt-2 hidden sm:block">
            <div className="flex items-start gap-3 p-3.5 rounded-[var(--radius-lg)] bg-navy-hover/85 border border-sky-cerulean/25">
              <ShieldCheck
                className="w-5 h-5 text-sunshine shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-navy-on">
                  3 Rào chắn Liêm chính Học thuật
                </p>
                <p className="text-xs text-sky-ice/80 mt-0.5 leading-relaxed">
                  Cam kết sử dụng AI minh bạch, vấn đáp Viva khóa dán và đối soát giảng viên.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3.5 rounded-[var(--radius-lg)] bg-navy-hover/85 border border-sky-cerulean/25">
              <BookOpenCheck
                className="w-5 h-5 text-sky-cerulean shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-navy-on">
                  Khảo thí Autosave 2 Tầng An toàn
                </p>
                <p className="text-xs text-sky-ice/80 mt-0.5 leading-relaxed">
                  Lưu bài tức thì tại trình duyệt và đồng bộ tự động chống gián đoạn mạng.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-sky-ice/70 pt-8" translate="no">
          ADLAS Open-Core Platform (MIT License)
        </p>
      </aside>

      {/* Right Form Container — Sky Whisper + Subtle Dot Grid Canvas */}
      <main className="lg:col-span-7 edu-dot-grid !bg-sky-whisper flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[460px] space-y-6">
          <div className="bg-canvas rounded-[var(--radius-xl)] border border-[var(--border-default)] shadow-card p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold text-ink tracking-tight">
                {title}
              </h2>
              <p className="text-sm text-ink-secondary leading-relaxed">{subtitle}</p>
            </div>
            {children}
          </div>
          {footer && (
            <div className="text-center text-sm text-ink-secondary">{footer}</div>
          )}
        </div>
      </main>
    </div>
  );
};
