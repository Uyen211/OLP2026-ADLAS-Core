// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    ADLAS Team (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

export const ERROR_MESSAGES: Record<string, string> = {
  "E-1": "Vui lòng điền đầy đủ các trường bắt buộc.",
  "E-2": "Dữ liệu nhập vào chưa đúng định dạng yêu cầu.",
  "E-3": "Mật khẩu xác nhận không trùng khớp.",
  "E-4": "Dữ liệu đã tồn tại trong hệ thống, vui lòng kiểm tra lại.",
  "E-5": "Tên đăng nhập hoặc mật khẩu không chính xác.",
  "E-AUTH-EXPIRED": "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.",
  "E-6": "Tài khoản tạm thời bị khóa do nhập sai quá 5 lần liên tiếp. Vui lòng thử lại sau 15 phút.",
  "E-7": "Tệp tải lên vượt quá dung lượng tối đa cho phép (25MB).",
  "E-FILE-TYPE": "Định dạng tệp không được hỗ trợ. Vui lòng dùng .zip, .tar.gz, .pdf, .docx hoặc .pptx.",
  "E-AUTH-02": "Email hoặc mã định danh (MSSV / Mã giảng viên) đã được sử dụng.",
  "E-AUTH-04": "Tài khoản của bạn đã bị quản trị viên khóa. Vui lòng liên hệ bộ phận hỗ trợ.",
  "E-8": "Bài nộp đã quá hạn chót đóng cổng (Until Date).",
  "E-14": "Sổ điểm đã khóa vĩnh viễn, không thể thay đổi danh sách lớp hoặc điểm số.",
  "E-ROSTER-03": "Mã tham gia lớp không tồn tại hoặc không đúng định dạng 6 ký tự.",
  "E-ROSTER-04": "Lớp học phần hiện đã đóng cổng tự ghi danh bằng mã.",
  "E-RESET-INVALID": "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.",
  "E-LO-IN-USE": "Chuẩn đầu ra đang được sử dụng trong học liệu hoặc bài kiểm tra, không thể xóa.",
  "E-COURSE-STATE": "Không thể thực hiện thao tác này ở trạng thái hiện tại của môn học.",
  "E-JOIN-01": "Mã vào lớp không tồn tại hoặc lớp học đã đóng ghi danh.",
  "E-JOIN-02": "Bạn đã thử nhập mã vào lớp quá nhiều lần. Vui lòng chờ 1 phút rồi thử lại.",
  "E-ROSTER-01": "Tệp danh sách sinh viên không đúng định dạng hoặc thiếu cột bắt buộc.",
  "E-ROSTER-02": "Sinh viên này đã có trong danh sách lớp học.",
  "E-COURSE-FORBIDDEN": "Bạn không có quyền thực hiện thao tác này trong môn học.",
  "E-COURSE-NOT-FOUND": "Không tìm thấy dữ liệu môn học yêu cầu.",
  "E-9": "Hành vi dán nội dung (Paste) bị vô hiệu hóa trong phòng thi Viva nhằm đảm bảo tính trung thực học thuật.",
  "E-AIGRADE-VIVA-UNSEALED": "Cần hoàn tất và niêm phong phiên Viva trước khi tạo đề xuất chấm điểm AI.",
  "E-AIGRADE-COLUMN": "Bài tập chưa được liên kết với cột sổ điểm đang hoạt động.",
  "E-AIGRADE-GRADE-VERSION": "Điểm đã thay đổi so với lúc tạo đề xuất AI. Vui lòng tải lại hoặc tạo lại đề xuất mới.",
  "E-AIGRADE-NO-EVIDENCE": "Đề xuất AI chưa đủ minh chứng hoặc lý giải cho từng tiêu chí.",
  "E-GRADE-CONFLICT": "Điểm đã được cập nhật ở phiên khác. Vui lòng tải lại trang trước khi lưu.",
  "E-GIT-01": "Không thể kết nối tới kho lưu trữ Git công khai. Vui lòng kiểm tra lại đường dẫn hoặc quyền truy cập.",
  "E-VIVA-01": "Cảnh báo chuyển cửa sổ/tab! Hệ thống đã ghi nhận vi phạm rời phòng thi vào nhật ký giám sát.",
  "E-VIVA-02": "Không tìm thấy phiên vấn đáp Viva cho bài nộp này.",
  "E-VIVA-03": "Phiên vấn đáp Viva đã hoàn tất và được niêm phong.",
  "E-VIVA-04": "Đã hết thời gian làm bài vấn đáp Viva. Hệ thống đã tự động niêm phong biên bản.",
  "E-VIVA-PREPARING": "Hệ thống AI đang hoàn tất phân tích bài nộp để tạo câu hỏi vấn đáp. Vui lòng chờ trong giây lát.",
  "E-ASSESSMENT-02": "Bạn không có quyền thực hiện thao tác này trên bài tập hoặc bài nộp.",
  "E-ASSESSMENT-TOPIC-MODE": "Bài tập này đang dùng danh sách đề tài do giảng viên chỉ định, sinh viên không thể tự đề xuất.",
  "E-SUB-01": "Bài nộp đã quá hạn chót cho phép nộp trễ (Until Date).",
  "E-SUB-02": "Mô tả giải trình sử dụng AI phải từ 20 ký tự trở lên.",
  "E-ASN-01": "Lịch nộp bài không hợp lệ: yêu cầu thời điểm mở nhận bài nhỏ hơn hoặc bằng Hạn nộp (Due Date) và Hạn đóng cổng (Until Date) lớn hơn hoặc bằng Hạn nộp.",
  "E-ASN-02": "Bài tập này chưa đến thời điểm mở nhận bài theo lịch đã cấu hình.",
  "E-ASN-03": "Bạn đã sử dụng hết số lần nộp bài tối đa cho phép của bài tập này.",
  "E-ASN-04": "Không thể xóa bài tập vì đã có bài nộp của sinh viên trong hệ thống.",
  "E-RUB-01": "Tổng điểm tối đa của các tiêu chí trong bảng Rubric phải đạt đúng 10.0 điểm.",
  "E-RUB-02": "Bảng Rubric đã tự động đóng băng do đã có bài nộp của sinh viên, không thể chỉnh sửa.",
  "E-RUB-03": "Chuẩn đầu ra (LO) được chọn không thuộc môn học hiện tại.",
  "E-PLG-01": "Bạn phải tích chọn xác nhận cam kết liêm chính học thuật và khai báo AI hợp lệ trước khi tiếp tục.",
  "E-EXP-01": "Vẫn còn sinh viên chưa đủ điểm thành phần. Vui lòng tích xác nhận xuất bản dự kiến trước khi tải tệp.",
  "E-REP-01": "Chỉ Giảng viên phụ trách lớp học phần hoặc Quản trị viên mới có quyền xuất bảng điểm và báo cáo.",
  "E-REP-02": "Không tìm thấy dữ liệu sổ điểm hoặc lớp học phần để kết xuất báo cáo.",
  "E-VIVA-WORD-COUNT": "Câu trả lời vấn đáp phải đạt tối thiểu 50 từ trước khi gửi.",
  "E-EXAM-03": "Ngân hàng câu hỏi không đủ số lượng câu hỏi hợp lệ theo ma trận đề thi yêu cầu.",
  "E-SEC-01": "Khung giờ mở đề thi phải lớn hơn hoặc bằng thời lượng làm bài quy định.",
  "E-SEC-02": "Mật khẩu phòng thi không chính xác. Vui lòng kiểm tra lại với Giảng viên.",
  "E-SEC-03": "Địa chỉ IP máy trạm không thuộc dải IP phòng máy được phép dự thi.",
  "E-EXAM-DRAFT": "Bài kiểm tra chưa được giảng viên xuất bản.",
  "E-EXAM-CLOSED": "Kỳ thi chưa mở hoặc đã đóng cổng nộp bài. Hãy kiểm tra thời gian mở đề và hạn nộp hiển thị trên trang kỳ thi.",
  "E-EXAM-MAX-ATTEMPTS": "Bạn đã sử dụng hết số lượt làm bài cho phép.",
  "E-EXAM-BANNED": "Bạn đang trong danh sách cấm thi môn học này; vui lòng liên hệ giảng viên.",
  "E-REG-01": "Đã quá thời hạn 48 giờ gửi đơn phúc khảo kể từ thời điểm ghi nhận điểm.",
  "E-10": "Mất kết nối mạng! Bài làm vẫn đang được lưu an toàn trên máy của bạn và sẽ tự động đồng bộ khi có mạng.",
  "E-13": "Tài liệu học tập và Gia sư AI đang tạm khóa trong thời gian làm bài thi.",
  "E-EXAM-NOT-FOUND": "Không tìm thấy dữ liệu khảo thí yêu cầu.",
  "E-EXAM-FORBIDDEN": "Bạn không có quyền thực hiện thao tác này trong phân hệ khảo thí.",
  "E-EXAM-STATE": "Bài kiểm tra không ở trạng thái cho phép thực hiện thao tác này.",
  "E-VIEW-01": "Không hỗ trợ xem trước định dạng tệp này.",
  "E-VIEW-02": "Chỉ hỗ trợ xem trước tệp văn bản UTF-8 hoặc tài liệu PDF/DOCX/ảnh hợp lệ.",
  "E-VIEW-03": "Tệp quá lớn để xem trước trực tiếp (tối đa 512KB cho tệp văn bản).",
  "E-VIEW-404": "Không tìm thấy tệp minh chứng trong gói bài nộp.",
  "E-LEARN-NOT-FOUND": "Không tìm thấy bài học hoặc học liệu yêu cầu.",
  "E-LEARN-CIRCULAR": "Không thể thiết lập điều kiện tiên quyết vòng tròn giữa các bài học.",
  "E-LEARN-QUOTA": "Tệp học liệu vượt quá dung lượng tối đa cho phép.",
  "E-LEARN-FORMAT": "Định dạng tệp học liệu không được hỗ trợ.",
  "E-LEARN-LOCKED": "Bài học đang tạm khóa, vui lòng hoàn thành điều kiện tiên quyết trước.",
  NETWORK_ERROR: "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.",
  UNKNOWN_ERROR: "Đã xảy ra lỗi không xác định. Vui lòng thử lại sau.",
};

const OVERLOADED_CODES = new Set([
  "E-1",
  "E-2",
  "E-5",
  "E-7",
  "E-ASSESSMENT-02",
  "E-EXAM-STATE",
  "E-EXAM-03",
]);

function hasDescriptiveVietnamese(text?: string): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  if (!trimmed || trimmed === "[object Object]" || trimmed.startsWith("Traceback")) {
    return false;
  }
  return /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
    trimmed
  );
}

export function resolveErrorMessage(code?: string, fallback?: string): string {
  const trimmedFallback = fallback?.trim();
  if (trimmedFallback && hasDescriptiveVietnamese(trimmedFallback)) {
    if (!code || OVERLOADED_CODES.has(code) || !ERROR_MESSAGES[code]) {
      return trimmedFallback;
    }
  }
  if (code && ERROR_MESSAGES[code]) {
    return ERROR_MESSAGES[code];
  }
  if (trimmedFallback && trimmedFallback.length > 0 && trimmedFallback !== "[object Object]") {
    return trimmedFallback;
  }
  return ERROR_MESSAGES.UNKNOWN_ERROR;
}
