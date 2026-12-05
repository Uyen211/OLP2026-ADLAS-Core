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

import React from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { validateSyllabus } from "../../../../../core/utils/syllabusParser";
import type { UniversitySyllabus } from "../../../../../core/utils/syllabusTypes";

interface ImportSyllabusPreviewProps {
  syllabus: UniversitySyllabus;
  autoCreateModules: boolean;
  autoCreateLos: boolean;
  onToggleModules: (v: boolean) => void;
  onToggleLos: (v: boolean) => void;
}

export const ImportSyllabusPreview: React.FC<ImportSyllabusPreviewProps> = ({
  syllabus,
  autoCreateModules,
  autoCreateLos,
  onToggleModules,
  onToggleLos,
}) => {
  const issues = validateSyllabus(syllabus);
  const emptyFields: string[] = [];
  if (!syllabus.purpose.trim()) emptyFields.push("Mục đích");
  if (!syllabus.majorExerciseGuidance.trim()) emptyFields.push("Định hướng bài tập lớn");
  if (!syllabus.counselingGuidance.trim()) emptyFields.push("Tư vấn & hướng dẫn");
  if (syllabus.instructors.length === 0) emptyFields.push("Danh sách giảng viên");

  return (
    <div className="space-y-4">
      <div className="rounded-[14px] border border-emerald-200 bg-emerald-50/80 p-3.5 text-sm text-emerald-900">
        <div className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>Đã nhận diện cấu trúc đề cương học phần</span>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
          <div>Học phần: <strong>{syllabus.courseNameVi || "Chưa rõ"}</strong></div>
          <div>Mã số: <strong>{syllabus.courseCode || "Giữ mã hiện tại"}</strong></div>
          <div>Tín chỉ: <strong>{syllabus.totalCredits} ({syllabus.theoryCredits} LT, {syllabus.practiceCredits} TH)</strong></div>
          <div>Phân bổ: <strong>{syllabus.scheduleRows.length} chương · {syllabus.assessments.length} thành phần điểm</strong></div>
        </div>
      </div>

      {(issues.length > 0 || emptyFields.length > 0) && (
        <div className="rounded-[14px] border border-amber-300 bg-amber-50/90 p-3.5 text-xs text-amber-900 space-y-1.5">
          {issues.map((issue, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>{issue.message}</span>
            </div>
          ))}
          {emptyFields.length > 0 && (
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>Các mục đang để trống (sẽ hiển thị &ldquo;Chưa cập nhật&rdquo;): {emptyFields.join(", ")}.</span>
            </div>
          )}
        </div>
      )}

      <div className="space-y-2 rounded-[14px] border border-[rgba(15,23,42,0.08)] bg-white/80 p-3.5 text-sm">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={autoCreateModules}
            onChange={(e) => onToggleModules(e.target.checked)}
            className="mt-1 rounded border-slate-300 text-[#0284C7]"
          />
          <span>
            Tự động tạo danh sách Chương/Tuần học bên tab Học liệu từ bảng Mục 14A
            <span className="ml-1 text-xs text-[#64748B]">({syllabus.scheduleRows.length} chương)</span>
          </span>
        </label>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={autoCreateLos}
            onChange={(e) => onToggleLos(e.target.checked)}
            className="mt-1 rounded border-slate-300 text-[#0284C7]"
          />
          <span>
            Tự động tạo Chuẩn đầu ra (LO) nếu tìm thấy trong nội dung
            <span className="ml-1 text-xs text-[#64748B]">({syllabus.parsedLos.length} chuẩn đầu ra)</span>
          </span>
        </label>
      </div>
    </div>
  );
};
