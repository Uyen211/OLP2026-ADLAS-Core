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
import { BookOpen, CheckCircle2, Eye, Layers, Link2, PenTool, PlayCircle, ShieldCheck } from "lucide-react";

interface LandingStageWhyPipelineProps {
  activeStage: number;
}

const PIPELINE_STEPS = [
  {
    id: "line0",
    label: "Khởi tạo & Thiết lập môn học",
    icon: BookOpen,
    flow: ["Đề cương", "LO & Bloom", "Join Code", "Sổ điểm 4 nhóm"],
    body: (
      <p>
        Soạn đề cương (1–6 tín chỉ), thiết lập danh mục LO theo thang Bloom, nhập danh sách
        sinh viên từ Excel hoặc cấp mã tham gia lớp 6 ký tự (<code>Join Code</code>), cấu hình
        Sổ điểm 4 nhóm cố định (<code>Chuyên cần</code>, <code>Bài tập</code>,{" "}
        <code>Giữa kỳ</code>, <code>Cuối kỳ</code>).
      </p>
    ),
  },
  {
    id: "line1",
    label: "Học tập Tương tác & Điểm danh",
    icon: PlayCircle,
    flow: ["Học liệu theo tuần", "Điểm dừng", "Socratic AI", "QR + PIN"],
    body: (
      <p>
        Học liệu phân theo tuần với điều kiện tiên quyết; Video/PDF có điểm dừng kiểm tra nhận
        thức; Trợ lý Socratic AI đồng hành gợi mở theo từng trang tài liệu; Điểm danh tại lớp
        bằng QR xoay 30 giây + PIN 6 ký tự kèm quản lý đơn xin phép.
      </p>
    ),
  },
  {
    id: "line2",
    label: "Đánh giá Thực lực & Khảo thí An toàn",
    icon: ShieldCheck,
    flow: ["Nộp bài / Thi", "Cam kết liêm chính", "Phòng vấn đáp Viva", "Tự động lưu 2 tầng"],
    body: (
      <>
        <p style={{ marginTop: 8 }}>
          <strong>Nhánh Bài tập &amp; Đồ án nhóm:</strong> Lập nhóm/đề tài, đánh giá chéo thành
          viên, ký cam kết liêm chính GenAI, nộp bài đa phiên bản/GitHub snapshot và phỏng vấn{" "}
          <strong>Viva Sandbox</strong> khóa dán Clipboard.
        </p>
        <p style={{ marginTop: 8 }}>
          <strong>Nhánh Thi trực tuyến:</strong> Ngân hàng đề đóng băng Snapshot, phòng thi bảo mật
          PIN, lưu bài tự động 2 tầng (<code>localStorage</code> + Server theo <code>seq_num</code>)
          chống mất bài khi rớt mạng, tự khóa gia sư AI trong giờ thi.
        </p>
      </>
    ),
  },
  {
    id: "line3",
    label: "Chấm điểm SpeedGrader & Sổ điểm Chính xác",
    icon: PenTool,
    flow: ["Buồng chấm bài tập", "Gợi ý AI", "Giảng viên quyết định", "Khóa sổ"],
    body: (
      <p>
        Buồng lái <strong>SpeedGrader 2 cột</strong> xem trước bài nộp song song biên bản Viva và
        gợi ý điểm AI theo Rubric/LO (giảng viên nắm quyền quyết định cuối cùng); kiểm tra điểm
        liệt Hurdle; khóa sổ Poka-yoke và xuất Bảng điểm 2-Sheet chuẩn Bộ GD&amp;ĐT.
      </p>
    ),
  },
];

