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

import React, { useEffect, useState } from "react";
import { Archive, Check, Pencil, Shuffle, UserMinus, Users, X } from "lucide-react";
import { EduButton, EduCard, EduConfirmDialog } from "../../../../../../design-system";
import type { StudentGroupResponse } from "../../../../../../types/assessment";
import { assessmentService } from "../../../../../../services/assessmentService";
import { showToast } from "../../../../components/Toast";

export interface InstructorGroupMatrixProps {
  assignmentId: string;
  groups: StudentGroupResponse[];
  onRefresh?: () => void;
}

export const InstructorGroupMatrix: React.FC<InstructorGroupMatrixProps> = ({
  assignmentId,
  groups,
  onRefresh,
}) => {
  const [isAutoAssigning, setIsAutoAssigning] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<StudentGroupResponse | null>(null);
  const [roster, setRoster] = useState<Awaited<ReturnType<typeof assessmentService.listAssignmentGroupRoster>>>([]);
  const [progress, setProgress] = useState<Awaited<ReturnType<typeof assessmentService.getGroupSubmissionProgress>> | null>(null);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [groupName, setGroupName] = useState("");
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([assessmentService.listAssignmentGroupRoster(assignmentId), assessmentService.getGroupSubmissionProgress(assignmentId)])
      .then(([students, snapshot]) => { setRoster(students); setProgress(snapshot); })
      .catch((e) => setError(e?.message || "Không tải được danh sách sinh viên và tiến độ nộp bài nhóm."));
  }, [assignmentId, groups]);

  const createInstructorGroup = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedStudents.length) return;
    setBusy(true); setError(null);
    try {
      await assessmentService.createGroup(assignmentId, { group_name: groupName.trim() || undefined, member_ids: selectedStudents });
      setGroupName(""); setSelectedStudents([]);
      await onRefresh?.();
    } catch (e: any) { setError(e?.message || "Không thể phân nhóm các sinh viên đã chọn."); }
    finally { setBusy(false); }
  };

  const archive = async (group: StudentGroupResponse) => {
    setArchiveTarget(null);
    try { await assessmentService.archiveGroup(group.id); showToast("success", `Đã lưu trữ ${group.group_name}.`); await onRefresh?.(); }
    catch (e: any) { setError(e?.message || "Không thể lưu trữ nhóm."); }
  };

  const saveName = async (groupId: string) => {
    try { await assessmentService.updateGroup(groupId, { group_name: editingName }); setEditingGroupId(null); await onRefresh?.(); }
    catch (e: any) { setError(e?.message || "Không thể đổi tên nhóm."); }
  };

  const removeMember = async (group: StudentGroupResponse, studentId: string) => {
    if (studentId === group.leader_student_id) { setError("Hãy chuyển leader trước khi xóa thành viên này."); return; }
    try { await assessmentService.removeGroupMember(group.id, studentId); await onRefresh?.(); }
    catch (e: any) { setError(e?.message || "Không thể gỡ thành viên."); }
  };

  const handleAutoAssign = async () => {
    setIsAutoAssigning(true);
    try {
      await assessmentService.autoAssignGroups(assignmentId);
      setConfirmOpen(false);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      showToast("error", "Ghép nhóm tự động không thành công: " + (err?.message || "vui lòng thử lại sau."));
    } finally {
      setIsAutoAssigning(false);
    }
  };

  return (
    <div className="w-full flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-[#0f2236]">
            Danh sách Nhóm Đồ án ({groups.length})
          </h3>
          <p className="text-xs text-[#4a5f75] mt-0.5">
            Giảng viên theo dõi danh sách nhóm, thành viên và đề tài đã chọn.
          </p>
        </div>

        <EduButton
          variant="secondary"
          size="sm"
          onClick={() => setConfirmOpen(true)}
          leftIcon={<Shuffle className="w-4 h-4" aria-hidden="true" />}
        >
          Ghép nhóm tự động
        </EduButton>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <section aria-label="Tiến độ nộp bài nhóm" className="rounded-xl border border-sky-200 bg-white p-4">
        <h4 className="text-sm font-bold text-slate-900">Tiến độ nộp theo nhóm và từng mốc</h4>
        <p className="mt-1 text-xs text-slate-500">Trạng thái được đọc từ phiên nộp đã lưu và danh sách người thụ hưởng đã chụp cùng phiên bản.</p>
        {!progress ? <p className="mt-3 text-xs text-slate-500">Đang tải tiến độ…</p> : progress.groups.length === 0 ? <p className="mt-3 text-xs text-slate-500">Chưa có nhóm để theo dõi.</p> : <div className="mt-3 space-y-3">{progress.groups.map((group) => <article key={group.group_id} className="rounded-lg border border-slate-200 p-3"><h5 className="text-xs font-bold text-slate-800">{group.group_name}</h5><div className="mt-2 grid gap-2 sm:grid-cols-2">{group.checkpoints.map((checkpoint) => <div key={`${group.group_id}-${checkpoint.milestone_id || "single"}`} className="rounded-md bg-slate-50 p-2.5"><div className="flex items-center justify-between gap-2 text-xs"><strong className="truncate">{checkpoint.milestone_title}</strong><span className={checkpoint.status === "SUBMITTED" ? "font-semibold text-emerald-700" : checkpoint.status === "LATE" ? "font-semibold text-amber-700" : "font-semibold text-rose-700"}>{checkpoint.status === "SUBMITTED" ? "Đã nộp" : checkpoint.status === "LATE" ? `Trễ${checkpoint.late_duration_text ? ` (${checkpoint.late_duration_text})` : ""}` : checkpoint.status === "OVERDUE" ? "Quá hạn, thiếu" : "Chưa nộp"}</span></div>{checkpoint.version !== null && <p className="mt-1 text-[10px] text-slate-500">Phiên bản v{checkpoint.version} · {checkpoint.submitted_at ? new Date(checkpoint.submitted_at).toLocaleString("vi-VN") : ""}</p>}<div className="mt-2 flex flex-wrap gap-1">{checkpoint.members.map((member) => <span key={member.student_id} className={`rounded-full px-2 py-1 text-[10px] ${member.is_beneficiary ? "bg-emerald-100 text-emerald-900" : "bg-slate-200 text-slate-600"}`}>{member.student_name}: {member.score != null ? `${member.score}đ` : member.status === "SUBMITTED" ? "được ghi nhận" : member.status === "NOT_INCLUDED" ? "không thuộc nhóm lúc nộp" : checkpoint.status === "OVERDUE" ? "thiếu" : "chờ nộp"}</span>)}</div></div>)}</div></article>)}</div>}
      </section>

      <form onSubmit={createInstructorGroup} className="rounded-2xl border border-sky-200 bg-white p-4 space-y-3">
        <div className="flex items-center gap-2 font-bold"><Users className="h-4 w-4" /> Giảng viên phân nhóm</div>
        <p className="text-xs text-slate-600">Chọn sinh viên chưa thuộc nhóm. Tên để trống sẽ tự tạo theo thứ tự Nhóm 1, Nhóm 2…</p>
        <input aria-label="Tên nhóm mới" value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="Tên nhóm (không bắt buộc)" className="w-full rounded-lg border border-slate-300 p-2 text-sm" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-auto">
          {roster.filter((student) => !student.is_grouped).map((student) => (
            <label key={student.id} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 text-sm">
              <input type="checkbox" checked={selectedStudents.includes(student.id)} onChange={(e) => setSelectedStudents((items) => e.target.checked ? [...items, student.id] : items.filter((id) => id !== student.id))} />
              <span>{student.full_name}<small className="block text-slate-500">{student.email}</small></span>
            </label>
          ))}
          {!roster.some((student) => !student.is_grouped) && <p className="text-sm text-slate-500">Tất cả sinh viên hiện đã có nhóm.</p>}
        </div>
        <EduButton type="submit" variant="sky" size="sm" disabled={busy || !selectedStudents.length}>Tạo nhóm từ lựa chọn ({selectedStudents.length})</EduButton>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {groups.map((g) => (
          <EduCard key={g.id} variant="surface" padding="sm" className="flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[#f5fbfd] border border-[rgba(15,34,54,0.1)] text-[#0f2236]">
                  {g.join_code}
                </span>
                <span className="text-xs text-[#4a5f75]">
                  {g.members?.length || 0} thành viên
                </span>
              </div>

              {editingGroupId === g.id ? (
                <div className="flex gap-2"><input aria-label={`Tên nhóm ${g.group_name}`} value={editingName} onChange={(e) => setEditingName(e.target.value)} className="min-w-0 flex-1 rounded border p-1 text-sm" /><button type="button" onClick={() => void saveName(g.id)} aria-label="Lưu tên nhóm"><Check className="h-4 w-4" /></button><button type="button" onClick={() => setEditingGroupId(null)} aria-label="Hủy sửa tên"><X className="h-4 w-4" /></button></div>
              ) : <div className="flex items-center gap-1"><h4 className="text-sm font-bold text-[#0f2236] truncate">{g.group_name}</h4><button type="button" onClick={() => { setEditingGroupId(g.id); setEditingName(g.group_name); }} aria-label={`Đổi tên ${g.group_name}`}><Pencil className="h-3.5 w-3.5" /></button></div>}
              <p className="text-xs text-[#4a5f75] mt-1 truncate">
                Đề tài: {g.topic_title || "Chưa chọn đề tài"}
              </p>
            </div>

            <div className="mt-3 pt-2.5 border-t border-[rgba(15,34,54,0.06)] flex items-center justify-between text-xs text-[#4a5f75]">
              <span>Trưởng nhóm:</span>
              <span className="font-semibold text-[#0f2236]">
                {g.members?.find((m) => m.role === "LEADER")?.student_name || "Chưa xác định"}
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {g.members?.map((member) => <div key={member.id} className="flex items-center justify-between gap-2 text-xs"><span>{member.student_name || member.student_email || member.student_id}{member.role === "LEADER" && " · Leader"}</span>{member.role !== "LEADER" && <button type="button" onClick={() => void removeMember(g, member.student_id)} aria-label={`Gỡ ${member.student_name || member.student_id}`} className="text-rose-700"><UserMinus className="h-4 w-4" /></button>}</div>)}
              <label className="block text-xs font-medium">Chuyển leader
                <select aria-label={`Chọn leader ${g.group_name}`} value={g.leader_student_id} onChange={(e) => void assessmentService.assignGroupLeader(g.id, e.target.value).then(() => onRefresh?.()).catch((err) => setError(err?.message || "Không thể chuyển leader."))} className="mt-1 w-full rounded border p-2">
                  {g.members?.map((member) => <option key={member.student_id} value={member.student_id}>{member.student_name || member.student_email || member.student_id}</option>)}
                </select>
              </label>
              <button type="button" onClick={() => setArchiveTarget(g)} className="inline-flex items-center gap-1 text-xs text-rose-700"><Archive className="h-3.5 w-3.5" /> Lưu trữ nhóm</button>
            </div>
          </EduCard>
        ))}
      </div>

      <EduConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleAutoAssign}
        title="Xác nhận Ghép nhóm tự động"
        message="Hệ thống sẽ tự động ghép các sinh viên chưa có nhóm vào các nhóm còn thiếu người và tạo các nhóm mới hợp lệ, đồng thời khóa danh sách nhóm. Thao tác này không thể hoàn tác."
        confirmLabel="Tiến hành ghép nhóm"
        variant="amber"
        isLoading={isAutoAssigning}
      />

      <EduConfirmDialog
        isOpen={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => { if (archiveTarget) void archive(archiveTarget); }}
        title="Xác nhận lưu trữ nhóm"
        message={`Lưu trữ ${archiveTarget?.group_name ?? "nhóm này"}? Lịch sử nộp bài và điểm sẽ được giữ nguyên.`}
        confirmLabel="Lưu trữ nhóm"
        variant="amber"
      />
    </div>
  );
};
