// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core
//
// SPDX-License-Identifier: MIT
// @version   1.0.1
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/TLU_TNU
// This software is open-source under the MIT License for unrestricted educational reuse.

import React from "react";
import { ExternalLink, GitBranch, GraduationCap, Scale } from "lucide-react";
import { AdlasLogo } from "../ui/AdlasLogo";

const REPO_URL = "https://github.com/Uyen211/OLP2026-ADLAS-Core";

export const AppFooter: React.FC = () => {
  return (
    <footer className="mt-10 border-t border-[rgba(2,132,199,0.14)] bg-white/70 backdrop-blur-md">
      <div className="mx-auto max-w-[1680px] 2xl:max-w-[1840px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3 items-start text-xs text-[#475569]">
          {/* Cột 1: Giới thiệu nền tảng */}
          <div className="space-y-2">
            <AdlasLogo size={30} darkText={true} />
            <p className="leading-relaxed max-w-sm">
              Nền tảng Quản lý Học tập &amp; Hỗ trợ Đánh giá Năng lực Sinh viên.
            </p>
          </div>

          {/* Cột 2: Tác giả & Cuộc thi */}
          <div className="space-y-1.5">
            <h4 className="font-display text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
              Tác giả &amp; Cuộc thi
            </h4>
            <p className="flex items-center gap-1.5 font-medium text-[#0F172A]">
              <GraduationCap className="h-3.5 w-3.5 text-[#0284C7]" aria-hidden="true" />
              <span>Đội thi TLU-TNU (Trường Đại học Thủy Lợi)</span>
            </p>
            <p>Olympic Tin học Sinh viên Việt Nam (OLP) 2026 — Khối Phần mềm Nguồn Mở.</p>
            <p className="text-[11px] text-[#64748B]">Phiên bản phát hành: v1.0.0</p>
          </div>

          {/* Cột 3: Nguồn mở & Pháp lý */}
          <div className="space-y-1.5">
            <h4 className="font-display text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
              Nguồn mở &amp; Pháp lý
            </h4>
            <p className="flex items-center gap-1.5 font-medium text-[#0F172A]">
              <Scale className="h-3.5 w-3.5 text-[#0284C7]" aria-hidden="true" />
              <span>Giấy phép: MIT License (OSI-Approved)</span>
            </p>
            <div className="pt-0.5">
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#0284C7] hover:underline"
              >
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kho mã nguồn (GitHub)</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-5 border-t border-slate-200/80 pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
          <span>Copyright (c) 2026 TLU-TNU · Phát hành tự do theo giấy phép MIT.</span>
          <span>100% Open Source · Zero Cloud Lock-in</span>
        </div>
      </div>
    </footer>
  );
};
