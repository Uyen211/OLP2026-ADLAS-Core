// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// SPDX-License-Identifier: MIT

import React, { useState } from "react";
import {
  Users,
  Search,
  Plus,
  GitBranch,
  ExternalLink,
  Eye,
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
  onSelectGroupForDetails,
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
    return matchSearch;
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
    <div className="rounded-2xl border border-[#539189]/20 bg-white p-5 shadow-sm space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#539189]/15 pb-3">
        <div>
          <h3 className="text-base font-bold text-[#0f2236] flex items-center gap-2">
            <Users className="h-4 w-4 text-[#539189]" />
            <span>Giám sát các nhóm ({groups.length} nhóm)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Bấm vào tên nhóm để xem chi tiết commit GitHub, đóng góp từng thành viên, duyệt mốc và bảng công việc.
          </p>
        </div>

        {canEdit && (
          <form onSubmit={handleCreateGroup} className="flex items-center gap-2">
            <input
              type="text"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="Tên nhóm mới..."
              className="text-xs rounded-xl border border-slate-300 p-2 focus:border-[#539189] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#0f2236] text-white hover:bg-slate-800 transition-all whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+ Lập nhóm</span>
            </button>
          </form>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm nhóm, đề tài, sinh viên, MSSV..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:border-[#539189] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs rounded-xl border border-slate-300 p-2 focus:border-[#539189] focus:outline-none"
          >
            <option value="ALL">Tất cả tình trạng ({groups.length})</option>
            <option value="APPROVED">Đã duyệt đề tài</option>
            <option value="PENDING">Chờ duyệt / Thiếu đề tài</option>
          </select>
        </div>
      </div>

      {/* Main Supervision Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-700">
              <th className="py-3 px-4">NHÓM</th>
              <th className="py-3 px-4">THÀNH VIÊN</th>
              <th className="py-3 px-4 min-w-[180px]">ĐỀ TÀI</th>
              <th className="py-3 px-4">LIÊN KẾT &amp; GITHUB</th>
              <th className="py-3 px-4">TIẾN ĐỘ</th>
              <th className="py-3 px-4">CẢNH BÁO</th>
              <th className="py-3 px-4">TRẠNG THÁI</th>
              <th className="py-3 px-4 text-right">THAO TÁC</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium">
            {filteredGroups.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-500">
                  Không tìm thấy nhóm phù hợp.
                </td>
              </tr>
            ) : (
              filteredGroups.map((group) => {
                const members = group.members || [];
                const hasRepo = Boolean(group.repo_url);

                return (
                  <tr key={group.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Nhóm & Mã */}
                    <td className="py-3 px-4 align-top">
                      <div className="font-bold text-[#0f2236] text-sm">{group.group_name}</div>
                      <div className="mt-1 flex items-center gap-1.5">
                        <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                          Mã {group.join_code}
                        </span>
                      </div>
                    </td>

                    {/* Thành viên */}
                    <td className="py-3 px-4 align-top">
                      <div className="space-y-1.5 min-w-[170px]">
                        {members.map((m) => (
                          <div key={m.id} className="flex items-center justify-between gap-1 text-[11px]">
                            <span className="truncate">
                              <strong className="text-slate-800">{m.student_name || m.student_email}</strong>
                              {m.role === "LEADER" && (
                                <span className="ml-1 rounded bg-[#fdefb1] px-1.5 py-0.2 text-[9px] font-bold text-[#a15809]">
                                  Trưởng
                                </span>
                              )}
                            </span>
                            {canEdit && m.role !== "LEADER" && (
                              <button
                                type="button"
                                onClick={() => handleRemoveMember(group.id, m.student_id, m.student_name || "")}
                                className="text-rose-500 hover:text-rose-700 text-[10px]"
                                title="Gỡ khỏi nhóm"
                              >
                                Gỡ
                              </button>
                            )}
                          </div>
                        ))}

                        {/* Add student inline */}
                        {canEdit && (
                          <div className="flex items-center gap-1 pt-1">
                            <select
                              value={selectedStudentToAdd[group.id] || ""}
                              onChange={(e) =>
                                setSelectedStudentToAdd((prev) => ({
                                  ...prev,
                                  [group.id]: e.target.value,
                                }))
                              }
                              className="w-full text-[10px] rounded border border-slate-300 p-1 bg-white"
                            >
                              <option value="">+ Xếp sinh viên...</option>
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
                                className="px-1.5 py-1 text-[10px] font-bold rounded bg-slate-200 text-slate-800 hover:bg-slate-300"
                              >
                                Xếp
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Đề tài */}
                    <td className="py-3 px-4 align-top">
                      {group.topic_title ? (
                        <div className="font-semibold text-slate-800 text-xs">
                          {group.topic_title}
                        </div>
                      ) : (
                        <div className="text-slate-400 italic">-- Chưa chọn đề tài --</div>
                      )}
                    </td>

                    {/* Liên kết & GitHub */}
                    <td className="py-3 px-4 align-top">
                      {hasRepo ? (
                        <a
                          href={group.repo_url || "#"}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 font-mono text-[11px]"
                        >
                          <GitBranch className="h-3 w-3 text-slate-500" />
                          <span className="truncate max-w-[120px]">Repo</span>
                          <ExternalLink className="h-2.5 w-2.5 text-slate-400" />
                        </a>
                      ) : (
                        <span className="inline-block rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                          Thiếu Repo
                        </span>
                      )}
                    </td>

                    {/* Tiến độ */}
                    <td className="py-3 px-4 align-top">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-700">8%</span>
                          <span className="text-slate-400">0/0 việc</span>
                        </div>
                        <div className="h-1.5 w-24 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full bg-[#dda547] rounded-full" style={{ width: "8%" }} />
                        </div>
                        <div className="text-[10px] text-slate-400">Mốc: 0/4 đạt</div>
                      </div>
                    </td>

                    {/* Cảnh báo */}
                    <td className="py-3 px-4 align-top">
                      <div className="space-y-1">
                        {!hasRepo && (
                          <span className="inline-block rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                            Chưa nộp link GitHub
                          </span>
                        )}
                        {members.length === 0 && (
                          <span className="inline-block rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            Chưa có thành viên
                          </span>
                        )}
                        {hasRepo && members.length > 0 && (
                          <span className="inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Bình thường
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Trạng thái */}
                    <td className="py-3 px-4 align-top">
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        {group.topic_id ? "Đã duyệt" : "Chờ duyệt"}
                      </span>
                    </td>

                    {/* Thao tác */}
                    <td className="py-3 px-4 text-right align-top">
                      <button
                        type="button"
                        onClick={() => onSelectGroupForDetails?.(group)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold text-[11px]"
                      >
                        <Eye className="h-3 w-3 text-slate-500" />
                        <span>Giám sát</span>
                      </button>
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
