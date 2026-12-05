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

export interface SyllabusInstructor {
  nameAndDegree: string;
  department: string;
  specialty: string;
}

export interface SyllabusScheduleRow {
  chapter: string;
  content: string;
  theoryHours: number;
  practiceHours: number;
}

export interface SyllabusAssessmentItem {
  component: string;
  weight: number;
  method: string;
}

export interface ParsedLearningObjective {
  code: string;
  description: string;
}

export interface UniversitySyllabus {
  courseNameVi: string;
  courseNameEn: string;
  courseCode: string;
  category: "Bắt buộc" | "Tự chọn";
  totalCredits: number;
  theoryCredits: number;
  practiceCredits: number;
  totalHours: number;
  theoryHours: number;
  practiceHours: number;
  prerequisiteCourses: string;
  priorCourses: string;
  description: string;
  purpose: string;
  studentRequirements: string;
  smallExerciseGuidance: string;
  majorExerciseGuidance: string;
  counselingGuidance: string;
  teachingMethods: string;
  instructors: SyllabusInstructor[];
  mainMaterials: string[];
  referenceMaterials: string[];
  scheduleRows: SyllabusScheduleRow[];
  detailedContent: string;
  assessments: SyllabusAssessmentItem[];
  formulaText: string;
  parsedLos: ParsedLearningObjective[];
}

export interface SyllabusValidationIssue {
  level: "warning" | "info";
  message: string;
}

export function createEmptySyllabus(
  courseName = "",
  courseCode = "",
  credits = 3
): UniversitySyllabus {
  return {
    courseNameVi: courseName,
    courseNameEn: "",
    courseCode,
    category: "Bắt buộc",
    totalCredits: credits,
    theoryCredits: Math.max(1, credits - 1),
    practiceCredits: credits > 1 ? 1 : 0,
    totalHours: credits * 15,
    theoryHours: Math.max(1, credits - 1) * 15,
    practiceHours: (credits > 1 ? 1 : 0) * 15,
    prerequisiteCourses: "",
    priorCourses: "",
    description: "",
    purpose: "",
    studentRequirements: "",
    smallExerciseGuidance: "",
    majorExerciseGuidance: "",
    counselingGuidance: "",
    teachingMethods: "",
    instructors: [],
    mainMaterials: [],
    referenceMaterials: [],
    scheduleRows: [],
    detailedContent: "",
    assessments: [
      { component: "Điểm quá trình (Chuyên cần, bài tập, kiểm tra)", weight: 0.4, method: "Đánh giá thường xuyên" },
      { component: "Thi kết thúc học phần", weight: 0.6, method: "Thi viết / Thực hành" },
    ],
    formulaText: "Điểm HP = 0.4 * ĐQT + 0.6 * ĐKT",
    parsedLos: [],
  };
}

export const SAMPLE_CSE280_SYLLABUS_TEXT = `ĐỀ CƯƠNG CHI TIẾT HỌC PHẦN
1. Tên học phần: Ngôn ngữ lập trình (Programming Language)
2. Mã số học phần: CSE280
3. Phân loại: Bắt buộc
4. Số tín chỉ: 3 (2 LT, 1 BT/TH)
5. Phân bổ thời gian: Tổng tiết: 45 (Lý thuyết: 30, Bài tập/Thảo luận: 15)
6. Môn học tiên quyết: Nhập môn lập trình (CSE101)
   Môn học trước: Cấu trúc dữ liệu và giải thuật (CSE201)
7. Mô tả môn học: Cung cấp nguyên lý thiết kế, cú pháp, ngữ nghĩa và các mô hình lập trình hiện đại.
8. Mục đích: Giúp sinh viên nắm vững bản chất ngôn ngữ lập trình và lựa chọn công cụ phù hợp.
9. Yêu cầu đối với sinh viên: Tham dự tối thiểu 80% số tiết, hoàn thành bài tập thực hành hàng tuần.
10. Định hướng bài tập:
   - Bài tập nhỏ: Phân tích cú pháp và kiểu dữ liệu theo tuần.
   - Bài tập lớn: Xây dựng trình thông dịch biểu thức đơn giản.
11. Tư vấn và hướng dẫn sinh viên: Giờ tiếp sinh viên thứ Tư hàng tuần tại phòng Bộ môn.
12. Phương pháp giảng dạy và học tập: Thuyết giảng kết hợp thảo luận tình huống và thực hành phòng máy.
13. Giảng viên tham gia:
1 | TS. Nguyễn Văn An | Khoa Công nghệ thông tin | Kỹ thuật phần mềm
14. Tài liệu học tập:
A. Tài liệu học tập (Giáo trình chính):
- Robert W. Sebesta, Concepts of Programming Languages, 12th Edition, Pearson.
B. Tài liệu tham khảo:
- Michael L. Scott, Programming Language Pragmatics, Morgan Kaufmann.
15. Nội dung chi tiết môn học:
A. Bảng phân bổ theo chương/tuần:
1 | Chương 1 | Tổng quan và lịch sử ngôn ngữ lập trình | 6 | 3
2 | Chương 2 | Cú pháp và ngữ nghĩa hình thức | 8 | 4
3 | Chương 3 | Kiểu dữ liệu, biến và tầm vực | 8 | 4
4 | Chương 4 | Chương trình con và trừu tượng hóa | 8 | 4
B. Nội dung chi tiết:
Chương 1 trình bày tiêu chí đánh giá ngôn ngữ; Chương 2 phân tích văn phạm phi ngữ cảnh; Chương 3 và 4 đi sâu vào hệ thống kiểu và cơ chế truyền tham số.
16. Tổ chức đánh giá môn học:
- Điểm quá trình | 0.4 | Chuyên cần và bài tập thực hành
- Thi kết thúc học phần | 0.6 | Thi viết tự luận kết hợp trắc nghiệm
Công thức: Điểm HP = 0.4 * ĐQT + 0.6 * ĐKT
Chuẩn đầu ra:
LO1: Phân tích được cú pháp, ngữ nghĩa và cơ chế hoạt động của ngôn ngữ lập trình.
LO2: Vận dụng được mô hình lập trình hướng đối tượng và hàm để giải quyết bài toán.`;
