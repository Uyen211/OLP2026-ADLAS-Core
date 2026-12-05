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

export interface HelpStep {
  title: string;
  action: string;
  purpose: string;
  /** CSS selector(s) comma-separated to spotlight on the live page */
  selector?: string;
}

export interface HelpTopic {
  title: string;
  summary: string;
  steps: HelpStep[];
  shortcuts: string[];
}

export function resolveHelpTopic(pathname: string, search = ""): HelpTopic {
  const params = new URLSearchParams(search);
  const tab = params.get("tab");

  if (pathname.includes("/speedgrader")) {
    return {
      title: "Trợ giúp — Buồng chấm bài tập trung",
      summary: "Chấm điểm bài tập theo 2 cột song song: đối chiếu tệp bài làm (trái) với biên bản vấn đáp và thang điểm tiêu chí (phải).",
      steps: [
        {
          title: "Chọn sinh viên hoặc nhóm cần chấm",
          action: "Nhập tên vào ô Tìm sinh viên, lọc theo giai đoạn/trạng thái hoặc bấm nút < / > để chuyển người.",
          purpose: "Giúp chuyển nhanh giữa các bài nộp mà không cần thoát khỏi màn hình chấm.",
          selector: "input[placeholder*='Tìm'], select[aria-label='Chọn sinh viên']",
        },
        {
          title: "Kiểm tra tệp bài nộp & Khai báo AI (Cột trái)",
          action: "Nhấp vào từng tệp trong danh sách hoặc link GitHub để xem trước nội dung code/PDF/tài liệu.",
          purpose: "Đối chiếu phần tự làm thực tế và công cụ AI mà sinh viên đã khai báo.",
          selector: "main section:first-of-type, main pre, main iframe",
        },
        {
          title: "Rà soát minh chứng & vấn đáp (Cột phải - Tab 1)",
          action: "Chọn tab 'Minh chứng & Vấn đáp' để đọc tóm tắt AI, câu hỏi/trả lời vấn đáp và nhật ký chuyển tab.",
          purpose: "Xác nhận sinh viên đã hoàn thành phỏng vấn trước khi duyệt điểm AI.",
          selector: "[role='tablist'], [role='tab']",
        },
        {
          title: "Chấm điểm Rubric & Lưu điểm chính thức (Cột phải - Tab 2)",
          action: "Chọn tab 'Chấm điểm & Rubric', nhập điểm từng tiêu chí (hoặc duyệt gợi ý AI), viết nhận xét rồi bấm Lưu.",
          purpose: "Đồng bộ điểm chính thức ngay sang Sổ điểm của môn học.",
          selector: "main section:nth-of-type(2) form, main textarea",
        },
      ],
      shortcuts: [
        "Dùng phím J / K trên bàn phím để chuyển nhanh sinh viên tiếp theo / trước đó.",
        "Bấm 'Thu cột' ở mỗi bên nếu muốn phóng to tối đa khung xem mã nguồn hoặc khung chấm điểm.",
      ],
    };
  }

  if (pathname.includes("/rubric")) {
    return {
      title: "Trợ giúp — Thiết kế Thang điểm Rubric",
      summary: "Xây dựng bảng tiêu chí đánh giá 4 mức độ gắn với Chuẩn đầu ra để chấm điểm nhất quán cho cả giảng viên và AI.",
      steps: [
        {
          title: "Đặt tên bảng Rubric",
          action: "Nhập tiêu đề rõ ràng vào ô 'Tiêu đề bảng Rubric' (ví dụ: Rubric Đồ án Giữa kỳ).",
          purpose: "Hiển thị cho sinh viên biết tiêu chuẩn đánh giá trước khi nộp bài.",
          selector: "#rubric-title-input, main input[type='text']",
        },
        {
          title: "Thêm tiêu chí & Gắn Chuẩn đầu ra",
          action: "Bấm 'Thêm tiêu chí', nhập tên tiêu chí, chọn Chuẩn đầu ra và mã năng lực tương ứng.",
          purpose: "Dữ liệu chuẩn đầu ra từ Rubric sẽ tự động đổ về Bản đồ mức độ nắm bài và Hồ sơ năng lực.",
          selector: "main select, main section",
        },
        {
          title: "Điều chỉnh điểm tối đa đúng 10.0 & Lưu",
          action: "Nhập điểm tối đa cho từng tiêu chí sao cho thanh tiến độ đạt đúng 10.0 / 10.0 điểm rồi bấm Lưu Rubric.",
          purpose: "Hệ thống khóa nút Lưu nếu tổng điểm khác 10.0 và tự động đóng băng chỉ đọc khi có bài nộp đầu tiên.",
          selector: "main button[type='submit'], main button",
        },
      ],
      shortcuts: [
        "Kiểm tra mô tả 4 mức (Xuất sắc, Tốt, Đạt, Chưa đạt) để AI đề xuất điểm bám sát ý giảng viên.",
      ],
    };
  }

  if (pathname.includes("/groups")) {
    return {
      title: "Trợ giúp — Quản trị Nhóm & Đề tài Đồ án",
      summary: "Thiết lập quy tắc lập nhóm, quản lý danh sách đề tài đồ án, ghép nhóm tự động và theo dõi các mốc nộp bài.",
      steps: [
        {
          title: "Cấu hình quy tắc lập nhóm",
          action: "Chỉnh số thành viên tối thiểu/tối đa, hạn đăng ký và chế độ (Sinh viên tự lập hoặc Giảng viên phân nhóm).",
          purpose: "Kiểm soát quy mô nhóm hợp lệ trước khi mở đăng ký.",
          selector: "main form, main input[type='number']",
        },
        {
          title: "Quản lý Danh mục Đề tài",
          action: "Tạo các đề tài kèm mã đề tài và số nhóm tối đa được phép đăng ký.",
          purpose: "Giúp sinh viên chọn đề tài trực tuyến mà không bị trùng quá số lượng cho phép.",
          selector: "main h3, main button",
        },
        {
          title: "Theo dõi Ma trận Nhóm & Mốc tiến độ",
          action: "Dùng 'Ghép nhóm tự động' cho sinh viên chưa có nhóm hoặc thêm các mốc nộp (Milestones) ở bên dưới.",
          purpose: "Đảm bảo 100% sinh viên đều có nhóm và nộp bài đúng từng giai đoạn.",
          selector: "main table, main .grid",
        },
      ],
      shortcuts: [
        "Dùng 'Lưu trữ nhóm' nếu muốn đóng nhóm cũ mà vẫn giữ nguyên lịch sử bài nộp và điểm.",
      ],
    };
  }

  if (pathname.includes("/peer-review")) {
    return {
      title: "Trợ giúp — Đánh giá chéo Thành viên (Peer Review)",
      summary: "Đánh giá ẩn danh mức độ đóng góp thực tế của từng thành viên trong nhóm để tính hệ số điều chỉnh điểm Fi.",
      steps: [
        {
          title: "Chuyển phân mục Đánh giá / Tổng hợp",
          action: "Chọn tab 'Đánh giá chéo thành viên' (Sinh viên) hoặc 'Bảng tổng hợp hệ số Fi' (Giảng viên/Sinh viên).",
          purpose: "Tách biệt phần nhập đánh giá cá nhân và kết quả quy đổi hệ số điểm nhóm.",
          selector: "[role='tablist']",
        },
        {
          title: "Chọn nhóm (Giảng viên) hoặc Chấm từng thành viên (Sinh viên)",
          action: "Sinh viên nhập điểm & nhận xét cho từng bạn cùng nhóm; Giảng viên chọn nhóm ở hộp chọn để xem bảng Fi.",
          purpose: "Đảm bảo điểm cá nhân phản ánh đúng công sức đóng góp trong đồ án nhóm.",
          selector: "main select, main table, main form",
        },
      ],
      shortcuts: [
        "Hệ số Fi quanh mức 1.0 thể hiện đóng góp đồng đều; thấp hơn hoặc cao hơn phản ánh đánh giá từ cả nhóm.",
      ],
    };
  }

  if (pathname.includes("/assignments") || tab === "assignments") {
    return {
      title: "Trợ giúp — Bài tập & Nộp bài",
      summary: "Tạo bài tập nộp 1 lần hoặc chia nhiều giai đoạn, ký cam kết liêm chính AI và quản lý lịch sử các phiên bản nộp bài.",
      steps: [
        {
          title: "Tạo bài tập & Gắn Thang điểm Rubric (Giảng viên)",
          action: "Giảng viên bấm 'Tạo bài tập mới' để đặt tên, lịch mở/hạn nộp (Due Date) và đóng cổng (Until Date), chọn nhóm điểm và bật Vấn đáp Viva nếu cần.",
          purpose: "Thiết lập đề bài chuẩn ngay từ đầu; thang điểm Rubric sẽ tự động đóng băng ngay khi có bài nộp đầu tiên.",
          selector: "main button, main a[href*='assignments']",
        },
        {
          title: "Ký cam kết liêm chính AI & nộp bài (Sinh viên)",
          action: "Chọn đề tài, tích xác nhận cam kết liêm chính, kéo thanh trượt khai báo mức độ sử dụng AI (0–100%), tải tệp hoặc dán liên kết GitHub rồi bấm Nộp bài.",
          purpose: "Hệ thống lưu phiên bản nộp bài bất biến (phiên bản 1, 2...) trước hạn chót và mở khóa phòng vấn đáp trực tuyến.",
          selector: "main form, main input[type='file']",
        },
        {
          title: "Hoàn thành phỏng vấn vấn đáp trực tuyến (Sinh viên)",
          action: "Mở phòng vấn đáp ngay sau khi nộp bài, đọc quy chế và trả lời các câu hỏi độc bản (tối thiểu 50 từ/câu, không dán văn bản).",
          purpose: "Niêm phong biên bản phỏng vấn làm minh chứng thực lực để AI và giảng viên đối soát.",
          selector: "main a[href*='viva'], main button",
        },
        {
          title: "Đối soát AI & chấm điểm tập trung (Giảng viên)",
          action: "Lọc danh sách bài nộp theo mốc/trạng thái ở bảng theo dõi, sau đó bấm 'Mở buồng chấm' để xem bài làm, biên bản vấn đáp và chấm theo thang điểm.",
          purpose: "Ghi nhận điểm chính thức kèm lịch sử kiểm toán và đồng bộ thẳng sang Sổ điểm môn học.",
          selector: "main table, main a[href*='speedgrader']",
        },
      ],
      shortcuts: [
        "Khi chia nhiều giai đoạn nộp, mỗi giai đoạn có thể gán vào một nhóm điểm và trọng số riêng trên sổ điểm.",
      ],
    };
  }

  if (pathname.includes("/exams") && pathname.includes("/review")) {
    return {
      title: "Trợ giúp — Chấm thi & Xử lý Phúc khảo",
      summary: "Rà soát các bài làm trực tuyến, kiểm tra mốc thời gian cảnh báo vi phạm, chấm câu tự luận và điều chỉnh điểm.",
      steps: [
        {
          title: "Lọc danh sách bài làm",
          action: "Bật tùy chọn lọc bài có cảnh báo vi phạm hoặc chọn từng sinh viên ở danh sách bên trái.",
          purpose: "Ưu tiên xử lý nhanh các bài thi có câu tự luận hoặc có dấu hiệu bất thường.",
          selector: "main input[type='checkbox'], main aside, main table",
        },
        {
          title: "Xem chi tiết câu trả lời & Timeline vi phạm",
          action: "Kiểm tra từng câu trả lời ở cột phải và mở ngăn kéo 'Nhật ký vi phạm' nếu cần đối chiếu thời điểm chuyển tab.",
          purpose: "Đưa ra phán quyết công bằng (Chấp nhận hợp lệ hoặc Hủy bài khi có bằng chứng rõ ràng).",
          selector: "main section, main button",
        },
        {
          title: "Chấm tự luận / Điều chỉnh điểm",
          action: "Nhập điểm từng câu tự luận hoặc nhập điểm điều chỉnh kèm ghi chú rồi bấm Lưu.",
          purpose: "Cập nhật kết quả thi chính xác trước khi công bố điểm toàn lớp.",
          selector: "main input[type='number'], main form",
        },
      ],
      shortcuts: [
        "Mặc định mọi bài thi đều hợp lệ — chỉ bấm Hủy bài khi có bằng chứng vi phạm quy chế rõ ràng.",
      ],
    };
  }

  if (pathname.includes("/question-bank")) {
    return {
      title: "Trợ giúp — Ngân hàng Câu hỏi",
      summary: "Phân loại câu hỏi theo cây thư mục, soạn câu hỏi kèm công thức Toán KaTeX/mã nguồn hoặc trích xuất hàng loạt bằng AI.",
      steps: [
        {
          title: "Chọn hoặc tạo Thư mục (Cột trái)",
          action: "Nhấp vào một thư mục để lọc câu hỏi, hoặc bấm biểu tượng + để tạo thư mục chương mới.",
          purpose: "Giúp ma trận đề thi bốc câu hỏi ngẫu nhiên đúng theo từng chương học.",
          selector: "main aside, main [role='tree'], main ul",
        },
        {
          title: "Tìm kiếm & Lọc câu hỏi",
          action: "Nhập từ khóa hoặc chọn mức độ khó / loại câu hỏi ở thanh công cụ phía trên danh sách.",
          purpose: "Rà soát nhanh câu hỏi theo Chuẩn đầu ra và mức Bloom.",
          selector: "main input, main select",
        },
        {
          title: "Trích xuất AI hoặc Soạn câu hỏi mới",
          action: "Bấm 'Trích xuất AI' để tải tệp PDF/Word/văn bản và để AI sinh câu hỏi tự động để rà soát trước khi lưu.",
          purpose: "Tiết kiệm thời gian nhập liệu ngân hàng câu hỏi lớn.",
          selector: "main button",
        },
      ],
      shortcuts: [
        "Hỗ trợ công thức Toán KaTeX ($...$, $$...$$) và khối mã nguồn (```...```) khi soạn câu hỏi.",
      ],
    };
  }

  if (pathname.includes("/exams")) {
    return {
      title: "Trợ giúp — Phòng thi & Khảo thí Trực tuyến",
      summary: "Tạo đề thi cố định theo ma trận mức độ và chuẩn đầu ra, cấu hình phòng thi an ninh hoặc vào làm bài thi trực tuyến.",
      steps: [
        {
          title: "Chuẩn bị Ngân hàng Câu hỏi theo Chương & Chuẩn đầu ra",
          action: "Chọn tab 'Ngân hàng câu hỏi', tạo thư mục chương và soạn câu hỏi (hoặc dùng Trích xuất AI từ tài liệu) gắn đúng Chuẩn đầu ra và mức Bloom.",
          purpose: "Làm nguồn dữ liệu chuẩn hóa để ma trận đề thi bốc ngẫu nhiên công bằng cho từng thí sinh.",
          selector: "[role='tablist']",
        },
        {
          title: "Tạo đề thi cố định theo ma trận câu hỏi",
          action: "Chuyển sang tab 'Kỳ thi', bấm 'Tạo đề thi' để thiết lập số lượng câu theo từng chương/mức độ rồi xác nhận tạo.",
          purpose: "Đóng băng cấu trúc đề thi độc lập, tránh thay đổi đề khi sinh viên đang làm bài.",
          selector: "main button",
        },
        {
          title: "Cấu hình An ninh & Xuất bản Kỳ thi",
          action: "Trên thẻ đề thi, bấm Cấu hình để đặt giờ mở/đóng, thời lượng làm bài, mã PIN 6 ký tự, chế độ Kiểm soát chuyển tab và Xuất bản.",
          purpose: "Áp dụng quy tắc co giờ khi vào muộn và khóa Gia sư AI / Tài liệu trong suốt giờ thi.",
          selector: "main section, main table",
        },
        {
          title: "Vào phòng thi & Lưu bài tự động 2 tầng (Sinh viên)",
          action: "Sinh viên bấm 'Vào phòng thi', nhập mã PIN (nếu có) và làm bài; hệ thống tự động lưu trên máy lẫn đồng bộ ngầm lên máy chủ.",
          purpose: "Đảm bảo không bao giờ mất bài làm ngay cả khi mạng chập chờn.",
          selector: "main button",
        },
        {
          title: "Chấm tự luận, Công bố điểm & Phúc khảo 48 giờ",
          action: "Sau khi đóng đề, giảng viên rà soát nhật ký vi phạm, chấm câu tự luận rồi bấm Công bố điểm; sinh viên có 48 giờ gửi đơn phúc khảo nếu cần.",
          purpose: "Hoàn tất minh chứng khảo thí và đồng bộ điểm sang Sổ điểm môn học.",
          selector: "main button",
        },
      ],
      shortcuts: [
        "Chế độ Luyện tập (PRACTICE) không khóa chuyển tab; chế độ Kiểm soát (CONTROLLED) ghi nhận cảnh báo chuyển tab.",
      ],
    };
  }

  if (pathname.includes("/gradebook-unlocks")) {
    return {
      title: "Trợ giúp — Phê duyệt Mở khóa Sổ điểm",
      summary: "Xem xét yêu cầu mở khóa sổ điểm khẩn cấp do giảng viên gửi lên và lưu vết phê duyệt tối thiểu 30 ký tự.",
      steps: [
        {
          title: "Kiểm tra danh sách yêu cầu đang chờ",
          action: "Xem thông tin môn học, giảng viên đề nghị, số công văn và lý do xin mở khóa.",
          purpose: "Đảm bảo chỉ mở khóa các sổ điểm đã niêm phong khi có lý do học vụ chính đáng.",
          selector: "main table, main section",
        },
        {
          title: "Chọn quyết định & Nhập giải trình >= 30 ký tự",
          action: "Bấm 'Xử lý yêu cầu', chọn Phê duyệt hoặc Từ chối, nhập lý do từ 30 ký tự trở lên rồi Xác nhận.",
          purpose: "Mọi quyết định được ghi vĩnh viễn vào nhật ký kiểm toán hệ thống.",
          selector: "main button",
        },
      ],
      shortcuts: [
        "Nút xác nhận sẽ tự động khóa cho đến khi nội dung giải trình đạt đủ 30 ký tự.",
      ],
    };
  }

  if (pathname.includes("/reports")) {
    return {
      title: "Trợ giúp — Kết xuất Bảng điểm & Báo cáo Đào tạo",
      summary: "Xem trước bảng điểm tổng hợp 2 sheet (Điểm tín chỉ & Hồ sơ năng lực Chuẩn đầu ra) và xuất tệp Excel, CSV hoặc PDF.",
      steps: [
        {
          title: "Chuyển xem Sheet 1 (Tín chỉ) & Sheet 2 (Năng lực Chuẩn đầu ra)",
          action: "Nhấp giữa 2 tab để đối chiếu điểm tổng kết hệ 10/4/chữ và mức độ đạt từng chuẩn đầu ra của lớp.",
          purpose: "Kiểm tra tính nhất quán giữa điểm số và chuẩn đầu ra trước khi xuất biểu mẫu.",
          selector: "[role='tablist']",
        },
        {
          title: "Xem bằng chứng điểm từng sinh viên",
          action: "Nhấp vào tên một sinh viên trong bảng để mở ngăn kéo xem chi tiết nguồn tính điểm.",
          purpose: "Giải trình minh bạch mọi con số điểm thành phần khi sinh viên thắc mắc.",
          selector: "main table",
        },
        {
          title: "Nhập thông tin biểu mẫu & Xuất tệp",
          action: "Bấm Xuất Excel / CSV / PDF, tùy chọn nhập Tên Trường/Khoa, xem trước bản in rồi tải xuống.",
          purpose: "Tạo bảng điểm chuẩn nộp phòng đào tạo.",
          selector: "main button",
        },
      ],
      shortcuts: [
        "Nên khóa niêm phong sổ điểm trước khi xuất bản chính thức để bỏ watermark bản nháp.",
      ],
    };
  }

  if (pathname.includes("/gradebook")) {
    return {
      title: "Trợ giúp — Sổ điểm 4 Nhóm & Khóa sổ",
      summary: "Cấu hình cơ cấu 4 nhóm điểm (100%), nhập/sửa điểm trực tiếp hoặc từ Excel và niêm phong sổ điểm cuối kỳ.",
      steps: [
        {
          title: "Thiết lập Trọng số 4 Nhóm điểm (Tổng = 100%)",
          action: "Nhập phần trăm cho 4 nhóm: Chuyên cần, Bài tập, Giữa kỳ, Cuối kỳ rồi bấm 'Lưu trọng số'.",
          purpose: "Xác định công thức tính điểm tổng kết học phần đúng quy chế đào tạo.",
          selector: "main input[type='number']",
        },
        {
          title: "Kiểm tra & Điều chỉnh Điểm thành phần",
          action: "Tìm sinh viên theo tên hoặc mã số; bấm 'Bằng chứng' để đối chiếu nguồn điểm (QR, Bài tập, Trắc nghiệm) hoặc bấm 'Sửa điểm' để ghi đè có lưu vết.",
          purpose: "Tự động tính lại điểm hệ 10 (làm tròn 0.1), điểm hệ 4, điểm chữ và kiểm tra ngưỡng điểm liệt cuối kỳ.",
          selector: "main input[placeholder*='Tìm'], main table",
        },
        {
          title: "Nhập từ Excel hoặc Tính lại toàn lớp",
          action: "Dùng nút 'Nhập Excel/CSV' để xem trước và nạp điểm hàng loạt, hoặc bấm 'Tính lại' sau khi cập nhật nhiều cột điểm.",
          purpose: "Đồng bộ nhanh bảng điểm và đảm bảo mọi sinh viên được tính công thức mới nhất.",
          selector: "main button",
        },
        {
          title: "Công bố điểm & Khóa niêm phong cuối kỳ",
          action: "Khi hoàn tất chấm toàn lớp, bấm Công bố điểm để mở cho sinh viên xem, sau đó bấm 'Khóa niêm phong' và gõ chính xác KHOA DIEM.",
          purpose: "Chuyển sổ điểm sang trạng thái chỉ đọc vĩnh viễn trước khi xuất báo cáo nộp Phòng Đào tạo.",
          selector: "main button",
        },
      ],
      shortcuts: [
        "Thu gọn thanh menu bên trái để bảng điểm hiển thị rộng rãi hơn trên màn hình.",
      ],
    };
  }

  if (pathname.includes("/heatmap")) {
    return {
      title: "Trợ giúp — Phân tích mức độ nắm bài & Hỗ trợ sinh viên",
      summary: "Phát hiện sớm nội dung sinh viên còn yếu theo ma trận Tuần học × Chuẩn đầu ra (LO) và gửi nhắc nhở hỗ trợ kịp thời.",
      steps: [
        {
          title: "Chuyển giữa Bản đồ mức độ nắm bài & Cảnh báo Học tập",
          action: "Chọn tab 'Bản đồ mức độ nắm bài theo tuần' để xem tỷ lệ sai/vướng của cả lớp, hoặc tab 'Cảnh báo Học tập' để xem danh sách sinh viên cần hỗ trợ.",
          purpose: "Giúp giảng viên vừa thấy bức tranh tổng thể theo tuần, vừa xác định đúng cá nhân cần kèm cặp.",
          selector: "[role='tablist']",
        },
        {
          title: "Lọc nguồn dữ liệu đánh giá",
          action: "Chọn lọc theo Tất cả nguồn, Chỉ Trắc nghiệm hoặc Chỉ đối thoại Socratic để khoanh vùng nguyên nhân vướng mắc.",
          purpose: "Phân biệt rõ sinh viên vướng lúc đọc học liệu hay làm sai trong bài thi chính thức.",
          selector: "main button",
        },
        {
          title: "Nhấp vào ô trên Bản đồ Tuần × Chuẩn đầu ra",
          action: "Nhấp vào một ô màu (đặc biệt các ô đỏ 'Chưa nắm vững' > 40% sai/vướng) để mở bảng phân tích chi tiết bên phải.",
          purpose: "Xem ngay khái niệm cốt lõi sinh viên hay hiểu nhầm và câu hỏi có tỷ lệ sai cao nhất để giảng lại trên lớp.",
          selector: "main table",
        },
        {
          title: "Gửi nhắc nhở ôn tập riêng tư cho sinh viên",
          action: "Ở tab 'Cảnh báo Học tập', chọn sinh viên cần hỗ trợ, nhập lời khuyên ôn tập cụ thể và bấm Gửi.",
          purpose: "Tin nhắn hỗ trợ được gửi trực tiếp tới chuông thông báo của riêng sinh viên đó.",
          selector: "main button",
        },
      ],
      shortcuts: [
        "Bấm 'Làm mới phân tích' sau khi vừa chấm xong bài thi hoặc bài tập để cập nhật số liệu mới nhất.",
      ],
    };
  }

  if (pathname.includes("/materials") || tab === "materials" || params.has("tutorMaterial")) {
    return {
      title: "Trợ giúp — Học liệu tuần & Điểm dừng tương tác",
      summary: "Tổ chức bài giảng theo tuần, gắn điểm dừng kiểm tra hiểu bài trên Video/PDF và luyện tập cùng Socratic AI.",
      steps: [
        {
          title: "Mở tuần học & Chọn học liệu",
          action: "Nhấp vào tên tuần học để mở rộng, sau đó bấm 'Xem tài liệu / Xem video' ở học liệu muốn học hoặc kiểm tra.",
          purpose: "Mở trình xem học liệu 2 cột (nội dung tài liệu bên trái, câu hỏi & Socratic AI bên phải).",
          selector: "main section, main button",
        },
        {
          title: "Biên tập Điểm dừng & Câu hỏi Socratic (Giảng viên)",
          action: "Bấm nút cấu hình Điểm dừng / Socratic trên từng học liệu để thêm câu hỏi thủ công hoặc nhờ AI rải câu hỏi theo mức Bloom.",
          purpose: "Đảm bảo sinh viên thực sự đọc/xem và hiểu bài trước khi qua trang/tuần tiếp theo.",
          selector: "main button[title*='Điểm dừng'], main button",
        },
      ],
      shortcuts: [
        "Sinh viên có thể bấm biểu tượng Gia sư Socratic ở góc dưới phải để hỏi đáp bám sát giáo trình môn học.",
      ],
    };
  }

  if (pathname.includes("/attendance")) {
    return {
      title: "Trợ giúp — Điểm danh QR/PIN & Đơn xin phép",
      summary: "Điểm danh lớp học bằng mã QR xoay 30 giây / mã PIN 6 số, duyệt đơn xin nghỉ phép và cấu hình ngưỡng cấm thi.",
      steps: [
        {
          title: "Tạo buổi điểm danh hoặc Chọn tab chức năng",
          action: "Giảng viên chọn tạo buổi trực tiếp/bù hoặc chuyển giữa các tab Hôm nay / Lịch sử / Đơn xin phép / Chính sách.",
          purpose: "Quản lý toàn bộ phiên điểm danh và quy tắc chuyên cần (ngưỡng vắng mặc định 20%) tại một nơi.",
          selector: "[role='tablist'], main form",
        },
        {
          title: "Điểm danh bằng QR 30s / Mã PIN 6 ký tự",
          action: "Giảng viên chiếu mã QR + PIN cho lớp; Sinh viên nhập 6 số PIN hoặc mở máy quét QR để xác nhận có mặt.",
          purpose: "Mã QR tự xoay mỗi 30 giây giúp chống điểm danh hộ.",
          selector: "main input, main button",
        },
        {
          title: "Điều chỉnh nhanh trạng thái & Xuất danh sách",
          action: "Trên từng dòng sinh viên, bấm nhanh nút Có mặt / Muộn / Có phép / Không phép, hoặc xuất file Excel/CSV.",
          purpose: "Cập nhật trực tiếp tỷ lệ chuyên cần sang Sổ điểm.",
          selector: "main table",
        },
      ],
      shortcuts: [
        "Nhớ bấm 'Đóng phiên điểm danh' khi kết thúc buổi học để chốt trạng thái chuyên cần.",
      ],
    };
  }

  if (pathname.includes("/roster") || tab === "roster") {
    return {
      title: "Trợ giúp — Thành viên & Mã tham gia lớp",
      summary: "Cấp mã tham gia lớp 6 ký tự, nhập nhanh danh sách sinh viên từ Excel và xuất bảng danh sách lớp.",
      steps: [
        {
          title: "Quản lý Mã tham gia lớp (Join Code)",
          action: "Sao chép mã 6 ký tự gửi cho sinh viên, bật/tắt công tắc tự ghi danh hoặc bấm 'Xoay mã mới'.",
          purpose: "Kiểm soát việc sinh viên tự tham gia lớp học phần.",
          selector: "main section",
        },
        {
          title: "Nhập từ Excel / Thêm lẻ / Xuất danh sách",
          action: "Bấm 'Nhập Excel' để tải mẫu và xem trước danh sách trước khi lưu, hoặc bấm 'Thêm sinh viên' để thêm từng người.",
          purpose: "Đồng bộ nhanh danh sách lớp chính quy vào hệ thống.",
          selector: "main button",
        },
        {
          title: "Tìm kiếm & Quản lý thành viên",
          action: "Gõ tên/MSSV vào ô tìm kiếm để lọc nhanh sinh viên trong bảng.",
          purpose: "Kiểm tra vai trò và trạng thái ghi danh của từng sinh viên.",
          selector: "main input, main table",
        },
      ],
      shortcuts: [
        "Khi xoay mã Join Code mới, mã cũ sẽ lập tức hết hiệu lực.",
      ],
    };
  }

  if (tab === "announcements") {
    return {
      title: "Trợ giúp — Bảng tin & Thông báo Lớp học",
      summary: "Đăng thông báo học vụ gửi tới toàn bộ sinh viên, ghim tin quan trọng và trao đổi bình luận ngay dưới mỗi bài.",
      steps: [
        {
          title: "Đăng thông báo mới (Giảng viên)",
          action: "Bấm 'Đăng thông báo', nhập tiêu đề, nội dung, đính kèm tệp (nếu có) và chọn Ghim lên đầu nếu quan trọng.",
          purpose: "Tự động gửi thông báo tới chuông của toàn bộ sinh viên trong lớp.",
          selector: "main button",
        },
        {
          title: "Xem chi tiết & Bình luận",
          action: "Nhấp vào thẻ thông báo để đọc đầy đủ nội dung và nhập bình luận trao đổi bên dưới.",
          purpose: "Lưu trữ tập trung mọi trao đổi học vụ theo từng thông báo.",
          selector: "main article, main section",
        },
      ],
      shortcuts: [
        "Các bài được ghim luôn hiển thị cố định ở đầu Bảng tin.",
      ],
    };
  }

  if (pathname.startsWith("/admin")) {
    return {
      title: "Trợ giúp — Cổng Quản trị Hạ tầng A!HOC",
      summary: "Quản lý người dùng, phiên đăng nhập, giới hạn lưu lượng Gateway, sao lưu lưu trữ và giám sát hàng đợi/sức khỏe hệ thống.",
      steps: [
        {
          title: "Chọn phân hệ quản trị (Menu trái)",
          action: "Chọn nhóm Định danh & Biên mạng (Người dùng, Gateway, Mở khóa sổ điểm) hoặc Hạ tầng & Dữ liệu (Lưu trữ, Hàng đợi, Sức khỏe).",
          purpose: "Điều hướng đúng công cụ vận hành hạ tầng tầng 1.",
          selector: "aside nav",
        },
        {
          title: "Lọc, tìm kiếm & kiểm tra số liệu",
          action: "Dùng thanh tìm kiếm/bộ lọc hoặc nhấp vào từng dòng nhật ký để mở ngăn kéo chi tiết.",
          purpose: "Khoanh vùng nhanh sự cố bảo mật, truy vấn chậm hoặc tác vụ lỗi.",
          selector: "main input, main table",
        },
        {
          title: "Thực hiện tác vụ quản trị an toàn",
          action: "Mọi thao tác nhạy cảm (khóa tài khoản, thu hồi phiên, dọn tệp, tạo sao lưu) đều có hộp thoại xác nhận trước khi chạy.",
          purpose: "Ngăn ngừa thao tác nhầm gây gián đoạn hệ thống.",
          selector: "main button",
        },
      ],
      shortcuts: [
        "Hệ thống tự động khóa nút tự khóa chính mình hoặc khóa quản trị viên hoạt động duy nhất.",
      ],
    };
  }

  if (pathname.startsWith("/profile")) {
    return {
      title: "Trợ giúp — Hồ sơ & Định danh Cá nhân",
      summary: "Kiểm tra thông tin tài khoản, danh sách lớp đang tham gia và cập nhật họ tên / mã định danh (MSSV / Mã GV).",
      steps: [
        {
          title: "Kiểm tra thông tin định danh & Vai trò theo môn (Cột trái)",
          action: "Xem email, vai trò hệ thống và danh sách các lớp học phần bạn đang dạy hoặc theo học.",
          purpose: "Đảm bảo tài khoản đang được gán đúng lớp và đúng vai trò.",
          selector: "main dl",
        },
        {
          title: "Cập nhật Họ tên & Mã định danh (Cột phải)",
          action: "Chỉnh sửa họ tên hoặc MSSV/Mã GV rồi bấm 'Lưu thay đổi' (nút tự mở khóa khi bạn có chỉnh sửa).",
          purpose: "Đồng bộ chính xác tên và mã số trên bảng điểm danh, biên bản Viva và sổ điểm.",
          selector: "main form",
        },
      ],
      shortcuts: [
        "Nếu rời trang khi chưa lưu thay đổi, trình duyệt sẽ hiện cảnh báo nhắc bạn.",
      ],
    };
  }

  if (/^\/courses\/[^/]+$/.test(pathname)) {
    return {
      title: "Trợ giúp — Tổng quan & Đề cương Môn học",
      summary: "Nắm bắt đích đến học tập qua Chuẩn đầu ra (LO) & dải phổ Bloom ở phía trên, sau đó xem/soạn thảo Đề cương chi tiết ở phía dưới.",
      steps: [
        {
          title: "Bước 1: Thiết lập Chuẩn đầu ra & Dải phổ 6 mức Bloom",
          action: "Xem 6 thẻ phân bổ mức Bloom (Nhớ → Sáng tạo) ở trên cùng; Giảng viên bấm 'Thêm chuẩn đầu ra' để tạo mới hoặc sắp xếp thứ tự.",
          purpose: "Bộ Chuẩn đầu ra là khóa ngữ nghĩa gắn kết toàn bộ học liệu, câu hỏi thi và bảng Rubric về sau.",
          selector: "main table, main button",
        },
        {
          title: "Bước 2: Nhập hoặc Chỉnh sửa Đề cương chi tiết 16 mục",
          action: "Cuộn xuống khối Đề cương chi tiết học phần, bấm 'Nhập đề cương' (dán văn bản / tải tệp Word .docx) hoặc bấm 'Chỉnh sửa' để cập nhật từng mục rồi Lưu.",
          purpose: "Cung cấp đầy đủ thông tin học phần, phân bổ tiết, tài liệu và cơ cấu đánh giá cho sinh viên; có thể tự tạo sẵn chương bên Học liệu.",
          selector: "main form, main button",
        },
        {
          title: "Bước 3: Tạo Danh sách Lớp & Cấp Mã tham gia (Join Code)",
          action: "Mở mục 'Thành viên' trên thanh điều hướng trái để nhập danh sách sinh viên từ Excel hoặc sao chép mã tham gia 6 ký tự gửi cho lớp.",
          purpose: "Đưa đúng sinh viên vào lớp học phần trước khi mở học liệu và bài kiểm tra.",
          selector: "aside nav",
        },
        {
          title: "Bước 4: Xuất bản Môn học & Điều hướng Học liệu / Khảo thí",
          action: "Chuyển trạng thái môn học sang 'Đang mở' (yêu cầu có ít nhất 1 Chuẩn đầu ra), sau đó dùng menu trái để vào Học liệu, Điểm danh, Bài tập, Khảo thí và Sổ điểm.",
          purpose: "Mở toàn bộ chu trình học tập và đánh giá khép kín của môn học.",
          selector: "aside nav",
        },
      ],
      shortcuts: [
        "Cần tối thiểu 1 Chuẩn đầu ra (LO) trước khi chuyển trạng thái môn học sang Đã xuất bản.",
      ],
    };
  }

  return {
    title: "Trợ giúp — Danh sách Môn học A!HOC",
    summary: "Cổng điều phối các môn học bạn đang giảng dạy hoặc theo học, kèm bảng việc cần làm sắp đến hạn.",
    steps: [
      {
        title: "Tìm kiếm & Lọc môn học theo vai trò",
        action: "Chọn tab Tất cả / Giảng dạy / Đang học hoặc gõ tên/mã môn vào ô tìm kiếm (bấm phím / để nhảy nhanh vào ô tìm).",
        purpose: "Tìm nhanh đúng lớp học phần cần làm việc.",
        selector: "[role='tablist'], main input",
      },
      {
        title: "Tạo môn mới hoặc Nhập mã tham gia lớp",
        action: "Giảng viên bấm 'Tạo môn học' / 'Nhân bản mẫu'; Sinh viên bấm 'Tham gia bằng mã' và nhập mã 6 ký tự.",
        purpose: "Mở lớp học mới hoặc ghi danh ngay vào lớp học phần.",
        selector: "main button",
      },
      {
        title: "Mở môn học & Theo dõi Việc cần làm (Cột phải)",
        action: "Nhấp vào một thẻ môn học để vào không gian lớp, hoặc bấm vào đầu việc sắp đến hạn ở cột phải để mở thẳng bài tập/kỳ thi.",
        purpose: "Không bỏ lỡ bất kỳ hạn nộp bài tập hay lịch thi nào.",
        selector: "main aside, main a[href*='/courses/']",
      },
    ],
    shortcuts: [
      "Nhấn nút thu gọn ở góc trên thanh menu trái nếu muốn mở rộng tối đa vùng hiển thị.",
    ],
  };
}
