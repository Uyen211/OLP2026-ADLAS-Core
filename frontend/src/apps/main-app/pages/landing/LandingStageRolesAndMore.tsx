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
import { BarChart3, BookOpen, Layers, Link2, Mic, PenTool, PlayCircle, ShieldCheck, Users } from "lucide-react";

interface LandingStageRolesAndMoreProps {
  activeStage: number;
  isAuthenticated: boolean;
  onOpenAuth: (mode: "login" | "register") => void;
}

const FAQ_ITEMS = [
  {
    q: "A!HOC có thay thế giảng viên trong việc chấm điểm không?",
    a: (
      <>
        Không. AI chỉ đóng vai trò trợ lý trích xuất bằng chứng và đề xuất điểm tham khảo theo
        thang tiêu chí của giảng viên; giảng viên luôn giữ quyền quyết định và phê duyệt cuối cùng.
      </>
    ),
  },
  {
    q: "Khi mất kết nối Internet lúc đang thi trực tuyến thì sao?",
    a: (
      <>
        Bài làm của sinh viên được lưu liên tục ngay trên trình duyệt và tự động đồng bộ lên máy
        chủ ngay khi kết nối mạng ổn định trở lại.
      </>
    ),
  },
  {
    q: "Hệ thống có chặn hoàn toàn sinh viên dùng AI khi làm bài tập không?",
    a: (
      <>
        A!HOC khuyến khích sử dụng AI minh bạch: sinh viên ký cam kết liêm chính, khai báo mức độ
        tự làm và kiểm chứng lại sự thấu hiểu qua phiên vấn đáp ngắn sau khi nộp bài.
      </>
    ),
  },
];

