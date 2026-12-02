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
import { BookOpen, CheckCircle2, GraduationCap, ShieldCheck, User } from "lucide-react";

export const AppFooter: React.FC = () => {
  return (
    <footer className="mt-12 border-t-2 border-[rgba(127,187,221,0.45)] bg-gradient-to-b from-white to-[#EAF6FA]">
      <div className="h-1.5 w-full bg-gradient-to-r from-[#F58B05] via-[#FFC22F] to-[#7FBBDD]" />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3 items-start">
          {/* Column 1: Brand & Mission */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F2236] font-mm-display text-sm font-black text-white border-2 border-[#F58B05]">
                A
              </span>
              <span className="font-mm-display text-lg font-black tracking-tight text-[#0F2236]">
                ADLAS Education
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#4A5F75] max-w-xs">
              Nền tảng Quản lý Học tập Tương tác, Khảo thí Trực tuyến và Đánh giá Năng lực Đa chiều dành cho Giảng viên và Sinh viên.
            </p>
          </div>

          {/* Column 2: Academic Quick Links */}
          <div className="space-y-2">
            <h4 className="font-mm-display text-xs font-bold uppercase tracking-wider text-[#0F2236]">
              Phân hệ Học vụ
            </h4>
            <ul className="space-y-1.5 text-xs font-medium text-[#4A5F75]">
              <li>
                <Link to="/courses" className="inline-flex items-center gap-1.5 hover:text-[#F58B05] transition-colors">
                  <BookOpen className="h-3.5 w-3.5 text-[#7FBBDD]" />
                  <span>Không gian Môn học &amp; Đề cương</span>
                </Link>
              </li>
              <li>
                <Link to="/profile" className="inline-flex items-center gap-1.5 hover:text-[#F58B05] transition-colors">
                  <User className="h-3.5 w-3.5 text-[#7FBBDD]" />
                  <span>Hồ sơ Định danh (MSSV / Mã GV)</span>
                </Link>
              </li>
              <li>
                <span className="inline-flex items-center gap-1.5 text-[#4A5F75]">
                  <GraduationCap className="h-3.5 w-3.5 text-[#F58B05]" />
                  <span>Chuẩn đầu ra (CLO) &amp; Bảng điểm TT08</span>
                </span>
              </li>
            </ul>
          </div>

          {/* Column 3: System Reliability */}
          <div className="space-y-2 md:text-right">
            <h4 className="font-mm-display text-xs font-bold uppercase tracking-wider text-[#0F2236]">
              Vận hành &amp; Bảo mật
            </h4>
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 border border-[#7FBBDD]/60 shadow-sm text-xs font-semibold text-[#0F2236]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
              <span>Hệ thống Khảo thí Trực tuyến Sẵn sàng</span>
            </div>
            <p className="text-[11px] text-[#4A5F75] flex items-center md:justify-end gap-1 mt-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#F58B05]" />
              <span>Bản quyền &copy; 2026 ADLAS Learning Platform</span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};
