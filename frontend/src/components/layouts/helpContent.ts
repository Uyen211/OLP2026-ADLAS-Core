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

export function resolveHelpTopic(pathname: string, search = ""): HelpTopic {
  const params = new URLSearchParams(search);
  const tab = params.get("tab");

  // 1. Nhánh Bài tập, Nhóm, Rubric & SpeedGrader
  if (pathname.includes("/speedgrader")) {
    return {
      title: "Trợ giúp — Buồng chấm SpeedGrader",
      summary: "Xem bài nộp ở cột trái và đối chiếu minh chứng Viva, đề xuất điểm AI ở cột phải để chấm điểm chính xác.",
      steps: [
        "Chọn sinh viên hoặc nhóm cần chấm ở thanh điều hướng phía trên hoặc dùng phím J/K.",
        "Mở tệp mã nguồn, PDF hoặc tài liệu ở cột trái để kiểm tra bài làm.",
        "Chuyển sang tab Minh chứng & Viva để rà soát phiên vấn đáp trước khi chốt điểm.",
        "Chuyển sang tab Chấm điểm & Rubric để nhập điểm từng tiêu chí và nhấn Lưu điểm.",
      ],
      shortcuts: [
        "Thu gọn thanh điều hướng trái hoặc cột Viva/bài nộp để mở rộng tối đa khung xem mã nguồn.",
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

  if (pathname.includes("/groups")) {
    return {
      title: "Trợ giúp — Quản trị Nhóm & Đề tài Đồ án",
      summary: "Thiết lập cơ chế chia nhóm, quản lý danh sách đề tài, bầu nhóm trưởng và theo dõi các mốc tiến độ.",
      steps: [
        "Cấu hình số thành viên tối thiểu/tối đa và hạn đăng ký nhóm.",
        "Tạo danh mục đề tài để các nhóm lựa chọn hoặc chạy Ghép nhóm tự động cho sinh viên chưa có nhóm.",
        "Theo dõi trạng thái nộp bài theo từng mốc tiến độ (Milestone) của mỗi nhóm.",
      ],
      shortcuts: [
        "Nhấn Lưu trữ nhóm nếu muốn khóa nhóm cũ mà vẫn giữ nguyên lịch sử bài nộp và điểm số.",
      ],
    };
  }

  if (pathname.includes("/peer-review")) {
    return {
      title: "Trợ giúp — Đánh giá chéo Thành viên (Peer Review)",
      summary: "Ghi nhận mức độ đóng góp thực tế của từng thành viên trong nhóm một cách minh bạch và công bằng.",
      steps: [
        "Chọn từng thành viên cùng nhóm trong danh sách đánh giá.",
        "Chấm điểm đóng góp theo các tiêu chí và nhập nhận xét cụ thể.",
        "Kiểm tra lại tổng quan trước khi gửi đánh giá chéo.",
      ],
      shortcuts: [
        "Kết quả đánh giá chéo giúp giảng viên cân nhắc điểm cá nhân hóa trong bài tập nhóm.",
      ],
    };
  }

  if (pathname.includes("/assignments") || tab === "assignments") {
    return {
      title: "Trợ giúp — Bài tập & Nộp bài",
      summary: "Thiết lập bài tập cá nhân hoặc theo nhóm, quản lý các giai đoạn nộp bài và theo dõi tiến độ nộp.",
      steps: [
        "Mở ngăn kéo Tạo bài tập mới để chọn chế độ Nộp 1 lần hoặc Chia nhiều giai đoạn.",
        "Gắn nhóm điểm sổ điểm, trọng số (%) và cấu hình Viva/Peer Review nếu cần.",
        "Nhấp vào bài tập để xem danh sách nộp bài, mở ngăn kéo lịch sử hoặc vào SpeedGrader chấm điểm.",
      ],
      shortcuts: [
        "Sinh viên cần hoàn tất Cam kết liêm chính GenAI trước khi nộp bài.",
      ],
    };
  }

  // 2. Nhánh Khảo thí & Ngân hàng câu hỏi
  if (pathname.includes("/exams") && pathname.includes("/dashboard")) {
    return {
      title: "Trợ giúp — Thống kê & Phổ điểm Đề thi",
      summary: "Phân tích phân bố điểm, tỷ lệ đạt theo Chuẩn đầu ra (LO) và mức độ phân hóa của từng câu hỏi.",
      steps: [
        "Theo dõi các chỉ số điểm trung bình, trung vị và phân bố phổ điểm trên biểu đồ.",
        "Kiểm tra bảng phân tích câu hỏi để phát hiện câu quá dễ hoặc quá khó.",
        "Chuyển sang trang Chấm thi & Phúc khảo khi cần rà soát từng bài làm.",
      ],
      shortcuts: [
        "Công bố điểm khi đã hoàn tất chấm tự luận và xử lý xong các đơn phúc khảo.",
      ],
    };
  }

  if (pathname.includes("/exams") && pathname.includes("/review")) {
    return {
      title: "Trợ giúp — Chấm thi & Xử lý Phúc khảo",
      summary: "Chấm câu tự luận, rà soát nhật ký cảnh báo vi phạm phòng thi và xử lý đơn phúc khảo của sinh viên.",
      steps: [
        "Lọc các bài làm có cảnh báo vi phạm hoặc chưa chấm tự luận.",
        "Mở ngăn kéo Giám sát & Phán quyết để xem mốc thời gian cảnh báo và nhập điểm tự luận.",
        "Xem xét đơn phúc khảo ở tab Phúc khảo và ghi nhận lý do trước khi chốt điểm mới.",
      ],
      shortcuts: [
        "Mặc định mọi bài thi đều hợp lệ — chỉ hủy bài khi có bằng chứng vi phạm rõ ràng.",
      ],
    };
  }

  if (pathname.includes("/exams") && pathname.includes("/result")) {
    return {
      title: "Trợ giúp — Kết quả Thi & Đơn Phúc khảo",
      summary: "Xem điểm số, đáp án được công bố theo chính sách đề thi và gửi yêu cầu phúc khảo nếu có sai sót.",
      steps: [
        "Kiểm tra điểm tổng hợp và chi tiết từng câu hỏi sau khi giảng viên công bố.",
        "Nhấn Gửi đơn phúc khảo nếu cần giảng viên xem xét lại câu tự luận hoặc điểm thành phần.",
      ],
      shortcuts: [
        "Đính kèm mô tả rõ câu hỏi và lý do khi gửi yêu cầu phúc khảo.",
      ],
    };
  }

  if (pathname.includes("/question-bank")) {
    return {
      title: "Trợ giúp — Ngân hàng Câu hỏi",
      summary: "Tổ chức câu hỏi theo cây thư mục, soạn câu hỏi kèm công thức KaTeX/mã nguồn hoặc trích xuất nhanh bằng AI.",
      steps: [
        "Chọn thư mục ở cột trái hoặc tạo thư mục mới để phân loại câu hỏi theo chương.",
        "Nhấn Soạn câu hỏi mới để mở ngăn kéo nhập đề bài, đáp án và gắn LO/mức Bloom.",
        "Dùng Trích xuất AI để tạo hàng loạt câu hỏi từ tài liệu PDF/Word hoặc văn bản.",
      ],
      shortcuts: [
        "Đảm bảo gán đúng Chuẩn đầu ra (LO) và mức Bloom để tạo đề thi theo ma trận chính xác.",
      ],
    };
  }

  if (pathname.includes("/exams")) {
    return {
      title: "Trợ giúp — Phòng thi & Khảo thí Trực tuyến",
      summary: "Tạo đề thi Snapshot theo ma trận Bloom/LO, cấu hình phòng thi an ninh hoặc vào làm bài thi trực tuyến.",
      steps: [
        "Giảng viên nhấn Tạo đề thi theo ma trận để chọn số câu theo từng thư mục, LO và mức Bloom.",
        "Mở ngăn kéo Cấu hình phòng thi để đặt thời lượng, mã PIN 6 ký tự và chính sách vào muộn.",
        "Sinh viên kiểm tra khung giờ mở đề và nhấn Vào phòng thi để bắt đầu làm bài.",
      ],
      shortcuts: [
        "Mọi bài thi trực tuyến đều tự động lưu 2 tầng (trình duyệt + máy chủ) để chống mất bài.",
      ],
    };
  }

  // 3. Nhánh Sổ điểm, Báo cáo & Chẩn đoán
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

  if (pathname.includes("/reports")) {
    return {
      title: "Trợ giúp — Kết xuất Bảng điểm & Báo cáo Đào tạo",
      summary: "Xem trước bảng điểm tổng hợp 2 sheet và xuất tệp Excel, CSV hoặc PDF phục vụ lưu trữ học vụ.",
      steps: [
        "Kiểm tra bảng xem trước điểm thành phần, điểm tổng kết hệ 10/hệ 4 và điểm chữ.",
        "Nhập tên Trường/Khoa (nếu cần hiển thị trên tiêu đề biểu mẫu xuất).",
        "Chọn định dạng Excel, CSV hoặc PDF để tải về máy.",
      ],
      shortcuts: [
        "Nên khóa sổ điểm trước khi xuất bảng điểm chính thức cuối kỳ.",
      ],
    };
  }

  if (pathname.includes("/my-grades") || pathname.includes("/grades")) {
    return {
      title: "Trợ giúp — Bảng điểm Cá nhân",
      summary: "Theo dõi điểm số các cột thành phần đã công bố, điểm trung bình từng nhóm và tiến độ đạt học phần.",
      steps: [
        "Xem 4 thẻ tóm tắt tổng quan ở phía trên (Điểm tích lũy, Chuyên cần, Bài tập, Thi).",
        "Mở rộng từng nhóm điểm để xem chi tiết điểm và nhận xét của giảng viên.",
      ],
      shortcuts: [
        "Các cột điểm đang ở trạng thái ẩn sẽ hiển thị ngay khi giảng viên công bố.",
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
        "Thu gọn thanh điều hướng trái để mở rộng tối đa chiều ngang bảng điểm trên màn hình.",
      ],
    };
  }

  if (pathname.includes("/heatmap")) {
    return {
      title: "Trợ giúp — Phân tích mức độ nắm bài & Hỗ trợ sinh viên",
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

  // 4. Nhánh Học liệu, Điểm danh, Thành viên & Thông báo
  if (pathname.includes("/materials") || tab === "materials" || params.has("tutorMaterial")) {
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

  if (pathname.includes("/roster") || tab === "roster") {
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

  if (tab === "announcements") {
    return {
      title: "Trợ giúp — Bảng tin & Thông báo Lớp học",
      summary: "Đăng tải thông báo học vụ, ghim tin quan trọng lên đầu lớp và trao đổi bình luận với sinh viên.",
      steps: [
        "Nhấn Đăng thông báo mới để nhập tiêu đề, nội dung và tệp đính kèm (nếu có).",
        "Ghim các thông báo quan trọng để sinh viên luôn thấy ở vị trí đầu tiên.",
        "Trả lời bình luận của sinh viên ngay bên dưới mỗi bài thông báo.",
      ],
      shortcuts: [
        "Mọi thông báo mới được gửi tự động tới chuông thông báo của toàn bộ thành viên lớp.",
      ],
    };
  }

  // 5. Nhánh Cổng Quản trị Admin
  if (pathname.startsWith("/admin/gateway")) {
    return {
      title: "Trợ giúp — Cổng API & Giới hạn Lưu lượng",
      summary: "Giám sát lưu lượng API Gateway, điều chỉnh ngưỡng rate-limit theo chế độ thi và quản lý dải IP phòng thi.",
      steps: [
        "Theo dõi tỷ lệ lỗi và độ trễ trung bình của các module lõi.",
        "Cập nhật giới hạn RPM tiêu chuẩn hoặc bật chế độ Phòng thi khi có kỳ thi tập trung.",
        "Thêm dải IP CIDR vào Whitelist để cấp quyền truy cập phòng thi an toàn.",
      ],
      shortcuts: [
        "Kiểm tra kỹ dải IP CIDR trước khi thêm vào danh sách cho phép.",
      ],
    };
  }

  if (pathname.startsWith("/admin/storage")) {
    return {
      title: "Trợ giúp — Lưu trữ, Chỉ mục & Sao lưu",
      summary: "Theo dõi dung lượng các schema PostgreSQL/MinIO, tái lập chỉ mục vector và quản lý bản sao lưu CSDL.",
      steps: [
        "Kiểm tra trạng thái chỉ mục pgvector HNSW và các bucket lưu trữ tệp.",
        "Quét và đưa tệp mồ côi vào khu cách ly trước khi dọn dẹp.",
        "Tạo hoặc tải xuống bản sao lưu pg_dump định kỳ.",
      ],
      shortcuts: [
        "Ưu tiên đưa tệp mồ côi vào quarantine trước khi xóa vĩnh viễn.",
      ],
    };
  }

  if (pathname.startsWith("/admin/workflow") || pathname.startsWith("/admin/eventbus")) {
    return {
      title: "Trợ giúp — Hàng đợi Outbox & Dead-Letter",
      summary: "Giám sát luồng sự kiện bất đồng bộ, xử lý hàng đợi lỗi (DLQ) và theo dõi tiến trình nền.",
      steps: [
        "Kiểm tra số lượng sự kiện đang chờ, đang xử lý hoặc thất bại theo từng loại.",
        "Mở danh sách Dead-Letter để thử chạy lại (Retry) hoặc loại bỏ sự kiện lỗi không thể phục hồi.",
      ],
      shortcuts: [
        "Thử chạy lại sự kiện DLQ sau khi đã xác nhận dịch vụ đích hoạt động ổn định.",
      ],
    };
  }

  if (pathname.startsWith("/admin/health")) {
    return {
      title: "Trợ giúp — Sức khỏe Hạ tầng & Nhật ký Kiểm toán",
      summary: "Kiểm tra tình trạng kết nối các dịch vụ lõi và tra cứu chi tiết nhật ký kiểm toán hệ thống.",
      steps: [
        "Quan sát trạng thái HEALTHY / DEGRADED và độ trễ của từng thành phần hạ tầng.",
        "Lọc nhật ký kiểm toán theo module hoặc mức độ nghiêm trọng.",
        "Nhấp vào một dòng nhật ký để mở ngăn kéo trượt xem payload JSON chi tiết.",
      ],
      shortcuts: [
        "Sử dụng ngăn kéo trượt JSON để đối chiếu địa chỉ IP và thông tin tác nhân thực hiện.",
      ],
    };
  }

  if (pathname.startsWith("/admin")) {
    return {
      title: "Trợ giúp — Quản lý Người dùng & Phiên Đăng nhập",
      summary: "Tìm kiếm, tạo mới tài khoản người dùng, khóa/mở khóa quyền truy cập và thu hồi phiên JWT khi cần.",
      steps: [
        "Tìm kiếm theo mã, họ tên hoặc email và lọc theo vai trò/trạng thái.",
        "Nhấn Tạo tài khoản để cấp tài khoản mới nhanh chóng.",
        "Chuyển sang tab Phiên đăng nhập để kiểm tra hoặc thu hồi phiên truy cập bất thường.",
      ],
      shortcuts: [
        "Hệ thống tự động chặn khóa tài khoản quản trị đang đăng nhập hoặc quản trị viên cuối cùng.",
      ],
    };
  }

  // 6. Hồ sơ cá nhân & Tổng quan môn học / Danh sách môn
  if (pathname.startsWith("/profile")) {
    return {
      title: "Trợ giúp — Hồ sơ & Định danh Cá nhân",
      summary: "Cập nhật thông tin cá nhân, mã định danh (MSSV/MSGV) và bảo mật tài khoản ADLAS.",
      steps: [
        "Kiểm tra thông tin định danh và vai trò hệ thống hiện tại.",
        "Nhấn Chỉnh sửa hồ sơ để cập nhật họ tên hoặc thông tin liên hệ.",
        "Đổi mật khẩu định kỳ để đảm bảo an toàn tài khoản học vụ.",
      ],
      shortcuts: [
        "Liên hệ quản trị viên nếu cần điều chỉnh mã định danh học vụ.",
      ],
    };
  }

  if (/^\/courses\/[^/]+$/.test(pathname)) {
    return {
      title: "Trợ giúp — Tổng quan & Đề cương Môn học",
      summary: "Nắm bắt mục tiêu Chuẩn đầu ra (LO) theo 6 mức Bloom ở phía trên và xem/soạn thảo Đề cương chi tiết ở phía dưới.",
      steps: [
        "Xem danh mục Chuẩn đầu ra (LO) và dải phổ phân bổ 6 mức Bloom ở Phân khu 1.",
        "Cuộn xuống Phân khu 2 để cập nhật số tín chỉ và soạn thảo nội dung đề cương chi tiết.",
        "Chuyển trạng thái môn học sang Đã xuất bản khi đã sẵn sàng mở lớp cho sinh viên.",
      ],
      shortcuts: [
        "Dùng thanh điều hướng bên trái để chuyển nhanh sang Học liệu, Điểm danh, Bài tập, Khảo thí hoặc Sổ điểm.",
      ],
    };
  }

  return {
    title: "Trợ giúp — Danh sách Môn học ADLAS",
    summary: "Chọn một môn học để vào không gian làm việc, tạo môn học mới hoặc nhập mã tham gia lớp học.",
    steps: [
      "Nhấp vào thẻ môn học để mở không gian Tổng quan & Đề cương.",
      "Giảng viên có thể tạo môn học mới hoặc nhân bản từ môn mẫu; sinh viên nhập mã lớp 6 ký tự để tham gia.",
      "Theo dõi cột Việc cần làm ở bên phải để không bỏ lỡ hạn nộp bài hoặc lịch thi.",
    ],
    shortcuts: [
      "Nhấn nút thu gọn ở đầu thanh điều hướng trái để mở rộng diện tích hiển thị.",
    ],
  };
}
