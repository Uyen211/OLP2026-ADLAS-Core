// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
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
              Nền tảng học tập &amp; đánh giá năng lực mã nguồn mở · Giấy phép MIT
            </span>
            <h1>
              Học tập Tương tác &amp; Đánh giá Thực chất{" "}
              <em>trong Kỷ nguyên AI</em>
            </h1>
            <p className="lead">
              A!HOC kết nối trọn vẹn giảng dạy, học liệu tương tác với gia sư AI gợi mở tư duy,
              phòng vấn đáp sau nộp bài, thi trực tuyến an toàn và sổ điểm tự động chuẩn quy chế đại học.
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
                Khám phá quy trình →
              </button>
            </div>
          </div>

          <div className="orbit">
            <div className="ring" />
            <div className="core">A!HOC</div>
            <ul>
              <li className="node n0">
                <BookOpen className="h-7 w-7 shrink-0 text-[#0a52c4]" aria-hidden="true" />
                <div>
                  <b>Chu trình Khép kín</b>
                  <span>từ thiết lập đề cương, học liệu đến xuất bảng điểm</span>
                </div>
              </li>
              <li className="node n1">
                <MessageSquare className="h-7 w-7 shrink-0 text-[#0a52c4]" aria-hidden="true" />
                <div>
                  <b>Gia sư AI Gợi mở</b>
                  <span>đồng hành từng bước, kiên quyết không giải bài hộ</span>
                </div>
              </li>
              <li className="node n2">
                <Mic className="h-7 w-7 shrink-0 text-[#0a52c4]" aria-hidden="true" />
                <div>
                  <b>Vấn đáp Sau nộp bài</b>
                  <span>hỏi đáp trực tiếp trên chính bài làm để xác thực năng lực</span>
                </div>
              </li>
              <li className="node n3">
                <Table2 className="h-7 w-7 shrink-0 text-[#0a52c4]" aria-hidden="true" />
                <div>
                  <b>Sổ điểm Chuẩn Quy chế</b>
                  <span>
                    tính điểm chính xác hệ 10, hệ 4, điểm chữ và khóa sổ an toàn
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
