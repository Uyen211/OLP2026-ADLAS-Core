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
import { Eye, Pencil, Search } from "lucide-react";
import type { GradeCategory, GradebookPageData, StudentGrade } from "../../../../../types/gradebook";
import { GlassSurfaceCard } from "../../../../../components/ui";
import { MmButton } from "../../../components/MmButton";
import { CATEGORY_LABELS, scoreText } from "../hooks/useGradebook";

interface GradeMatrixTableProps {
  data: GradebookPageData | null;
  students: StudentGrade[];
  orderedCategories: GradeCategory[];
  query: string;
  onQueryChange: (q: string) => void;
  busy: boolean;
  isLocked: boolean;
  onShowBreakdown: (student: StudentGrade) => void;
  onEditStudent: (student: StudentGrade) => void;
}

export const GradeMatrixTable: React.FC<GradeMatrixTableProps> = ({
  data,
  students,
  orderedCategories,
  query,
  onQueryChange,
  busy,
  isLocked,
  onShowBreakdown,
  onEditStudent,
}) => (
  <GlassSurfaceCard variant="glass" padding="none" className="overflow-hidden">
    <div className="flex flex-col justify-between gap-3 border-b border-[rgba(15,23,42,0.08)] p-5 sm:flex-row sm:items-center">
      <div>
        <h2 className="font-display text-lg font-bold text-[#0F172A]">Danh sách sinh viên</h2>
        <p className="mt-1 text-sm text-[#475569]">
          Trọng số hiện tại: <strong className="tabular-nums">{data?.total_weight ?? 0}%</strong>
          {data && !data.is_ready && " · Cần hoàn chỉnh cấu trúc 100% để tính tổng kết."}
        </p>
      </div>
      <label className="relative block w-full sm:max-w-xs">
        <span className="sr-only">Tìm sinh viên</span>
        <Search size={16} className="absolute left-3 top-3 text-[#64748B]" />
        <input
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Tìm tên, mã hoặc email"
          className="min-h-10 w-full rounded-[12px] border border-[rgba(15,23,42,0.12)] bg-white/90 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
        />
      </label>
    </div>

    {busy && !data ? (
      <div className="p-10 text-center text-sm text-mm-text-secondary" role="status">
        Đang tải sổ điểm…
      </div>
    ) : !students.length ? (
      <div className="p-10 text-center">
        <p className="font-semibold text-[#0F2236]">
          {query ? "Không tìm thấy sinh viên" : "Chưa có sinh viên đang học"}
        </p>
        <p className="mt-1 text-sm text-mm-text-secondary">
          {query ? "Thử tìm theo tên hoặc mã sinh viên khác." : "Sinh viên trong danh sách môn học sẽ xuất hiện tại đây."}
        </p>
      </div>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] border-separate border-spacing-0 text-left text-sm">
          <thead className="bg-[#f5fbfd] text-xs text-mm-text-secondary">
            <tr>
              <th scope="col" className="min-w-52 border-b border-r border-mm-border px-4 py-3">
                Sinh viên
              </th>
              {orderedCategories.map((category) => (
                <th scope="col" key={category.category_key} className="min-w-28 border-b border-mm-border px-3 py-3">
                  <span className="block font-semibold text-[#0F2236]">{CATEGORY_LABELS[category.category_key]}</span>
                  <span className="mt-0.5 block">({category.weight_percent}%)</span>
                </th>
              ))}
              <th scope="col" className="min-w-28 border-b border-l border-mm-border px-3 py-3">
                Tổng kết
              </th>
              <th scope="col" className="min-w-44 border-b border-l border-mm-border px-3 py-3 text-right">
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody>
            {students.map((student) => (
              <tr key={student.user_id} className="group hover:bg-[#f5fbfd]">
                <th scope="row" className="border-b border-r border-mm-border bg-white px-4 py-3 text-left group-hover:bg-[#f5fbfd]">
                  <span className="block font-semibold text-[#0F2236]">{student.full_name}</span>
                  <span className="mt-0.5 block text-xs font-normal text-mm-text-secondary">
                    {student.user_code || student.email}
                  </span>
                </th>
                {orderedCategories.map((category) => (
                  <td key={category.category_key} className="border-b border-mm-border px-3 py-3 tabular-nums text-[#0F2236]">
                    {scoreText(student.category_scores[category.category_key])}
                  </td>
                ))}
                <td className="border-b border-l border-mm-border bg-white px-3 py-3 group-hover:bg-[#f5fbfd]">
                  <span className="font-semibold tabular-nums text-[#0F2236]">
                    {student.total_score_10 == null
                      ? "—"
                      : student.is_provisional
                        ? String(Number(Number(student.total_score_10).toFixed(2)))
                        : scoreText(student.total_score_10)}
                  </span>
                  <span className="mt-0.5 block text-xs text-mm-text-secondary">
                    {student.is_provisional ? "Tạm tính" : student.letter_grade ?? "Đã tính"}
                  </span>
                </td>
                <td className="border-b border-l border-mm-border px-3 py-3 text-right">
                  <div className="inline-flex items-center justify-end gap-2">
                    <MmButton variant="secondary" size="sm" onClick={() => onShowBreakdown(student)}>
                      <Eye size={14} /> Bằng chứng
                    </MmButton>
                    <MmButton variant="secondary" size="sm" disabled={isLocked} onClick={() => onEditStudent(student)}>
                      <Pencil size={14} /> Sửa điểm
                    </MmButton>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </GlassSurfaceCard>
);
