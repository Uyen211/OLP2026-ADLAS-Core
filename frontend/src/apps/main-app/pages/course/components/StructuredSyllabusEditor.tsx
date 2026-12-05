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
import { RichTextEditor } from "../../../../../components/editors/RichTextEditor";
import type { UniversitySyllabus } from "../../../../../core/utils/syllabusTypes";
import { FormField, mmInputClass } from "../../../components/FormField";
import { SyllabusEditorLists } from "./SyllabusEditorLists";

interface StructuredSyllabusEditorProps {
  syllabus: UniversitySyllabus;
  syllabusHtml: string;
  onChangeStructured: (next: UniversitySyllabus) => void;
  onChangeRawHtml: (html: string) => void;
}

export const StructuredSyllabusEditor: React.FC<StructuredSyllabusEditorProps> = ({
  syllabus,
  syllabusHtml,
  onChangeStructured,
  onChangeRawHtml,
}) => {
  const [mode, setMode] = useState<"form" | "rich">("form");
  const inputCls = `${mmInputClass(false)} !py-1.5 text-sm`;
  const patch = (partial: Partial<UniversitySyllabus>) => onChangeStructured({ ...syllabus, ...partial });

  return (
    <div className="space-y-3">
      <div className="inline-flex rounded-[12px] border border-[rgba(15,23,42,0.1)] bg-white/75 p-1">
        <button
          type="button"
          onClick={() => setMode("form")}
          className={`rounded-[9px] px-3 py-1.5 text-xs font-semibold transition ${
            mode === "form" ? "bg-[#0284C7] text-white" : "text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          Biểu mẫu 16 mục
        </button>
        <button
          type="button"
          onClick={() => setMode("rich")}
          className={`rounded-[9px] px-3 py-1.5 text-xs font-semibold transition ${
            mode === "rich" ? "bg-[#0284C7] text-white" : "text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          Soạn thảo văn bản
        </button>
      </div>

      {mode === "rich" ? (
        <RichTextEditor
          value={syllabusHtml}
          onChange={onChangeRawHtml}
          editorClassName="min-h-[400px] max-h-[600px] overflow-y-auto scroll-contain"
        />
      ) : (
        <div className="min-h-[400px] max-h-[600px] overflow-y-auto scroll-contain rounded-[14px] border border-[rgba(15,23,42,0.08)] bg-[#F8FAFC]/80 p-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FormField label="Tên học phần (Tiếng Việt)">
              <input className={inputCls} value={syllabus.courseNameVi} onChange={(e) => patch({ courseNameVi: e.target.value })} />
            </FormField>
            <FormField label="Tên học phần (Tiếng Anh)">
              <input className={inputCls} value={syllabus.courseNameEn} onChange={(e) => patch({ courseNameEn: e.target.value })} />
            </FormField>
            <FormField label="Phân loại">
              <select
                className={inputCls}
                value={syllabus.category}
                onChange={(e) => patch({ category: e.target.value as "Bắt buộc" | "Tự chọn" })}
              >
                <option value="Bắt buộc">Bắt buộc</option>
                <option value="Tự chọn">Tự chọn</option>
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
            <FormField label="Tín chỉ tổng">
              <input type="number" min={1} className={inputCls} value={syllabus.totalCredits} onChange={(e) => patch({ totalCredits: Number(e.target.value) || 0 })} />
            </FormField>
            <FormField label="Tín chỉ Lý thuyết">
              <input type="number" min={0} className={inputCls} value={syllabus.theoryCredits} onChange={(e) => patch({ theoryCredits: Number(e.target.value) || 0 })} />
            </FormField>
            <FormField label="Tín chỉ Thực hành">
              <input type="number" min={0} className={inputCls} value={syllabus.practiceCredits} onChange={(e) => patch({ practiceCredits: Number(e.target.value) || 0 })} />
            </FormField>
            <FormField label="Tổng số tiết">
              <input type="number" min={0} className={inputCls} value={syllabus.totalHours} onChange={(e) => patch({ totalHours: Number(e.target.value) || 0 })} />
            </FormField>
            <FormField label="Tiết Lý thuyết">
              <input type="number" min={0} className={inputCls} value={syllabus.theoryHours} onChange={(e) => patch({ theoryHours: Number(e.target.value) || 0 })} />
            </FormField>
            <FormField label="Tiết Bài tập">
              <input type="number" min={0} className={inputCls} value={syllabus.practiceHours} onChange={(e) => patch({ practiceHours: Number(e.target.value) || 0 })} />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Môn học tiên quyết">
              <input className={inputCls} value={syllabus.prerequisiteCourses} onChange={(e) => patch({ prerequisiteCourses: e.target.value })} />
            </FormField>
            <FormField label="Môn học trước">
              <input className={inputCls} value={syllabus.priorCourses} onChange={(e) => patch({ priorCourses: e.target.value })} />
            </FormField>
            <FormField label="Mô tả môn học">
              <textarea rows={2} className={inputCls} value={syllabus.description} onChange={(e) => patch({ description: e.target.value })} />
            </FormField>
            <FormField label="Mục đích">
              <textarea rows={2} className={inputCls} value={syllabus.purpose} onChange={(e) => patch({ purpose: e.target.value })} />
            </FormField>
            <FormField label="Yêu cầu đối với sinh viên">
              <textarea rows={2} className={inputCls} value={syllabus.studentRequirements} onChange={(e) => patch({ studentRequirements: e.target.value })} />
            </FormField>
            <FormField label="Phương pháp giảng dạy & học tập">
              <textarea rows={2} className={inputCls} value={syllabus.teachingMethods} onChange={(e) => patch({ teachingMethods: e.target.value })} />
            </FormField>
            <FormField label="Định hướng bài tập nhỏ">
              <input className={inputCls} value={syllabus.smallExerciseGuidance} onChange={(e) => patch({ smallExerciseGuidance: e.target.value })} />
            </FormField>
            <FormField label="Định hướng bài tập lớn">
              <input className={inputCls} value={syllabus.majorExerciseGuidance} onChange={(e) => patch({ majorExerciseGuidance: e.target.value })} />
            </FormField>
          </div>

          <FormField label="Tư vấn và hướng dẫn sinh viên">
            <input className={inputCls} value={syllabus.counselingGuidance} onChange={(e) => patch({ counselingGuidance: e.target.value })} />
          </FormField>

          <SyllabusEditorLists syllabus={syllabus} onChange={onChangeStructured} />

          <FormField label="Nội dung chi tiết theo chương">
            <textarea rows={3} className={inputCls} value={syllabus.detailedContent} onChange={(e) => patch({ detailedContent: e.target.value })} />
          </FormField>
        </div>
      )}
    </div>
  );
};
