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
import { Plus, Trash2 } from "lucide-react";
import type { UniversitySyllabus } from "../../../../../core/utils/syllabusTypes";
import { mmInputClass } from "../../../components/FormField";

interface EditorListsProps {
  syllabus: UniversitySyllabus;
  onChange: (next: UniversitySyllabus) => void;
}

export const SyllabusEditorLists: React.FC<EditorListsProps> = ({ syllabus, onChange }) => {
  const inputCls = `${mmInputClass(false)} !py-1.5 text-sm`;

  const updateInstructor = (idx: number, key: "nameAndDegree" | "department" | "specialty", val: string) => {
    const next = syllabus.instructors.map((item, i) => (i === idx ? { ...item, [key]: val } : item));
    onChange({ ...syllabus, instructors: next });
  };

  const updateSchedule = (idx: number, key: "chapter" | "content" | "theoryHours" | "practiceHours", val: string | number) => {
    const next = syllabus.scheduleRows.map((item, i) => (i === idx ? { ...item, [key]: val } : item));
    onChange({ ...syllabus, scheduleRows: next });
  };

  const updateAssess = (idx: number, key: "component" | "weight" | "method", val: string | number) => {
    const next = syllabus.assessments.map((item, i) => (i === idx ? { ...item, [key]: val } : item));
    onChange({ ...syllabus, assessments: next });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/80 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#475569]">Giảng viên tham gia</span>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...syllabus,
                instructors: [...syllabus.instructors, { nameAndDegree: "", department: "", specialty: "" }],
              })
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline"
          >
            <Plus className="h-3.5 w-3.5" /> Thêm giảng viên
          </button>
        </div>
        {syllabus.instructors.map((ins, i) => (
          <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-10 items-center">
            <input className={`${inputCls} sm:col-span-4`} placeholder="Họ tên & Học vị" value={ins.nameAndDegree} onChange={(e) => updateInstructor(i, "nameAndDegree", e.target.value)} />
            <input className={`${inputCls} sm:col-span-3`} placeholder="Đơn vị công tác" value={ins.department} onChange={(e) => updateInstructor(i, "department", e.target.value)} />
            <input className={`${inputCls} sm:col-span-2`} placeholder="Chuyên ngành" value={ins.specialty} onChange={(e) => updateInstructor(i, "specialty", e.target.value)} />
            <button type="button" onClick={() => onChange({ ...syllabus, instructors: syllabus.instructors.filter((_, k) => k !== i) })} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/80 p-3">
          <label className="block text-xs font-semibold text-[#475569] mb-1">A. Tài liệu học tập chính (mỗi dòng 1 tài liệu)</label>
          <textarea
            rows={3}
            className={inputCls}
            value={syllabus.mainMaterials.join("\n")}
            onChange={(e) => onChange({ ...syllabus, mainMaterials: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })}
          />
        </div>
        <div className="rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/80 p-3">
          <label className="block text-xs font-semibold text-[#475569] mb-1">B. Tài liệu tham khảo (mỗi dòng 1 tài liệu)</label>
          <textarea
            rows={3}
            className={inputCls}
            value={syllabus.referenceMaterials.join("\n")}
            onChange={(e) => onChange({ ...syllabus, referenceMaterials: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })}
          />
        </div>
      </div>

      <div className="rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/80 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#475569]">Phân bổ theo chương/tuần</span>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...syllabus,
                scheduleRows: [...syllabus.scheduleRows, { chapter: `Chương ${syllabus.scheduleRows.length + 1}`, content: "", theoryHours: 4, practiceHours: 2 }],
              })
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline"
          >
            <Plus className="h-3.5 w-3.5" /> Thêm chương
          </button>
        </div>
        {syllabus.scheduleRows.map((row, i) => (
          <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-center">
            <input className={`${inputCls} sm:col-span-3`} placeholder="Chương" value={row.chapter} onChange={(e) => updateSchedule(i, "chapter", e.target.value)} />
            <input className={`${inputCls} sm:col-span-5`} placeholder="Nội dung" value={row.content} onChange={(e) => updateSchedule(i, "content", e.target.value)} />
            <input type="number" min={0} className={`${inputCls} sm:col-span-2`} placeholder="Tiết LT" value={row.theoryHours} onChange={(e) => updateSchedule(i, "theoryHours", Number(e.target.value) || 0)} />
            <input type="number" min={0} className={`${inputCls} sm:col-span-1`} placeholder="BT" value={row.practiceHours} onChange={(e) => updateSchedule(i, "practiceHours", Number(e.target.value) || 0)} />
            <button type="button" onClick={() => onChange({ ...syllabus, scheduleRows: syllabus.scheduleRows.filter((_, k) => k !== i) })} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      <div className="rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/80 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#475569]">Tổ chức đánh giá môn học</span>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...syllabus,
                assessments: [...syllabus.assessments, { component: "", weight: 0.2, method: "" }],
              })
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline"
          >
            <Plus className="h-3.5 w-3.5" /> Thêm hình thức
          </button>
        </div>
        {syllabus.assessments.map((a, i) => (
          <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-center">
            <input className={`${inputCls} sm:col-span-5`} placeholder="Thành phần" value={a.component} onChange={(e) => updateAssess(i, "component", e.target.value)} />
            <input type="number" step="0.05" min={0} max={1} className={`${inputCls} sm:col-span-2`} placeholder="Trọng số" value={a.weight} onChange={(e) => updateAssess(i, "weight", Number(e.target.value) || 0)} />
            <input className={`${inputCls} sm:col-span-4`} placeholder="Hình thức" value={a.method} onChange={(e) => updateAssess(i, "method", e.target.value)} />
            <button type="button" onClick={() => onChange({ ...syllabus, assessments: syllabus.assessments.filter((_, k) => k !== i) })} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <input
          className={inputCls}
          placeholder="Công thức tính điểm (ví dụ: Điểm HP = 0.4 * ĐQT + 0.6 * ĐKT)"
          value={syllabus.formulaText}
          onChange={(e) => onChange({ ...syllabus, formulaText: e.target.value })}
        />
      </div>
    </div>
  );
};