export const LandingStageRolesAndMore: React.FC<LandingStageRolesAndMoreProps> = ({
  activeStage,
  isAuthenticated,
  onOpenAuth,
}) => {
  const [roleTab, setRoleTab] = useState(0);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  return (
    <>
      <section className={`stage ${activeStage === 3 ? "active" : ""}`} id="roles">
        <div className="stage-inner">
          <p className="kick">Dành cho ai?</p>
          <h2>Giải pháp theo Vai trò Người dùng</h2>
          <div className="tabs">
            <div className="tablist seg" role="tablist">
              <button type="button" role="tab" className="tab" aria-selected={roleTab === 0} onClick={() => setRoleTab(0)}>
                <PenTool className="h-5 w-5" aria-hidden="true" />
                <span>Giảng viên (<code>Lecturer</code>)</span>
              </button>
              <button type="button" role="tab" className="tab" aria-selected={roleTab === 1} onClick={() => setRoleTab(1)}>
                <BookOpen className="h-5 w-5" aria-hidden="true" />
                <span>Sinh viên (<code>Student</code>)</span>
              </button>
              <button type="button" role="tab" className="tab" aria-selected={roleTab === 2} onClick={() => setRoleTab(2)}>
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                <span>Quản trị viên (<code>Admin</code>)</span>
              </button>
            </div>

            {roleTab === 0 && (
              <div className="panel" role="tabpanel">
                <div className="tiles c4">
                  <article className="tile">
                    <div className="tile-icon"><Users className="h-6 w-6" /></div>
                    <h4>Quản trị lớp học gọn nhẹ</h4>
                    <p>Nhân bản đề cương từ môn mẫu, nhập danh sách sinh viên từ Excel, điểm danh QR đổi mới mỗi 30 giây và tự động cảnh báo ngưỡng vắng mặt (20%).</p>
                  </article>
                  <article className="tile">
                    <div className="tile-icon"><BookOpen className="h-6 w-6" /></div>
                    <h4>Biên tập học liệu thông minh</h4>
                    <p>Bóc tách nội dung PDF/Slide, để AI gợi ý câu hỏi điểm dừng theo ma trận Bloom và duyệt nhanh bằng 1 cú nhấp.</p>
                  </article>
                  <article className="tile">
                    <div className="tile-icon"><PenTool className="h-6 w-6" /></div>
                    <h4>Chấm bài tập trung với SpeedGrader</h4>
                    <p>Xem trước mã nguồn/PDF/DOCX, đối chiếu biên bản vấn đáp Viva, sử dụng đề xuất điểm AI theo Rubric 4 mức và chỉnh điểm từng thành viên nhóm.</p>
                  </article>
                  <article className="tile">
                    <div className="tile-icon"><BarChart3 className="h-6 w-6" /></div>
                    <h4>Phân tích mức độ nắm bài trực quan</h4>
                    <p>Theo dõi <strong>Bản đồ mức độ nắm bài theo tuần</strong>, nhận diện sớm danh sách sinh viên cần hỗ trợ để gửi nhắc nhở ôn tập kịp thời.</p>
                  </article>
                </div>
              </div>
            )}

            {roleTab === 1 && (
              <div className="panel" role="tabpanel">
                <div className="tiles c4">
                  <article className="tile">
                    <div className="tile-icon"><PlayCircle className="h-6 w-6" /></div>
                    <h4>Lộ trình học tập rõ ràng</h4>
                    <p>Mở khóa bài học tuần tự, vừa xem video/slide vừa trả lời điểm dừng củng cố kiến thức, hỏi đáp trực tiếp với Trợ lý Socratic AI 24/7.</p>
                  </article>
                  <article className="tile">
                    <div className="tile-icon"><ShieldCheck className="h-6 w-6" /></div>
                    <h4>Nộp bài &amp; Thi cử an tâm</h4>
                    <p>Ký cam kết minh bạch, theo dõi lịch sử các phiên bản đã nộp và điểm/nhận xét từ giảng viên; làm bài thi trực tuyến không lo mất dữ liệu nhờ cơ chế Autosave 2 tầng.</p>
                  </article>
                  <article className="tile">
                    <div className="tile-icon"><Mic className="h-6 w-6" /></div>
                    <h4>Thể hiện năng lực qua Viva Sandbox</h4>
                    <p>Trả lời các câu hỏi vấn đáp độc bản xoay quanh chính sản phẩm mình làm ra.</p>
                  </article>
                  <article className="tile">
                    <div className="tile-icon"><BarChart3 className="h-6 w-6" /></div>
                    <h4>Theo dõi tiến độ &amp; Điểm số minh bạch</h4>
                    <p>Bảng việc cần làm đếm ngược hạn nộp, biểu đồ mạng nhện <strong>Radar 4 trục năng lực</strong> và bảng điểm chi tiết theo 4 nhóm thành phần.</p>
                  </article>
                </div>
              </div>
            )}

            {roleTab === 2 && (
              <div className="panel" role="tabpanel">
                <div className="tiles c3">
                  <article className="tile">
                    <div className="tile-icon"><Users className="h-6 w-6" /></div>
                    <h4>Kiểm soát định danh &amp; Phiên</h4>
                    <p>Quản lý tài khoản, phân quyền RBAC và thu hồi phiên đăng nhập tức thời.</p>
                  </article>
                  <article className="tile">
                    <div className="tile-icon"><Link2 className="h-6 w-6" /></div>
                    <h4>Giám sát Biên mạng &amp; Lưu lượng</h4>
                    <p>Theo dõi API Gateway, cấu hình Rate Limiting linh hoạt (chế độ thường / chế độ thi) và quản lý IP Whitelist.</p>
                  </article>
                  <article className="tile">
                    <div className="tile-icon"><Layers className="h-6 w-6" /></div>
                    <h4>Quản trị Dữ liệu &amp; Hạ tầng</h4>
                    <p>Giám sát cơ sở dữ liệu, chỉ mục tìm kiếm học liệu, lưu trữ tệp bài giảng, sao lưu định kỳ và nhật ký kiểm toán hệ thống.</p>
                  </article>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className={`stage ${activeStage === 4 ? "active" : ""}`} id="architecture">
        <div className="stage-inner">
          <p className="kick">Mở từ lõi</p>
          <h2>Điểm nhấn Kiến trúc &amp; Cam kết Mã nguồn Mở</h2>
          <div className="bento">
            <article className="card">
              <h3>Kiến trúc 2 Tầng Rõ ràng</h3>
              <div className="tier t2">Tầng 2 · Học tập, Khảo thí &amp; Đánh giá</div>
              <div className="tier t1">Tầng 1 · Hạ tầng quản trị &amp; An ninh</div>
              <div className="tier t0">Docker</div>
              <p>Tách biệt rõ lớp hạ tầng quản trị với nghiệp vụ giảng dạy – học tập, dễ dàng triển khai trọn gói qua Docker.</p>
            </article>
            <article className="card">
              <div className="big">MIT</div>
              <h3>Giấy phép Mã nguồn Mở MIT</h3>
              <p>Các trường đại học và giảng viên có thể tự do triển khai, tùy biến và tái sử dụng cho mục đích đào tạo.</p>
            </article>
            <article className="card">
              <h3>Chuẩn mực Học vụ Việt Nam</h3>
              <div className="grades"><span>A</span><span>B</span><span>C</span><span>D</span><span>F</span></div>
              <p>Hỗ trợ đầy đủ thang điểm hệ 10, hệ 4, điểm chữ <code>A..F</code>, điều kiện điểm liệt và xuất bảng điểm Excel chuẩn quy chế đại học Việt Nam.</p>
            </article>
          </div>
        </div>
      </section>

      <section className={`stage ${activeStage === 5 ? "active" : ""}`} id="faq">
        <div className="stage-inner">
          <p className="kick">Hỏi nhanh, đáp gọn</p>
          <h2>Câu hỏi Thường gặp</h2>
          <div className="chat">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <details key={item.q} open={isOpen}>
                  <summary
                    onClick={(e) => {
                      e.preventDefault();
                      setOpenFaqIdx((prev) => (prev === idx ? null : idx));
                    }}
                  >
                    {item.q}
                  </summary>
                  {isOpen && (
                    <div className="ans">
                      <span className="ava">A</span>
                      <p>{item.a}</p>
                    </div>
                  )}
                </details>
              );
            })}
          </div>
        </div>
      </section>

      <section className={`stage ${activeStage === 6 ? "active" : ""}`} id="start">
        <div className="stage-inner">
          <h2>Sẵn sàng nâng tầm trải nghiệm dạy – học và đánh giá năng lực?</h2>
          <div className="cta-row">
            <button type="button" className="btn primary" onClick={() => onOpenAuth("login")}>
              {isAuthenticated ? "Vào không gian học" : "Bắt đầu đăng nhập"}
            </button>
            {!isAuthenticated && (
              <button type="button" className="btn" onClick={() => onOpenAuth("register")}>
                Tạo tài khoản mới
              </button>
            )}
          </div>
          <p className="foot">© 2026 A!HOC Team · Nền tảng Học tập &amp; Đánh giá Năng lực · MIT</p>
        </div>
      </section>
    </>
  );
};
