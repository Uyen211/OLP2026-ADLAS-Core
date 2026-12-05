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

import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Sparkles } from "lucide-react";
import { AdlasLogo } from "../../../../components/ui/AdlasLogo";
import { LandingSkyCanvas } from "../landing/LandingSkyCanvas";
import "../landing/landing.css";

interface ShinkaiAuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}

export const ShinkaiAuthLayout: React.FC<ShinkaiAuthLayoutProps> = ({
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = "max-w-[440px]",
}) => {
  const [uiOn, setUiOn] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setUiOn(true), 60);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="adlas-landing2">
      <LandingSkyCanvas warped={true} storyStage={0} />

      <div className={`ui ${uiOn ? "on" : ""}`}>
        <header>
          <Link to="/" aria-label="Về trang giới thiệu ADLAS">
            <AdlasLogo size={36} darkText={false} />
          </Link>
          <nav aria-label="Điều hướng xác thực">
            <Link to="/" className="pill gap-1.5">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Trang giới thiệu</span>
            </Link>
          </nav>
        </header>

        <main className="fixed inset-0 z-20 flex items-center justify-center overflow-y-auto px-4 pt-20 pb-8 pointer-events-auto">
          <div className={`book-page-card ${maxWidthClass}`}>
            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400e]">
              <Sparkles className="h-3 w-3 text-[#d97706]" aria-hidden="true" />
              <span>Trang sách tri thức · ADLAS</span>
            </div>
            <h1 className="text-[22px] font-bold leading-tight tracking-tight text-[#0c1733]">
              {title}
            </h1>
            <p className="mt-1 mb-4 text-[13px] text-slate-600">{subtitle}</p>

            <div className="space-y-4 text-left">{children}</div>

            {footer && (
              <div className="mt-5 border-t border-sky-100 pt-3.5 text-center text-xs text-slate-600">
                {footer}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
