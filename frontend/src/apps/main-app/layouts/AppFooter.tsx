/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, Shield, Sparkles } from "lucide-react";

export const AppFooter: React.FC = () => {
  return (
    <footer className="mt-16 border-t-2 border-[rgba(127,187,221,0.4)] bg-white/80 backdrop-blur-md">
      {/* Amber/Gold Top Accent Line */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#F58B05] via-[#FFC22F] to-[#7FBBDD]" />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Logo & Hand-note */}
          <div className="flex flex-col items-center md:items-start gap-1">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0F2236] font-mm-display text-xs font-black text-white border border-[#F58B05]">
                A
              </span>
              <span className="font-mm-display text-lg font-black tracking-tight text-[#0F2236]">
                ADLAS
              </span>
              <span className="rounded-full bg-[#FFC22F] px-2 py-0.5 font-mm-data text-[10px] font-black text-[#1A1400]">
                OLP 2026
              </span>
            </div>
            <p className="font-script text-base font-bold text-[#F58B05] -rotate-1 mt-0.5">
              Hệ thống khảo thí &amp; học tập thích ứng mã nguồn mở
            </p>
          </div>

          {/* Quick Links */}
          <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-semibold text-[#4A5F75]">
            <Link to="/courses" className="hover:text-[#F58B05] transition-colors flex items-center gap-1">
              <BookOpen className="h-3.5 w-3.5" />
              <span>Không gian môn học</span>
            </Link>
            <Link to="/profile" className="hover:text-[#F58B05] transition-colors flex items-center gap-1">
              <Shield className="h-3.5 w-3.5" />
              <span>Hồ sơ &amp; Bảo mật MFA</span>
            </Link>
            <span className="flex items-center gap-1 text-[#0F2236] font-bold">
              <Sparkles className="h-3.5 w-3.5 text-[#FFC22F]" />
              <span>Solar Pop Edition</span>
            </span>
          </div>

          {/* Copyright & License */}
          <div className="text-center md:text-right text-xs text-[#4A5F75]">
            <p className="font-mm-data">
              Giấy phép mã nguồn mở <span className="font-bold text-[#0F2236]">MIT License</span>
            </p>
            <p className="mt-0.5 text-[11px] text-[#4A5F75]/80">
              Thiết kế theo chuẩn <span className="font-semibold text-[#F58B05]">Crisp Sky &amp; Solar Academy</span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};
