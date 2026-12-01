// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// SPDX-License-Identifier: MIT

import React, { useState } from "react";
import {
  Users,
  Search,
  Plus,
} from "lucide-react";
import type { StudentGroupResponse, TopicResponse, AssignmentGroupRosterStudent } from "../../../../types/assessment";
import { assessmentService } from "../../../../services/assessmentService";

interface GroupSupervisionTableProps {
  assignmentId: string;
  groups: StudentGroupResponse[];
  topics?: TopicResponse[];
  roster: AssignmentGroupRosterStudent[];
  canEdit: boolean;
  onRefresh: () => void;
  onSelectGroupForDetails?: (group: StudentGroupResponse) => void;
}

export const GroupSupervisionTable: React.FC<GroupSupervisionTableProps> = ({
  assignmentId,
  groups,
  roster,
  canEdit,
  onRefresh,
}) => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [newGroupName, setNewGroupName] = useState("");
  const [selectedStudentToAdd, setSelectedStudentToAdd] = useState<{ [groupId: string]: string }>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredGroups = groups.filter((g) => {
    const matchSearch =
      g.group_name.toLowerCase().includes(search.toLowerCase()) ||
      (g.join_code || "").toLowerCase().includes(search.toLowerCase()) ||
      (g.topic_title || "").toLowerCase().includes(search.toLowerCase()) ||
      g.members?.some(
        (m) =>
          (m.student_name || "").toLowerCase().includes(search.toLowerCase()) ||
          (m.student_email || "").toLowerCase().includes(search.toLowerCase())
      );
    if (!matchSearch) return false;
    if (statusFilter === "HAS_TOPIC") return Boolean(g.topic_id);
    if (statusFilter === "NO_TOPIC") return !g.topic_id;
    return true;
  });

  const handleAddMember = async (groupId: string) => {
    const studentId = selectedStudentToAdd[groupId];
    if (!studentId) return;
    try {
      setLoading(true);
      await assessmentService.addGroupMember(groupId, studentId);
      setSelectedStudentToAdd((prev) => ({ ...prev, [groupId]: "" }));
      onRefresh();
    } catch (err: any) {
      setError(err?.message || "Không thể thêm thành viên");
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveMember = async (groupId: string, memberId: string, memberName: string) => {
    if (!confirm(`Xóa thành viên "${memberName}" khỏi nhóm?`)) return;
    try {
      setLoading(true);
      await assessmentService.removeGroupMember(groupId, memberId);
      onRefresh();
    } catch (err: any) {
      setError(err?.message || "Không thể xóa thành viên");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      await assessmentService.createGroup(assignmentId, {
        group_name: newGroupName.trim() || undefined,
        member_ids: [],
      });
      setNewGroupName("");
      onRefresh();
    } catch (err: any) {
      setError(err?.message || "Không thể tạo nhóm mới");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[rgba(15,34,54,0.12)] bg-white p-6 shadow-sm space-y-5">
      {/* Header & Quick Create */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[rgba(15,34,54,0.08)] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#EAF6FA] text-[#0F2236]">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#0F2236]">
              Danh Sách Nhóm Sinh Viên ({groups.length} nhóm)
            </h3>
            <p className="text-xs text-[#4A5F75] mt-0.5">
              Quản lý thành viên, mã mời tham gia và phân bổ đề tài theo chuẩn quy định
            </p>
          </div>
        </div>

        {canEdit && (
          <form onSubmit={handleCreateGroup} className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Tên nhóm mới..."
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              className="px-3 py-2 text-xs rounded-[10px] border border-[rgba(15,34,54,0.2)] bg-white text-[#0F2236] focus:border-[#7FBBDD] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#0F2236] text-white text-xs font-semibold hover:bg-[#173452] transition-colors shadow-sm disabled:opacity-50"
            >
              <Plus className="w-4 h-4 text-[#F58B05]" />
              <span>Lập nhóm</span>
            </button>
          </form>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[rgba(185,28,28,0.28)] text-xs text-[#B91C1C] flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-bold underline ml-2">Đóng</button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#4A5F75]" />
          <input
            type="text"
            placeholder="Tìm theo tên nhóm, đề tài, sinh viên..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-[10px] border border-[rgba(15,34,54,0.2)] bg-[#F5FBFD] text-[#0F2236] placeholder-[#4A5F75] focus:bg-white focus:border-[#7FBBDD] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-[10px] border border-[rgba(15,34,54,0.2)] bg-white text-[#0F2236] focus:border-[#7FBBDD] focus:outline-none"
          >
            <option value="ALL">Tất cả tình trạng ({filteredGroups.length})</option>
            <option value="HAS_TOPIC">Đã chọn đề tài</option>
            <option value="NO_TOPIC">Chưa chọn đề tài</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="overflow-x-auto border border-[rgba(15,34,54,0.12)] rounded-xl">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[rgba(15,34,54,0.12)] font-semibold text-[#0F2236]">
              <th className="py-3.5 px-4 w-[20%]">NHÓM &amp; MÃ MỜI</th>
              <th className="py-3.5 px-4 w-[35%]">THÀNH VIÊN</th>
              <th className="py-3.5 px-4 w-[30%]">ĐỀ TÀI ĐĂNG KÝ</th>
              <th className="py-3.5 px-4 w-[15%] text-right">TRẠNG THÁI</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[rgba(15,34,54,0.08)] font-normal text-[#0F2236]">
            {filteredGroups.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-10 text-center text-[#4A5F75]">
                  Chưa có nhóm nào được lập hoặc không tìm thấy kết quả phù hợp.
                </td>
              </tr>
            ) : (
              filteredGroups.map((group) => {
                const members = group.members || [];

                return (
                  <tr key={group.id} className="hover:bg-[#F5FBFD] transition-colors">
                    {/* Nhóm & Mã */}
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-bold text-[#0F2236] text-sm">{group.group_name}</div>
                      <div className="mt-1 flex items-center gap-1.5">
                        <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-md bg-[#EAF6FA] text-[#0F2236] border border-[#7FBBDD]">
                          Mã {group.join_code}
                        </span>
                      </div>
                    </td>

                    {/* Thành viên */}
                    <td className="py-3.5 px-4 align-top">
                      <div className="space-y-1.5">
                        {members.map((m) => (
                          <div key={m.id} className="flex items-center justify-between gap-2 text-xs">
                            <span className="flex items-center gap-1.5 truncate">
                              <span className="text-[#0F2236] font-medium">{m.student_name || m.student_email}</span>
                              {m.role === "LEADER" ? (
                                <span className="rounded-full bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-bold text-[#B45309] border border-[rgba(245,139,5,0.45)]">
                                  Trưởng nhóm
                                </span>
                              ) : (
                                <span className="text-[10px] text-[#4A5F75]">Thành viên</span>
                              )}
                            </span>
                            {canEdit && m.role !== "LEADER" && (
                              <button
                                type="button"
                                onClick={() => handleRemoveMember(group.id, m.student_id, m.student_name || "")}
                                className="text-[#B91C1C] hover:text-[#991B1B] text-xs font-medium ml-2"
                                title="Gỡ khỏi nhóm"
                              >
                                Gỡ
                              </button>
                            )}
                          </div>
                        ))}

                        {/* Add student inline */}
                        {canEdit && (
                          <div className="flex items-center gap-1.5 pt-2">
                            <select
                              value={selectedStudentToAdd[group.id] || ""}
                              onChange={(e) =>
                                setSelectedStudentToAdd((prev) => ({
                                  ...prev,
                                  [group.id]: e.target.value,
                                }))
                              }
                              className="w-full text-xs rounded-[8px] border border-[rgba(15,34,54,0.2)] p-1.5 bg-white text-[#0F2236]"
                            >
                              <option value="">+ Thêm sinh viên vào nhóm...</option>
                              {roster
                                .filter((s) => !s.is_grouped)
                                .map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.full_name} ({s.email})
                                  </option>
                                ))}
                            </select>
                            {selectedStudentToAdd[group.id] && (
                              <button
                                type="button"
                                onClick={() => handleAddMember(group.id)}
                                className="px-2.5 py-1.5 text-xs font-semibold rounded-[8px] bg-[#0F2236] text-white hover:bg-[#173452]"
                              >
                                Thêm
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Đề tài */}
                    <td className="py-3.5 px-4 align-top">
                      {group.topic_title ? (
                        <div className="font-medium text-[#0F2236] text-xs leading-relaxed">
                          {group.topic_title}
                        </div>
                      ) : (
                        <div className="text-[#4A5F75] italic text-xs">Chưa đăng ký đề tài</div>
                      )}
                    </td>

                    {/* Trạng thái */}
                    <td className="py-3.5 px-4 text-right align-top">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                        group.topic_id
                          ? "bg-[#ECFDF5] text-[#15803D] border-[rgba(21,128,61,0.28)]"
                          : "bg-[#FFFBEB] text-[#B45309] border-[rgba(245,139,5,0.45)]"
                      }`}>
                        {group.topic_id ? "Đã có đề tài" : "Chờ đề tài"}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
