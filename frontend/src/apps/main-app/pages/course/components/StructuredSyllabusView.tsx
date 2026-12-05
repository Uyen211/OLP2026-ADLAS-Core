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

import React, { useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronRight } from "lucide-react";
import type { UniversitySyllabus } from "../../../../../core/utils/syllabusTypes";
import { validateSyllabus } from "../../../../../core/utils/syllabusParser";

const EmptyText: React.FC = () => <span className="italic text-[#94A3B8]">Chưa cập nhật</span>;

const FieldItem: React.FC<{ label: string; value?: string | React.ReactNode }> = ({ label, value }) => (
  <div className="rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/75 p-3">
    <div className="text-xs font-semibold text-[#64748B]">{label}</div>
    <div className="mt-1 whitespace-pre-line text-sm text-[#0F172A]">
      {value && String(value).trim() !== "" ? value : <EmptyText />}
    </div>
  </div>
);

const SectionCard: React.FC<{
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}> = ({ title, open, onToggle, children }) => (
  <div className="rounded-[16px] border border-white/85 bg-white/75 shadow-sm">
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold text-[#0F172A] hover:bg-white/60 rounded-[16px]"
    >
      <span className="text-sm sm:text-base">{title}</span>
      {open ? <ChevronDown className="h-4 w-4 text-[#64748B]" /> : <ChevronRight className="h-4 w-4 text-[#64748B]" />}
    </button>
    {open && <div className="border-t border-[rgba(15,23,42,0.06)] p-4 space-y-3">{children}</div>}
  </div>
);

export const StructuredSyllabusView: React.FC<{ syllabus: UniversitySyllabus }> = ({ syllabus }) => {
  const [openCards, setOpenCards] = useState<Record<number, boolean>>({ 1: true, 2: true, 3: true, 4: true, 5: true });
  const issues = useMemo(() => validateSyllabus(syllabus), [syllabus]);
  const sumTheory = syllabus.scheduleRows.reduce((s, r) => s + Number(r.theoryHours || 0), 0);
  const sumPractice = syllabus.scheduleRows.reduce((s, r) => s + Number(r.practiceHours || 0), 0);
  const sumWeight = syllabus.assessments.reduce((s, a) => s + Number(a.weight || 0), 0);
  const toggle = (id: number) => setOpenCards((p) => ({ ...p, [id]: !p[id] }));

  return (
    <div className="space-y-3">
      {issues.length > 0 && (
        <div className="rounded-[14px] border border-amber-300 bg-amber-50/90 p-3 text-sm text-amber-900 space-y-1">
          {issues.map((item, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{item.message}</span>
            </div>
          ))}
        </div>
      )}

      <SectionCard title="1. Thông tin chung & Giảng viên tham gia" open={openCards[1]} onToggle={() => toggle(1)}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <FieldItem label="Tên học phần (Tiếng Việt)" value={syllabus.courseNameVi} />
          <FieldItem label="Tên học phần (Tiếng Anh)" value={syllabus.courseNameEn} />
          <FieldItem label="Mã số học phần & Phân loại" value={`${syllabus.courseCode || "—"} · ${syllabus.category}`} />
          <FieldItem
            label="Số tín chỉ"
            value={`${syllabus.totalCredits} tín chỉ (${syllabus.theoryCredits} Lý thuyết, ${syllabus.practiceCredits} Thực hành/Bài tập)`}
          />
          <FieldItem
            label="Phân bổ thời gian"
            value={`${syllabus.totalHours} tiết (${syllabus.theoryHours} Lý thuyết, ${syllabus.practiceHours} Bài tập/Thảo luận)`}
          />
          <FieldItem label="Môn học tiên quyết" value={syllabus.prerequisiteCourses} />
          <FieldItem label="Môn học trước" value={syllabus.priorCourses} />
        </div>
        <div className="overflow-x-auto rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/80">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F5FBFD] text-xs text-[#475569]">
              <tr>
                <th className="px-3 py-2">STT</th>
                <th className="px-3 py-2">Họ và tên / Học vị</th>
                <th className="px-3 py-2">Đơn vị công tác</th>
                <th className="px-3 py-2">Chuyên ngành</th>
              </tr>
            </thead>
            <tbody>
              {syllabus.instructors.length === 0 ? (
                <tr><td colSpan={4} className="px-3 py-3 text-center"><EmptyText /></td></tr>
              ) : (
                syllabus.instructors.map((ins, i) => (
                  <tr key={i} className="border-t border-[rgba(15,23,42,0.06)]">
                    <td className="px-3 py-2">{i + 1}</td>
                    <td className="px-3 py-2 font-medium">{ins.nameAndDegree || <EmptyText />}</td>
                    <td className="px-3 py-2">{ins.department || <EmptyText />}</td>
                    <td className="px-3 py-2">{ins.specialty || <EmptyText />}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="2. Mô tả, Mục đích, Yêu cầu & Phương pháp" open={openCards[2]} onToggle={() => toggle(2)}>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <FieldItem label="Mô tả môn học" value={syllabus.description} />
          <FieldItem label="Mục đích" value={syllabus.purpose} />
          <FieldItem label="Yêu cầu đối với sinh viên" value={syllabus.studentRequirements} />
          <FieldItem label="Phương pháp giảng dạy & học tập" value={syllabus.teachingMethods} />
          <FieldItem label="Định hướng bài tập nhỏ" value={syllabus.smallExerciseGuidance} />
          <FieldItem label="Định hướng bài tập lớn" value={syllabus.majorExerciseGuidance} />
        </div>
        <FieldItem label="Tư vấn và hướng dẫn sinh viên" value={syllabus.counselingGuidance} />
      </SectionCard>

      <SectionCard title="3. Tài liệu học tập & Tham khảo" open={openCards[3]} onToggle={() => toggle(3)}>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/75 p-3">
            <div className="text-xs font-semibold text-[#64748B]">A. Tài liệu học tập (Giáo trình chính)</div>
            {syllabus.mainMaterials.length === 0 ? (
              <div className="mt-1 text-sm"><EmptyText /></div>
            ) : (
              <ul className="mt-1.5 list-disc pl-5 text-sm space-y-1">
                {syllabus.mainMaterials.map((m, i) => <li key={i}>{m}</li>)}
              </ul>
            )}
          </div>
          <div className="rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/75 p-3">
            <div className="text-xs font-semibold text-[#64748B]">B. Tài liệu tham khảo</div>
            {syllabus.referenceMaterials.length === 0 ? (
              <div className="mt-1 text-sm"><EmptyText /></div>
            ) : (
              <ul className="mt-1.5 list-disc pl-5 text-sm space-y-1">
                {syllabus.referenceMaterials.map((m, i) => <li key={i}>{m}</li>)}
              </ul>
            )}
          </div>
        </div>
      </SectionCard>

      <SectionCard title="4. Nội dung chi tiết & Phân bổ thời gian" open={openCards[4]} onToggle={() => toggle(4)}>
        <div className="overflow-x-auto rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/80">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F5FBFD] text-xs text-[#475569]">
              <tr>
                <th className="px-3 py-2">STT</th>
                <th className="px-3 py-2">Chương / Tuần</th>
                <th className="px-3 py-2">Nội dung</th>
                <th className="px-3 py-2 text-right">Tiết Lý thuyết</th>
                <th className="px-3 py-2 text-right">Tiết Bài tập</th>
              </tr>
            </thead>
            <tbody>
              {syllabus.scheduleRows.length === 0 ? (
                <tr><td colSpan={5} className="px-3 py-3 text-center"><EmptyText /></td></tr>
              ) : (
                <>
                  {syllabus.scheduleRows.map((row, i) => (
                    <tr key={i} className="border-t border-[rgba(15,23,42,0.06)]">
                      <td className="px-3 py-2">{i + 1}</td>
                      <td className="px-3 py-2 font-medium">{row.chapter}</td>
                      <td className="px-3 py-2">{row.content}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{row.theoryHours}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{row.practiceHours}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-[rgba(15,23,42,0.12)] bg-[#F5FBFD] font-semibold">
                    <td colSpan={3} className="px-3 py-2">Tổng cộng ({sumTheory + sumPractice}/{syllabus.totalHours} tiết)</td>
                    <td className="px-3 py-2 text-right tabular-nums">{sumTheory}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{sumPractice}</td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
        <FieldItem label="B. Nội dung chi tiết" value={syllabus.detailedContent} />
      </SectionCard>

      <SectionCard title="5. Tổ chức đánh giá môn học" open={openCards[5]} onToggle={() => toggle(5)}>
        <div className="overflow-x-auto rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/80">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F5FBFD] text-xs text-[#475569]">
              <tr>
                <th className="px-3 py-2">Thành phần đánh giá</th>
                <th className="px-3 py-2 text-right">Trọng số</th>
                <th className="px-3 py-2">Hình thức / Phương pháp</th>
              </tr>
            </thead>
            <tbody>
              {syllabus.assessments.length === 0 ? (
                <tr><td colSpan={3} className="px-3 py-3 text-center"><EmptyText /></td></tr>
              ) : (
                <>
                  {syllabus.assessments.map((a, i) => (
                    <tr key={i} className="border-t border-[rgba(15,23,42,0.06)]">
                      <td className="px-3 py-2 font-medium">{a.component}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{a.weight}</td>
                      <td className="px-3 py-2">{a.method || <EmptyText />}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-[rgba(15,23,42,0.12)] bg-[#F5FBFD] font-semibold">
                    <td className="px-3 py-2">Tổng trọng số</td>
                    <td className="px-3 py-2 text-right tabular-nums">{Number(sumWeight.toFixed(2))}</td>
                    <td className="px-3 py-2" />
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
        <FieldItem label="Công thức tính điểm tổng kết" value={syllabus.formulaText} />
      </SectionCard>
    </div>
  );
};
