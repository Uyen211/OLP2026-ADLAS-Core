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

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, CheckCircle2, GraduationCap, ShieldCheck, Sparkles } from "lucide-react";

export interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ title, subtitle, children }) => {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FDFBF7]">
      {/* Left Showcase Panel - Solar & Sky Academic Artwork */}
      <div className="relative hidden lg:flex lg:w-5/12 flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0F2236] via-[#15314D] to-[#0F2236] p-10 text-white">
        {/* Decorative Solar & Sky Geometry */}
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[#F58B05]/25 blur-3xl pointer-events-none" />
        <div className="absolute -left-16 bottom-12 h-64 w-64 rounded-full bg-[#7FBBDD]/20 blur-3xl pointer-events-none" />
        <div className="absolute right-10 bottom-10 h-28 w-28 rounded-3xl border-4 border-[#FFC22F]/30 rotate-12 pointer-events-none" />

        {/* Brand Header */}
        <div className="relative z-10">
          <Link to="/login" className="inline-flex items-center gap-3 focus:outline-none">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#F58B05] to-[#FFC22F] font-mm-display text-xl font-black text-[#1A1000] shadow-lg">
              A
            </span>
            <div>
              <span className="font-mm-display text-2xl font-black tracking-tight text-white flex items-center gap-1.5">
                ADLAS
                <span className="inline-block h-2 w-2 rounded-full bg-[#FFC22F]" />
              </span>
              <span className="block text-[11px] font-medium text-[#C4E9F2]">
                Hệ thống Học tập &amp; Đánh giá Số
              </span>
            </div>
          </Link>
        </div>

        {/* Center Hero Graphic & Value Props */}
        <div className="relative z-10 space-y-6 my-auto py-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#FFC22F] px-3.5 py-1 text-xs font-black text-[#1A1400] shadow">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Nền tảng Giáo dục Đại học Thông minh</span>
          </div>

          <h2 className="font-mm-display text-3xl xl:text-4xl font-black leading-tight text-white">
            Chuẩn hóa <span className="text-[#FFC22F]">Khảo thí</span>,{" "}
            <span className="text-[#C4E9F2]">Bài tập nhóm</span> &amp;{" "}
            <span className="text-[#F58B05]">Chuẩn Đầu Ra</span>
          </h2>

          <p className="font-script text-2xl text-[#FFC22F] -rotate-1">
            Minh bạch từng cột điểm, đồng hành cùng giảng viên và sinh viên
          </p>

          <div className="space-y-3 pt-2">
            <div className="flex items-start gap-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 p-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F58B05] text-[#1A1000]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-mm-display text-sm font-bold text-white">
                  Phòng thi Trực tuyến &amp; Ngân hàng AI
                </h3>
                <p className="text-xs text-[#C4E9F2]/90 mt-0.5">
                  Bóc tách đề thi đa dạng tự luận, trắc nghiệm từ tài liệu, giám sát 3-Strikes và tự động lưu bài.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 p-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFC22F] text-[#1A1400]">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-mm-display text-sm font-bold text-white">
                  Quản lý Lớp học &amp; Bài tập nhóm
                </h3>
                <p className="text-xs text-[#C4E9F2]/90 mt-0.5">
                  Tự ghi danh bằng mã Join Code 6 ký tự, lập nhóm, đăng ký đề tài và đánh giá chéo minh bạch.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 p-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C4E9F2] text-[#0F2236]">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-mm-display text-sm font-bold text-white">
                  Sổ điểm Tự động &amp; Báo cáo TT 08
                </h3>
                <p className="text-xs text-[#C4E9F2]/90 mt-0.5">
                  Quy đổi thang điểm chữ, hệ 4 và kết xuất bảng điểm Excel 2-Sheet chuẩn đào tạo.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Academic Trust Bar */}
        <div className="relative z-10 flex items-center justify-between text-xs text-[#C4E9F2]/80 border-t border-white/15 pt-4">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-[#FFC22F]" />
            <span>Hạ tầng PostgreSQL 16 ACID</span>
          </span>
          <span>&copy; 2026 ADLAS Education</span>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-10 sm:px-8 relative overflow-hidden">
        {/* Subtle Solar/Sky Decorative Blobs on Mobile/Tablet */}
        <div className="mb-6 flex items-center gap-2.5 lg:hidden">
          <Link to="/login" className="inline-flex items-center gap-2 focus:outline-none">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F2236] font-mm-display text-lg font-black text-white border-2 border-[#F58B05]">
              A
            </span>
            <span className="flex items-center gap-1 font-mm-display text-2xl font-black tracking-tight text-[#0F2236]">
              ADLAS
              <span className="inline-block h-2 w-2 rounded-full bg-[#F58B05]" />
            </span>
          </Link>
        </div>

        <div className="w-full max-w-[440px] rounded-[24px] bg-white p-6 sm:p-8 shadow-xl border-2 border-[rgba(127,187,221,0.6)] relative">
          <div className="h-2 w-24 rounded-full bg-gradient-to-r from-[#F58B05] to-[#FFC22F] mx-auto mb-5" />
          <div className="mb-6 text-center">
            <h1 className="font-mm-display text-2xl sm:text-3xl font-black tracking-tight text-[#0F2236]">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-2 font-mm-ui text-sm text-[#4A5F75]">{subtitle}</p>
            )}
          </div>
          {children}
        </div>

        <p className="mt-8 text-center font-mm-ui text-xs text-[#4A5F75]">
          Nền tảng Học tập và Đánh giá Số ADLAS Education
        </p>
      </div>
    </div>
  );
};