export const LandingStageWhyPipeline: React.FC<LandingStageWhyPipelineProps> = ({ activeStage }) => {
  const [flipped, setFlipped] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [pipeTab, setPipeTab] = useState(0);

  const toggleFlip = (idx: 0 | 1 | 2) => {
    setFlipped((prev) => {
      const next: [boolean, boolean, boolean] = [...prev];
      next[idx] = !next[idx];
      return next;
    });
  };

  const activeStep = PIPELINE_STEPS[pipeTab];

  return (
    <>
      <section className={`stage ${activeStage === 1 ? "active" : ""}`} id="why">
        <div className="stage-inner">
          <p className="kick">Thách thức của đào tạo đại học trước làn sóng GenAI</p>
          <h2>Bài toán &amp; Giá trị cốt lõi</h2>
          <div className="flips">
            <button type="button" className="flip" aria-pressed={flipped[0]} onClick={() => toggleFlip(0)}>
              <span className="face front">
                <Eye className="h-12 w-12 text-[#1372dc]" aria-hidden="true" />
                <small>Thách thức</small>
                <b>Khó xác thực thực lực</b>
                <span>Sinh viên nộp bài tập/mã nguồn có sự hỗ trợ của AI nhưng giảng viên thiếu công cụ kiểm chứng mức độ hiểu bản chất.</span>
                <i>Xem lời giải ↻</i>
              </span>
              <span className="face back">
                <ShieldCheck className="h-12 w-12 text-[#fff3b0]" aria-hidden="true" />
                <small>ADLAS giải quyết</small>
                <b>Minh bạch hóa GenAI thay vì cấm đoán cực đoan</b>
                <span>Sinh viên ký Cam kết liêm chính học thuật, khai báo <code>%</code> tự làm và công cụ AI sử dụng; sau khi nộp bài sẽ bước vào <strong>Viva Sandbox</strong> để vấn đáp trực tiếp dựa trên chính bài làm của mình.</span>
                <i>↻ Quay lại</i>
              </span>
            </button>

            <button type="button" className="flip" aria-pressed={flipped[1]} onClick={() => toggleFlip(1)}>
              <span className="face front">
                <PlayCircle className="h-12 w-12 text-[#1372dc]" aria-hidden="true" />
                <small>Thách thức</small>
                <b>Học liệu thụ động</b>
                <span>Video và slide tĩnh khó kiểm soát việc sinh viên có thực sự theo dõi và tiếp thu kiến thức hay không.</span>
                <i>Xem lời giải ↻</i>
              </span>
              <span className="face back">
                <Layers className="h-12 w-12 text-[#fff3b0]" aria-hidden="true" />
                <small>ADLAS giải quyết</small>
                <b>Học tập chủ động gắn Chuẩn đầu ra (LO) &amp; Bloom</b>
                <span>Mọi học liệu, điểm dừng Video/Slide, câu hỏi thi và tiêu chí Rubric đều liên kết chặt chẽ với LO theo 6 mức độ nhận thức Bloom.</span>
                <i>↻ Quay lại</i>
              </span>
            </button>

            <button type="button" className="flip" aria-pressed={flipped[2]} onClick={() => toggleFlip(2)}>
              <span className="face front">
                <Link2 className="h-12 w-12 text-[#1372dc]" aria-hidden="true" />
                <small>Thách thức</small>
                <b>Rời rạc công cụ</b>
                <span>Điểm danh, học liệu, nộp bài, thi trực tuyến, sổ điểm và phân tích chuẩn đầu ra (LO) nằm ở nhiều hệ thống tách rời.</span>
                <i>Xem lời giải ↻</i>
              </span>
              <span className="face back">
                <CheckCircle2 className="h-12 w-12 text-[#fff3b0]" aria-hidden="true" />
                <small>ADLAS giải quyết</small>
                <b>Khép kín vòng đời môn học trên một nền tảng</b>
                <span>Đồng bộ tự động từ điểm danh QR, bài tập, khảo thí trực tuyến đến Sổ điểm 4 nhóm và Bản đồ nhiệt lỗ hổng kiến thức.</span>
                <i>↻ Quay lại</i>
              </span>
            </button>
          </div>
        </div>
      </section>

      <section className={`stage ${activeStage === 2 ? "active" : ""}`} id="pipeline">
        <div className="stage-inner">
          <p className="kick">4 chặng, một nền tảng</p>
          <h2>Vòng đời Vận hành Khép kín</h2>
          <div className="tabs">
            <div className="tablist line" role="tablist">
              <div
                className="line-progress"
                style={{ width: `${(pipeTab / (PIPELINE_STEPS.length - 1)) * 75}%` }}
                aria-hidden="true"
              />
              {PIPELINE_STEPS.map((st, idx) => {
                const Icon = st.icon;
                return (
                  <button
                    key={st.id}
                    type="button"
                    role="tab"
                    className="tab"
                    aria-selected={pipeTab === idx}
                    onClick={() => setPipeTab(idx)}
                  >
                    <span className="dot">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <b>{idx + 1}</b>
                    <span>{st.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="panel" role="tabpanel" key={activeStep.id}>
              <h3>{activeStep.label}</h3>
              <div className="flow">
                {activeStep.flow.map((item) => (
                  <span key={item}>{item}</span>
                ))}
              </div>
              <div className="body">{activeStep.body}</div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
