// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// SPDX-License-Identifier: MIT

import React, { useEffect, useState } from "react";
import { Copy, Check, UserPlus, KeyRound, ArrowRight, Users, Crown, BookOpen } from "lucide-react";
import { EduButton, EduCard, EduInput } from "../../../../design-system";
import type { GroupJoinRequestResponse, StudentGroupResponse } from "../../../../types/assessment";
import { assessmentService } from "../../../../services/assessmentService";

export interface GroupFormationPanelProps {
  assignmentId: string;
  currentGroup?: StudentGroupResponse | null;
  allGroups?: StudentGroupResponse[];
  userId?: string;
  onGroupUpdated?: () => void;
}

export const GroupFormationPanel: React.FC<GroupFormationPanelProps> = ({
  assignmentId,
  currentGroup,
  allGroups = [],
  userId,
  onGroupUpdated,
}) => {
  const [groupName, setGroupName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [joiningGroupId, setJoiningGroupId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [joinRequests, setJoinRequests] = useState<GroupJoinRequestResponse[]>([]);
  const [decidingRequestId, setDecidingRequestId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!currentGroup || currentGroup.leader_student_id !== userId) {
      setJoinRequests([]);
      return;
    }
    let active = true;
    assessmentService.listGroupJoinRequests(currentGroup.id)
      .then((rows) => { if (active) setJoinRequests(rows.filter((row) => row.status === "PENDING")); })
      .catch(() => { if (active) setJoinRequests([]); });
    return () => { active = false; };
  }, [currentGroup, userId]);

  const decideJoinRequest = async (requestId: string, approved: boolean) => {
    setDecidingRequestId(requestId);
    setErrorMsg(null);
    try {
      await assessmentService.decideGroupJoinRequest(requestId, approved);
      setJoinRequests((rows) => rows.filter((row) => row.id !== requestId));
      setSuccessMsg(approved ? "Đã duyệt thành viên mới vào nhóm." : "Đã từ chối yêu cầu tham gia nhóm.");
      if (approved) onGroupUpdated?.();
    } catch (err: any) {
      setErrorMsg(err?.message || "Không thể xử lý yêu cầu tham gia nhóm.");
    } finally {
      setDecidingRequestId(null);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;

    setIsLoading(true);
    setErrorMsg(null);
    try {
      await assessmentService.createGroup(assignmentId, {
        group_name: groupName.trim(),
      });
      setGroupName("");
      if (onGroupUpdated) onGroupUpdated();
    } catch (err: any) {
      setErrorMsg(err?.message || "Không thể tạo nhóm. Vui lòng thử lại.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = joinCode.trim().toUpperCase();
    if (!cleanCode || cleanCode.length !== 6) {
      setErrorMsg("Mã mời nhóm gồm đúng 6 ký tự.");
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    try {
      await assessmentService.joinGroupByCode(assignmentId, cleanCode);
      setJoinCode("");
      setSuccessMsg("Đã gửi yêu cầu tham gia nhóm. Bạn chỉ trở thành thành viên sau khi trưởng nhóm chấp nhận.");
    } catch (err: any) {
      setErrorMsg(err?.message || "Không thể gia nhập nhóm bằng mã này.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDirectJoin = async (groupId: string) => {
    setJoiningGroupId(groupId);
    setErrorMsg(null);
    try {
      await assessmentService.joinGroupById(groupId);
      setSuccessMsg("Đã gửi yêu cầu tham gia. Danh sách thành viên sẽ cập nhật sau khi trưởng nhóm duyệt.");
    } catch (err: any) {
      setErrorMsg(err?.message || "Không thể gia nhập nhóm này. Nhóm có thể đã đủ người hoặc đã chốt.");
    } finally {
      setJoiningGroupId(null);
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (currentGroup) {
    const isLeader = currentGroup.leader_student_id === userId;

    return (
      <div className="space-y-6">
        <EduCard variant="surface" padding="lg" className="w-full card-solar-tint">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[rgba(245,139,5,0.2)]">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider text-[#7A4100]">
                  Nhóm của bạn
                </span>
                {isLeader && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-bold rounded-full bg-[#F58B05] text-[#1A1000]">
                    <Crown className="w-3 h-3" /> Trưởng nhóm (Leader)
                  </span>
                )}
                {currentGroup.is_finalized && (
                  <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-[#ecfdf5] text-[#15803d]">
                    Đã chốt danh sách
                  </span>
                )}
              </div>
              <h3 className="text-2xl font-black text-[#0f2236] mt-1 font-mm-display">
                {currentGroup.group_name}
              </h3>
              <p className="text-sm text-[#4a5f75] mt-1 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[#F58B05]" />
                <span>
                  Đề tài:{" "}
                  <strong className="text-[#0f2236]">
                    {currentGroup.topic_title
                      ? currentGroup.topic_title
                      : "Chưa đăng ký đề tài (Chuyển sang tab Đề tài đồ án để chọn)"}
                  </strong>
                </span>
              </p>
            </div>

            <div className="flex items-center gap-3 bg-white p-3 rounded-2xl border-2 border-[#7FBBDD] shadow-sm">
              <div className="text-left">
                <span className="text-[10px] font-bold text-[#4a5f75] block uppercase">
                  Mã mời nhóm
                </span>
                <span className="text-lg font-mono font-black tracking-widest text-[#0f2236]">
                  {currentGroup.join_code}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyCode(currentGroup.join_code || "")}
                aria-label="Sao chép mã mời"
                className="btn-tactile p-2 rounded-xl bg-[#EAF6FA] border border-[#7FBBDD] text-[#0f2236] hover:bg-[#C4E9F2] transition-colors"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-[#15803d]" aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4 text-[#0f2236]" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="mt-5">
            <h4 className="text-sm font-bold text-[#0f2236] mb-3">
              Thành viên nhóm ({currentGroup.members?.length || 0})
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {currentGroup.members?.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-white border border-[rgba(127,187,221,0.5)] shadow-sm"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#C4E9F2] to-[#7FBBDD] text-[#0f2236] font-black text-xs flex items-center justify-center">
                      {(m.student_name || "S").charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <span className="text-sm font-bold text-[#0f2236] block">
                        {m.student_name || "Sinh viên"}
                      </span>
                      <span className="text-xs text-[#4a5f75] font-mono">
                        {m.student_email || ""}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      m.role === "LEADER"
                        ? "bg-[#FFC22F] text-[#1A1400]"
                        : "bg-[#EAF6FA] text-[#0f2236]"
                    }`}
                  >
                    {m.role === "LEADER" ? "Trưởng nhóm" : "Thành viên"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {isLeader && joinRequests.length > 0 && (
            <div className="mt-6 border-t border-[rgba(127,187,221,0.5)] pt-5">
              <h4 className="mb-3 text-sm font-bold text-[#0f2236]">Yêu cầu tham gia đang chờ ({joinRequests.length})</h4>
              <ul className="space-y-2">
                {joinRequests.map((request) => (
                  <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{request.requester_name || "Sinh viên"}</p>
                      <p className="text-xs text-slate-500">Gửi lúc {new Date(request.requested_at).toLocaleString("vi-VN")}</p>
                    </div>
                    <div className="flex gap-2">
                      <EduButton type="button" variant="amber" disabled={decidingRequestId === request.id} onClick={() => void decideJoinRequest(request.id, true)}>Chấp nhận</EduButton>
                      <EduButton type="button" variant="secondary" disabled={decidingRequestId === request.id} onClick={() => void decideJoinRequest(request.id, false)}>Từ chối</EduButton>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </EduCard>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      {successMsg && (
        <div role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-sm font-semibold text-emerald-900">
          {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 text-sm font-semibold text-[#b91c1c] bg-[#fef2f2] rounded-xl border border-[#b91c1c]/30">
          {errorMsg}
        </div>
      )}

      {/* Top Row: Create Group & Join By Code */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <EduCard variant="surface" padding="lg" className="card-solar-tint flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-9 h-9 rounded-xl bg-[#F58B05] flex items-center justify-center text-[#1A1000] shadow-sm">
                <UserPlus className="w-4 h-4" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[#0f2236]">Tạo nhóm làm bài mới</h3>
            </div>
            <p className="text-xs sm:text-sm text-[#4a5f75] mb-4">
              Bạn sẽ trở thành <strong>Trưởng nhóm (Leader)</strong> và nhận mã mời 6 ký tự để chia sẻ cho các thành viên khác.
            </p>
          </div>

          <form onSubmit={handleCreateGroup} className="space-y-3">
            <EduInput
              label="Tên nhóm của bạn"
              placeholder="VD: Nhóm Alpha - Kỹ thuật Phần mềm"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              disabled={isLoading}
            />
            <EduButton
              type="submit"
              variant="amber"
              className="w-full"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
            >
              Tạo nhóm &amp; Làm Trưởng nhóm
            </EduButton>
          </form>
        </EduCard>

        <EduCard variant="surface" padding="lg" className="card-sky-tint flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-9 h-9 rounded-xl bg-[#0F2236] flex items-center justify-center text-[#FFC22F] shadow-sm">
                <KeyRound className="w-4 h-4" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[#0f2236]">Gia nhập nhóm bằng mã mời</h3>
            </div>
            <p className="text-xs sm:text-sm text-[#4a5f75] mb-4">
              Nhập mã mời 6 ký tự được Trưởng nhóm cung cấp để gia nhập nhóm ngay lập tức.
            </p>
          </div>

          <form onSubmit={handleJoinByCode} className="space-y-3">
            <EduInput
              label="Mã mời nhóm (6 ký tự)"
              placeholder="VD: X9A2B4"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="font-mono uppercase tracking-widest font-bold"
              disabled={isLoading}
            />
            <EduButton
              type="submit"
              variant="primary"
              className="w-full"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
            >
              Gia nhập bằng mã mời
            </EduButton>
          </form>
        </EduCard>
      </div>

      {/* Bottom Directory: Existing Groups in Class */}
      <div className="rounded-[22px] bg-white border-2 border-[rgba(127,187,221,0.55)] p-6 shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[rgba(15,34,54,0.08)] pb-3">
          <div>
            <h3 className="font-mm-display text-lg font-black text-[#0f2236] flex items-center gap-2">
              <Users className="w-5 h-5 text-[#F58B05]" />
              <span>Danh sách Các Nhóm Đang Hoạt Động ({allGroups.length})</span>
            </h3>
            <p className="text-xs text-[#4a5f75] mt-0.5">
              Xem thông tin Trưởng nhóm, thành viên hiện tại và bấm Xin gia nhập nếu nhóm còn chỗ trống.
            </p>
          </div>
        </div>

        {allGroups.length === 0 ? (
          <div className="py-10 text-center rounded-xl bg-[#F5FBFD] border border-dashed border-[#7FBBDD]">
            <p className="text-sm font-semibold text-[#0f2236]">
              Chưa có nhóm nào được thành lập cho đồ án này.
            </p>
            <p className="text-xs text-[#4a5f75] mt-1">
              Bạn có thể tạo nhóm đầu tiên ở khung bên trên để làm Trưởng nhóm!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allGroups.map((grp) => {
              const leader = grp.members?.find((m) => m.role === "LEADER");
              const memberCount = grp.members?.length || 0;
              return (
                <div
                  key={grp.id}
                  className="card-sky-tint rounded-2xl p-4 flex flex-col justify-between gap-3 shadow-sm hover:border-[#F58B05] transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#0f2236] border border-[#7FBBDD]">
                        {memberCount} thành viên
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          grp.is_finalized
                            ? "bg-slate-200 text-slate-700"
                            : "bg-[#ecfdf5] text-[#15803d]"
                        }`}
                      >
                        {grp.is_finalized ? "Đã chốt" : "Đang mở"}
                      </span>
                    </div>

                    <h4 className="font-mm-display text-base font-black text-[#0f2236]">
                      {grp.group_name}
                    </h4>

                    <div className="flex items-center gap-1.5 text-xs text-[#7A4100] font-semibold bg-[#FFFBEB] px-2.5 py-1.5 rounded-lg border border-[#FFC22F]/50">
                      <Crown className="w-3.5 h-3.5 text-[#F58B05] shrink-0" />
                      <span className="truncate">
                        Leader: {leader?.student_name || "Chưa xác định"}
                      </span>
                    </div>

                    <p className="text-xs text-[#4a5f75] line-clamp-2">
                      Đề tài:{" "}
                      <span className="font-semibold text-[#0f2236]">
                        {grp.topic_title ? grp.topic_title : "Chưa đăng ký đề tài"}
                      </span>
                    </p>

                    {grp.members && grp.members.length > 0 && (
                      <div className="pt-1 flex flex-wrap gap-1">
                        {grp.members.map((m) => (
                          <span
                            key={m.id}
                            className="rounded-md bg-white/80 px-2 py-0.5 text-[11px] font-medium text-[#0f2236] border border-[#C4E9F2]"
                          >
                            {m.student_name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={grp.is_finalized || joiningGroupId === grp.id}
                    onClick={() => handleDirectJoin(grp.id)}
                    className="btn-tactile btn-amber-solar w-full rounded-xl py-2 text-xs font-black disabled:opacity-50"
                  >
                    {joiningGroupId === grp.id
                      ? "Đang gửi yêu cầu..."
                      : grp.is_finalized
                      ? "Nhóm đã chốt"
                      : "Xin gia nhập nhóm"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
