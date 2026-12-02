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

import React from "react";
import { Search, Trash2, Users } from "lucide-react";
import { MmCard } from "../../../components/MmCard";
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
    <MmCard variant="standard" radius="card" padding="none">
      <div className="flex flex-col justify-between gap-3 border-b border-mm-divider px-6 py-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="font-mm-mid text-lg font-medium text-mm-heading">Danh sách sinh viên</h3>
          <p className="font-mm-data text-xs text-mm-text-muted">Tổng số: {totalStudents} sinh viên</p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mm-text-muted" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm theo họ tên hoặc MSSV..."
            className="w-full rounded-full border border-mm-border bg-mm-bg py-2 pl-10 pr-4 font-mm-ui text-sm text-mm-text placeholder:text-mm-text-muted focus:border-mm-blue-hover focus:outline-none focus:ring-2 focus:ring-mm-blue-hover/20"
          />
        </div>
      </div>

      {loadingRoster ? (
        <div className="p-8 text-center font-mm-ui text-sm text-mm-text-muted">
          Đang tải danh sách sinh viên...
        </div>
      ) : rosterItems.length === 0 ? (
        <div className="p-10 text-center">
          <Users className="mx-auto mb-3 h-8 w-8 text-mm-text-muted" />
          <p className="font-mm-ui text-sm text-mm-text-secondary">
            Chưa có sinh viên nào trong danh sách lớp.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-mm-divider bg-mm-divider/40 font-mm-ui text-xs font-medium text-mm-text-secondary">
                <th className="px-6 py-3">STT</th>
                <th className="px-6 py-3">MSSV</th>
                <th className="px-6 py-3">Họ và tên</th>
                <th className="px-6 py-3">Email</th>
                <th className="px-6 py-3">Nhóm</th>
                <th className="px-6 py-3">Trạng thái</th>
                {!isReadOnly && <th className="px-6 py-3 text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-mm-divider font-mm-ui text-sm">
              {rosterItems.map((student, idx) => (
                <tr key={student.user_id} className="hover:bg-mm-divider/20">
                  <td className="px-6 py-3.5 font-mm-data text-xs text-mm-text-muted">{idx + 1}</td>
                  <td className="px-6 py-3.5 font-mm-mono text-xs text-mm-heading">
                    {student.user_code || "—"}
                  </td>
                  <td className="px-6 py-3.5 font-medium text-mm-heading">{student.full_name}</td>
                  <td className="px-6 py-3.5 text-mm-text-secondary">{student.email}</td>
                  <td className="px-6 py-3.5">
                    {student.group_name ? (
                      <span className="inline-flex rounded-full bg-mm-blue-light/50 px-2.5 py-0.5 text-xs font-medium text-mm-blue-deep">
                        {student.group_name}
                      </span>
                    ) : (
                      <span className="text-xs text-mm-text-muted">Chưa xếp nhóm</span>
                    )}
                  </td>
                  <td className="px-6 py-3.5">
                    <span
                      className={
                        student.status === "ACTIVE"
                          ? "inline-flex rounded-full bg-mm-success-bg px-2.5 py-0.5 text-xs font-medium text-mm-success"
                          : student.status === "COMPLETED"
                            ? "inline-flex rounded-full bg-mm-blue-light/50 px-2.5 py-0.5 text-xs font-medium text-mm-blue-deep"
                            : "inline-flex rounded-full bg-mm-divider px-2.5 py-0.5 text-xs font-medium text-mm-text-muted"
                      }
                    >
                      {student.status === "ACTIVE"
                        ? "Đang học"
                        : student.status === "COMPLETED"
                          ? "Hoàn thành"
                          : "Đã rời lớp"}
                    </span>
                  </td>
                  {!isReadOnly && (
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        aria-label={`Xóa ${student.full_name}`}
                        onClick={() => onRemoveStudent(student)}
                        className="inline-flex items-center gap-1 rounded-mm-btn px-2.5 py-1.5 text-xs font-medium text-mm-danger hover:bg-mm-danger-bg"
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
    </MmCard>
  );
};
