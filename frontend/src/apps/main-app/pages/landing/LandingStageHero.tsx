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

import React from "react";
import { BookOpen, MessageSquare, Mic, Table2 } from "lucide-react";

interface LandingStageHeroProps {
  active: boolean;
  isAuthenticated: boolean;
  onOpenAuth: (mode: "login" | "register") => void;
  onJumpStage: (idx: number) => void;
}

export const LandingStageHero: React.FC<LandingStageHeroProps> = ({
  active,
  isAuthenticated,
  onOpenAuth,
  onJumpStage,
}) => {
  return (
    <section className={`stage ${active ? "active" : ""}`} id="top">
      <div className="stage-inner">
        <div className="hero2">
          <div className="hcopy">
            <span className="eyebrow">
              DX-OS Open-Core · Khung đánh giá EBAF · Mã nguồn mở MIT (OLP 2026)
            </span>
            <h1>
              Học tập Tương tác &amp; Thẩm định Năng lực Đa chiều{" "}
              <em>trong Kỷ nguyên GenAI</em>
            </h1>
            <p className="lead">
              ADLAS kết hợp quản trị học vụ, học liệu tương tác cùng trợ lý Socratic AI,
              phỏng vấn vấn đáp độc bản (Viva Sandbox), khảo thí an toàn và sổ điểm chuẩn
              Thông tư 08/2021/TT-BGDĐT trên một nền tảng mã nguồn mở thống nhất.
            </p>
            <div className="cta-row">
              <button
                type="button"
                className="btn primary"
                onClick={() => onOpenAuth("login")}
              >
                {isAuthenticated ? "Vào không gian học" : "Đăng nhập hệ thống"}
              </button>
              {!isAuthenticated && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => onOpenAuth("register")}
                >
                  Đăng ký tài khoản
                </button>
              )}
              <button
                type="button"
                className="btn ghost"
                onClick={() => onJumpStage(2)}
              >
                Khám phá quy trình đánh giá →
              </button>
            </div>
          </div>

          <div className="orbit">
            <div className="ring" />
            <div className="core">ADLAS</div>
            <ul>
              <li className="node n0">
                <BookOpen className="h-7 w-7 shrink-0 text-[#0a52c4]" aria-hidden="true" />
                <div>
                  <b>29 Use Cases</b>
                  <span>hoàn chỉnh từ học liệu đến sổ điểm</span>
                </div>
              </li>
              <li className="node n1">
                <MessageSquare className="h-7 w-7 shrink-0 text-[#0a52c4]" aria-hidden="true" />
                <div>
                  <b>Socratic AI</b>
                  <span>gợi mở tư duy, kiên quyết không giải hộ</span>
                </div>
              </li>
              <li className="node n2">
                <Mic className="h-7 w-7 shrink-0 text-[#0a52c4]" aria-hidden="true" />
                <div>
                  <b>Viva Sandbox</b>
                  <span>vấn đáp độc bản xác thực thực lực sau nộp bài</span>
                </div>
              </li>
              <li className="node n3">
                <Table2 className="h-7 w-7 shrink-0 text-[#0a52c4]" aria-hidden="true" />
                <div>
                  <b>Sổ điểm chuẩn TT 08</b>
                  <span>
                    tính toán chính xác bằng <code>Decimal</code> &amp; khóa sổ Poka-yoke
                  </span>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
