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

export interface LandingHighlightItem {
  title: string;
  desc: string;
}

export interface LandingChapter {
  id: string;
  navLabel: string;
  kicker: string;
  title: string;
  desc: string;
  highlights: string[];
  cards: LandingHighlightItem[];
}

export const HERO_VALUE_PILLS = [
  "29 Use Cases hoàn chỉnh",
  "Socratic AI gợi mở tư duy",
  "Viva Sandbox vấn đáp độc bản",
  "Sổ điểm chuẩn TT 08 & khóa sổ Poka-yoke",
];

export const LANDING_CHAPTERS: LandingChapter[] = [
  {
    id: "pipeline",
    navLabel: "Vòng đời",
    kicker: "Vòng đời vận hành khép kín · EBAF",
    title: "Từ học liệu đến sổ điểm chuẩn xác.",
    desc: "ADLAS kết nối quản trị học vụ, học liệu tương tác cùng Socratic AI, phỏng vấn Viva Sandbox, khảo thí an toàn và sổ điểm Thông tư 08/2021/TT-BGDĐT trên một nền tảng mở thống nhất.",
    highlights: [
      "Minh bạch hóa GenAI",
      "Gắn Chuẩn đầu ra LO & Bloom",
      "Khép kín dữ liệu học vụ",
    ],
    cards: [
      {
        title: "1. Khởi tạo & Đề cương",
        desc: "Đề cương 1–6 tín chỉ, danh mục LO theo thang Bloom, nhập DSSV Excel, Join Code 6 ký tự và Sổ điểm 4 nhóm cố định.",
      },
      {
        title: "2. Học tập & Điểm danh QR 30s",
        desc: "Học liệu tuần có tiên quyết, điểm dừng Video/PDF, Socratic AI theo trang và điểm danh QR xoay 30 giây chống gian lận.",
      },
      {
        title: "3. Bài tập, Viva & Khảo thí",
        desc: "Cam kết liêm chính GenAI, nộp bài GitHub/đa tệp, vấn đáp Viva khóa dán và phòng thi Autosave 2 tầng.",
      },
      {
        title: "4. SpeedGrader & Sổ điểm TT 08",
        desc: "Buồng lái chấm điểm 2 cột, gợi ý AI theo Rubric/LO, kiểm tra điểm liệt Hurdle, khóa sổ Poka-yoke & xuất Excel 2-Sheet.",
      },
    ],
  },
  {
    id: "roles",
    navLabel: "Vai trò",
    kicker: "Giải pháp đa vai trò · 29 Use Cases",
    title: "Thiết kế cho Giảng viên, Sinh viên & Quản trị.",
    desc: "Mỗi vai trò sở hữu không gian làm việc chuyên biệt, đồng bộ dữ liệu theo thời gian thực và đảm bảo tính minh bạch học thuật.",
    highlights: [
      "SpeedGrader 2 cột & Heatmap",
      "Radar 4 trục & Autosave 2 tầng",
      "Kiểm soát Gateway & Audit Log",
    ],
    cards: [
      {
        title: "Giảng viên (Lecturer)",
        desc: "Nhân bản môn mẫu, AI gợi ý checkpoint theo Bloom, chấm bài SpeedGrader kèm biên bản Viva, xem Bản đồ nhiệt Tuần × LO & danh sách At-Risk.",
      },
      {
        title: "Sinh viên (Student)",
        desc: "Học tuần tự cùng Gia sư Socratic 24/7, ký cam kết AI, vấn đáp Viva độc bản, thi trực tuyến chống mất bài và theo dõi Radar 4 trục năng lực.",
      },
      {
        title: "Quản trị viên (Admin)",
        desc: "Quản lý định danh & thu hồi phiên JWT, cấu hình Rate Limit trên Kong Gateway, giám sát pgvector, MinIO, Outbox/DLQ và duyệt mở khóa sổ điểm.",
      },
    ],
  },
  {
    id: "architecture",
    navLabel: "Mã nguồn mở",
    kicker: "DX-OS Open-Core · MIT License · FAQ",
    title: "Kiến trúc mở, tin cậy & minh bạch.",
    desc: "Phân tách 2 tầng rõ ràng, tính toán sổ điểm bằng Decimal chính xác 2 chữ số thập phân, giữ quyền quyết định tối thượng cho giảng viên.",
    highlights: [
      "Giấy phép MIT (OLP 2026)",
      "Self-hosted Docker nhẹ nhàng",
      "Chuẩn Thông tư 08/2021/TT-BGDĐT",
    ],
    cards: [
      {
        title: "AI có thay thế giảng viên chấm điểm?",
        desc: "Không. AI chỉ trích xuất bằng chứng và đề xuất điểm tham khảo theo Rubric/LO; giảng viên giữ toàn quyền chỉnh sửa và phê duyệt cuối cùng.",
      },
      {
        title: "Mất mạng lúc đang thi trực tuyến?",
        desc: "Bài làm được lưu liên tục tại trình duyệt (localStorage) và tự đồng bộ lên máy chủ theo số thứ tự seq_num ngay khi có kết nối.",
      },
      {
        title: "Chính sách GenAI khi làm bài tập?",
        desc: "Phân mức GREEN / YELLOW / RED, yêu cầu cam kết liêm chính, khai báo % tự làm và kiểm chứng thực lực qua Viva Sandbox.",
      },
    ],
  },
];
