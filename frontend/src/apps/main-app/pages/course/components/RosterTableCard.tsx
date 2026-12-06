// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core
//
// SPDX-License-Identifier: MIT
// @version   1.0.1
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/TLU_TNU
// This software is open-source under the MIT License for unrestricted educational reuse.

import React from "react";
import { Search, Trash2, Users } from "lucide-react";
import { Badge, GlassSurfaceCard } from "../../../../../components/ui";
import type { RosterItemResponse } from "../../../../../types/course";

interface RosterTableCardProps {
  totalStudents: number;
  searchQuery: string;
  loadingRoster: boolean;
  rosterItems: RosterItemResponse[];
  isReadOnly: boolean;
  onSearchChange: (q: string) => void;
  onRemoveStudent: (student: RosterItemResponse) => void;
}

export const RosterTableCard: React.FC<RosterTableCardProps> = ({
  totalStudents,
  searchQuery,
  loadingRoster,
  rosterItems,
  isReadOnly,
  onSearchChange,
  onRemoveStudent,
}) => {
  return (
    <div data-tour="roster-table">
    <GlassSurfaceCard variant="solid" padding="none" className="overflow-hidden">
      <div className="flex flex-col justify-between gap-3 border-b border-[rgba(15,23,42,0.08)] px-6 py-4 sm:flex-row sm:items-center bg-white/60">
        <div>
          <h3 className="font-display text-base font-bold text-[#0F172A]">Danh sách sinh viên</h3>
          <p className="font-numeric text-xs text-[#64748B] tabular-nums">
            Tổng số: {totalStudents} sinh viên
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm theo họ tên hoặc MSSV…"
            className="w-full min-h-[40px] rounded-[12px] border border-[rgba(15,23,42,0.12)] bg-white/90 py-2 pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
          />
        </div>
      </div>

      {loadingRoster ? (
        <div className="p-8 text-center text-sm text-[#64748B]">
          Đang tải danh sách sinh viên…
        </div>
      ) : rosterItems.length === 0 ? (
        <div className="p-10 text-center space-y-2">
          <div className="mx-auto w-11 h-11 rounded-2xl bg-[#E0F2FE]/80 border border-[#BAE6FD] flex items-center justify-center">
            <Users className="h-5 w-5 text-[#0284C7]" />
          </div>
          <p className="text-sm font-medium text-[#475569]">
            Chưa có sinh viên nào trong danh sách lớp.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[rgba(15,23,42,0.08)] bg-[#F8FAFC]/85 text-xs font-semibold text-[#475569]">
                <th className="px-6 py-3">STT</th>
                <th className="px-6 py-3">MSSV</th>
                <th className="px-6 py-3">Họ và tên</th>
                <th className="px-6 py-3">Email</th>
                <th className="px-6 py-3">Nhóm</th>
                <th className="px-6 py-3">Trạng thái</th>
                {!isReadOnly && <th className="px-6 py-3 text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(15,23,42,0.06)] text-sm">
              {rosterItems.map((student, idx) => (
                <tr key={student.user_id} className="hover:bg-[#F0F9FF]/55 transition-colors">
                  <td className="px-6 py-3.5 font-numeric text-xs text-[#64748B] tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="px-6 py-3.5 font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                    {student.user_code || "—"}
                  </td>
                  <td className="px-6 py-3.5 font-semibold text-[#0F172A]">{student.full_name}</td>
                  <td className="px-6 py-3.5 text-[#475569]">{student.email}</td>
                  <td className="px-6 py-3.5">
                    {student.group_name ? (
                      <Badge variant="primary">{student.group_name}</Badge>
                    ) : (
                      <span className="text-xs text-[#64748B]">Chưa xếp nhóm</span>
                    )}
                  </td>
                  <td className="px-6 py-3.5">
                    <Badge
                      variant={
                        student.status === "ACTIVE"
                          ? "success"
                          : student.status === "COMPLETED"
                          ? "primary"
                          : "neutral"
                      }
                    >
                      {student.status === "ACTIVE"
                        ? "Đang học"
                        : student.status === "COMPLETED"
                        ? "Hoàn thành"
                        : "Đã rời lớp"}
                    </Badge>
                  </td>
                  {!isReadOnly && (
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        aria-label={`Xóa ${student.full_name}`}
                        onClick={() => onRemoveStudent(student)}
                        className="inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1.5 text-xs font-semibold text-[#C83246] hover:bg-[#FFF1F2] transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Xóa</span>
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </GlassSurfaceCard>
    </div>
  );
};
