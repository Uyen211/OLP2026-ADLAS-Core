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

export interface HelpTopic {
  title: string;
  summary: string;
  steps: string[];
  shortcuts: string[];
}

export function resolveHelpTopic(pathname: string): HelpTopic {
  if (pathname.includes("/speedgrader")) {
    return {
      title: "Trợ giúp — Buồng chấm SpeedGrader",
      summary: "Xem bài nộp ở cột trái và đối chiếu minh chứng Viva, đề xuất điểm AI ở cột phải để chấm điểm chính xác.",
      steps: [
        "Chọn sinh viên hoặc nhóm cần chấm ở thanh điều hướng phía trên.",
        "Mở tệp mã nguồn, PDF hoặc tài liệu ở cột trái để kiểm tra bài làm.",
        "Chuyển sang tab Minh chứng & Viva để rà soát phiên vấn đáp trước khi chốt điểm.",
        "Nhấn lưu điểm chính thức sau khi hoàn tất chấm các tiêu chí Rubric.",
      ],
      shortcuts: [
        "Thu gọn cột phải bằng nút Thu cột để mở rộng khung xem tệp bài nộp.",
      ],
    };
  }

  if (pathname.includes("/rubric")) {
    return {
      title: "Trợ giúp — Thiết kế Thang điểm Rubric",
      summary: "Xây dựng các tiêu chí đánh giá 4 mức độ gắn với Chuẩn đầu ra (LO) với tổng điểm chính xác 10.0.",
      steps: [
        "Nhập tiêu đề bảng Rubric và thêm từng tiêu chí đánh giá.",
        "Chọn Chuẩn đầu ra (LO) và mã năng lực tương ứng cho từng tiêu chí.",
        "Điều chỉnh điểm tối đa sao cho tổng điểm toàn bảng bằng đúng 10.0 để mở khóa nút Lưu.",
      ],
      shortcuts: [
        "Lưu ý: Bảng Rubric tự động chuyển sang chế độ chỉ đọc ngay khi có bài nộp đầu tiên.",
      ],
    };
  }

  if (pathname.includes("/gradebook-unlocks")) {
    return {
      title: "Trợ giúp — Phê duyệt Mở khóa Sổ điểm",
      summary: "Xem xét yêu cầu mở khóa sổ điểm khẩn cấp của giảng viên và ghi nhận lý do phê duyệt tối thiểu 30 ký tự.",
      steps: [
        "Chọn yêu cầu đang chờ duyệt để kiểm tra thông tin môn học và lý do đề nghị.",
        "Chọn quyết định Chấp thuận hoặc Từ chối và nhập giải trình tối thiểu 30 ký tự.",
        "Nhấn Xác nhận quyết định để lưu vết kiểm toán bất biến.",
      ],
      shortcuts: [
        "Hệ thống tự động khóa nút xác nhận nếu lý do ngắn hơn 30 ký tự.",
      ],
    };
  }

  if (pathname.includes("/gradebook")) {
    return {
      title: "Trợ giúp — Sổ điểm 4 Nhóm & Khóa sổ",
      summary: "Cấu hình trọng số 4 nhóm điểm, nhập hoặc sửa điểm trực tiếp và khóa sổ điểm an toàn khi kết thúc học phần.",
      steps: [
        "Thiết lập tỷ trọng 4 nhóm điểm (Chuyên cần, Bài tập, Giữa kỳ, Cuối kỳ) có tổng bằng 100%.",
        "Nhấp trực tiếp vào ô điểm hoặc mở ngăn kéo chi tiết của sinh viên để chỉnh sửa.",
        "Mở hộp thoại Khóa sổ điểm và nhập chính xác cụm từ KHOA DIEM để đóng băng bảng điểm.",
      ],
      shortcuts: [
        "Thu gọn thanh điều hướng bên trái để mở rộng tối đa chiều ngang bảng điểm.",
      ],
    };
  }

  if (pathname.includes("/heatmap")) {
    return {
      title: "Trợ giúp — Chẩn đoán Sư phạm & Bản đồ nhiệt",
      summary: "Phát hiện sớm lỗ hổng kiến thức theo ma trận Tuần học × Chuẩn đầu ra (LO) và gửi nhắc nhở tới sinh viên cần hỗ trợ.",
      steps: [
        "Quan sát các ô màu cảnh báo trên ma trận để xác định tuần học có tỷ lệ đạt thấp.",
        "Nhấp vào từng ô để mở ngăn kéo chi tiết danh sách sinh viên và câu hỏi sai nhiều.",
        "Gửi nhắc nhở học tập trực tiếp cho nhóm sinh viên có nguy cơ.",
      ],
      shortcuts: [
        "Nhấn Tính toán lại để cập nhật dữ liệu mới nhất sau khi chấm bài.",
      ],
    };
  }

  if (pathname.includes("/question-bank") || pathname.includes("/exams")) {
    return {
      title: "Trợ giúp — Ngân hàng câu hỏi & Khảo thí",
      summary: "Quản lý câu hỏi theo thư mục, tạo đề thi theo ma trận bốc đề Snapshot và giám sát bài làm trực tuyến.",
      steps: [
        "Chọn thư mục hoặc tạo câu hỏi mới (hỗ trợ công thức KaTeX và khối mã nguồn).",
        "Mở ngăn kéo Tạo đề thi theo ma trận để thiết lập số câu theo mức Bloom/LO và cấu hình an ninh.",
        "Theo dõi bài thi trong ngăn kéo Giám sát & Phán quyết để chấm tự luận hoặc xử lý cảnh báo.",
      ],
      shortcuts: [
        "Mọi bài thi trực tuyến tự động lưu nháp 2 tầng để tránh mất bài khi gián đoạn mạng.",
      ],
    };
  }

  if (pathname.includes("/attendance")) {
    return {
      title: "Trợ giúp — Điểm danh QR/PIN & Đơn xin phép",
      summary: "Mở phiên điểm danh QR xoay 30 giây, cập nhật trạng thái nhanh trên từng dòng và duyệt đơn xin nghỉ phép.",
      steps: [
        "Tạo buổi điểm danh trực tiếp hoặc ghi nhận bù cho buổi học trước.",
        "Chiếu mã QR hoặc mã PIN 6 ký tự cho sinh viên điểm danh; dùng 4 nút trạng thái nhanh để điều chỉnh.",
        "Kiểm tra tab Đơn xin nghỉ phép và Chính sách cấm thi (ngưỡng vắng mặc định 20%).",
      ],
      shortcuts: [
        "Nhấn Đóng phiên điểm danh khi hết giờ để chốt trạng thái chuyên cần vào sổ điểm.",
      ],
    };
  }

  if (pathname.includes("/materials")) {
    return {
      title: "Trợ giúp — Học liệu tuần & Điểm dừng tương tác",
      summary: "Tổ chức bài giảng theo tuần học, gắn điều kiện tiên quyết, điểm dừng Video/PDF và bài tập Socratic.",
      steps: [
        "Tạo tuần học mới và tải lên học liệu Video, Slide hoặc PDF.",
        "Gắn Chuẩn đầu ra (LO) và điều kiện tiên quyết để dẫn dắt lộ trình học tập.",
        "Thiết lập điểm dừng kiểm tra hiểu bài để học viên tương tác ngay trong tài liệu.",
      ],
      shortcuts: [
        "Mở Gia sư Socratic ở góc dưới phải khi cần hỏi đáp bám sát giáo trình môn học.",
      ],
    };
  }

  if (pathname.includes("/assignments")) {
    return {
      title: "Trợ giúp — Bài tập, Nhóm & Nộp bài",
      summary: "Thiết lập bài tập cá nhân hoặc theo nhóm, quản lý mốc tiến độ và theo dõi lịch sử nộp bài.",
      steps: [
        "Mở ngăn kéo Tạo bài tập mới để chọn chế độ nộp 1 lần hoặc chia nhiều giai đoạn.",
        "Thiết lập nhóm điểm sổ điểm, trọng số và cấu hình Viva/Peer Review nếu cần.",
        "Mở SpeedGrader từ danh sách bài nộp để chấm điểm và phản hồi trực tiếp.",
      ],
      shortcuts: [
        "Nhấp vào tên sinh viên hoặc nhóm để xem lịch sử các phiên bản bài nộp trong ngăn kéo trượt.",
      ],
    };
  }

  if (pathname.includes("/roster")) {
    return {
      title: "Trợ giúp — Thành viên & Mã tham gia lớp",
      summary: "Quản lý danh sách sinh viên, nhập nhanh từ Excel, xoay mã tham gia lớp 6 ký tự và xuất danh sách.",
      steps: [
        "Bật chế độ tự ghi danh hoặc sao chép mã tham gia 6 ký tự gửi cho sinh viên.",
        "Dùng nút Nhập từ Excel hoặc Thêm sinh viên để bổ sung thành viên vào lớp.",
        "Xuất danh sách lớp ra tệp Excel khi cần đối chiếu học vụ.",
      ],
      shortcuts: [
        "Nhấn Xoay mã mới bất cứ lúc nào để vô hiệu hóa mã tham gia cũ.",
      ],
    };
  }

  if (pathname.startsWith("/admin")) {
    return {
      title: "Trợ giúp — Cổng Quản trị Hạ tầng ADLAS",
      summary: "Giám sát định danh người dùng, API Gateway, lưu trữ PostgreSQL/MinIO, hàng đợi Outbox và sức khỏe hệ thống.",
      steps: [
        "Chọn nhóm chức năng ở thanh điều hướng trái (Định danh & Biên mạng hoặc Hạ tầng & Dữ liệu).",
        "Kiểm tra trạng thái dịch vụ và nhật ký kiểm toán chi tiết trong ngăn kéo trượt.",
        "Xác nhận cẩn trọng trước các thao tác thu hồi phiên, khóa tài khoản hoặc dọn tệp mồ côi.",
      ],
      shortcuts: [
        "Hệ thống tự động chặn khóa tài khoản quản trị đang đăng nhập hoặc quản trị viên cuối cùng.",
      ],
    };
  }

  return {
    title: "Trợ giúp — Không gian học tập ADLAS",
    summary: "Chọn một môn học để mở không gian làm việc, theo dõi thông báo và quản lý lộ trình học tập.",
    steps: [
      "Chọn khóa học từ danh sách hoặc dùng bộ chuyển môn nhanh trên thanh đỉnh.",
      "Sử dụng thanh điều hướng bên trái để chuyển giữa Đề cương, Học liệu, Điểm danh, Bài tập, Khảo thí và Sổ điểm.",
      "Mở chuông thông báo hoặc menu hồ sơ ở góc trên bên phải để cập nhật thông tin cá nhân.",
    ],
    shortcuts: [
      "Nhấn nút thu gọn ở đầu thanh điều hướng trái để mở rộng không gian hiển thị nội dung.",
    ],
  };
}
