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
    q: "ADLAS có thay thế giảng viên trong việc chấm điểm không?",
    a: (
      <>
        Không. AI chỉ đóng vai trò trợ lý trích xuất bằng chứng và đề xuất điểm tham khảo theo
        Rubric/LO; giảng viên luôn giữ quyền quyết định, chỉnh sửa và phê duyệt cuối cùng.
      </>
    ),
  },
  {
    q: "Khi mất kết nối Internet lúc đang thi trực tuyến thì sao?",
    a: (
      <>
        Bài làm của sinh viên được lưu liên tục tại trình duyệt (<code>localStorage</code>) và
        đồng bộ lên máy chủ theo số thứ tự (<code>seq_num</code>) ngay khi có mạng trở lại.
      </>
    ),
  },
  {
    q: "Hệ thống có chặn hoàn toàn sinh viên dùng AI khi làm bài tập không?",
    a: (
      <>
        ADLAS áp dụng cơ chế phân mức sử dụng AI (<code>GREEN</code> / <code>YELLOW</code> /{" "}
        <code>RED</code>), yêu cầu cam kết liêm chính, khai báo <code>%</code> tự làm và kiểm
        chứng lại sự thấu hiểu qua phiên vấn đáp Viva Sandbox.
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
                    <p>Nhân bản đề cương từ môn mẫu, nhập DSSV Excel có kiểm tra lỗi dòng, điểm danh QR động 30s và tự động cảnh báo ngưỡng cấm thi (20%).</p>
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
                    <h4>Chẩn đoán sư phạm trực quan</h4>
                    <p>Theo dõi <strong>Bản đồ nhiệt lỗ hổng kiến thức (Tuần × LO)</strong>, nhận diện danh sách sinh viên có nguy cơ (<code>At-Risk</code>) để gửi nhắc nhở kịp thời.</p>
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
                    <p>Theo dõi schema PostgreSQL, tái lập chỉ mục <code>pgvector</code>, quản lý bucket MinIO, dọn tệp mồ côi, sao lưu <code>pg_dump</code> và xử lý hàng đợi Outbox / Dead-Letter Queue kèm nhật ký kiểm toán bất biến.</p>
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
              <h3>Kiến trúc 2 Tầng Open-Core</h3>
              <div className="tier t2">Tầng 2 · Nghiệp vụ LMS/EBAF</div>
              <div className="tier t1">Tầng 1 · Hạ tầng quản trị &amp; biên mạng</div>
              <div className="tier t0">Docker</div>
              <p>Tách biệt rõ Tầng 1 (Hạ tầng quản trị &amp; biên mạng) và Tầng 2 (Nghiệp vụ LMS/EBAF), vận hành gọn nhẹ qua Docker.</p>
            </article>
            <article className="card">
              <div className="big">MIT</div>
              <h3>Giấy phép MIT (<code>SPDX-License-Identifier: MIT</code>)</h3>
              <p>Tự do triển khai, tùy biến và tái sử dụng cho mục đích giáo dục và nghiên cứu.</p>
            </article>
            <article className="card">
              <h3>Chuẩn mực Học vụ Việt Nam</h3>
              <div className="grades"><span>A</span><span>B</span><span>C</span><span>D</span><span>F</span></div>
              <p>Hỗ trợ đầy đủ thang điểm hệ 10, hệ 4, điểm chữ <code>A..F</code>, quy tắc điểm liệt Hurdle và xuất bảng điểm Excel 2-Sheet theo Thông tư 08/2021/TT-BGDĐT.</p>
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
          <p className="foot">© 2026 ADLAS Team · OLP 2026 Open Source Software Track · MIT</p>
        </div>
      </section>
    </>
  );
};
