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
import { UserPlus, KeyRound, ArrowRight, Users, Crown } from "lucide-react";
import { EduButton, EduCard, EduInput } from "../../../../../../design-system";
import type { GroupJoinRequestResponse, GroupLeaderNominationStatus, StudentGroupResponse } from "../../../../../../types/assessment";
import { assessmentService } from "../../../../../../services/assessmentService";
import { CurrentGroupCard } from "./CurrentGroupCard";
export interface GroupFormationPanelProps {
  assignmentId: string;
  currentGroup?: StudentGroupResponse | null;
  allGroups?: StudentGroupResponse[];
  userId?: string;
  groupFormationMode?: string | null;
  onGroupUpdated?: () => void;
}
export const GroupFormationPanel: React.FC<GroupFormationPanelProps> = ({
  assignmentId, currentGroup, allGroups = [], userId, groupFormationMode, onGroupUpdated,
}) => {
  const [groupName, setGroupName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [joiningGroupId, setJoiningGroupId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [joinRequests, setJoinRequests] = useState<GroupJoinRequestResponse[]>([]);
  const [myJoinRequests, setMyJoinRequests] = useState<GroupJoinRequestResponse[]>([]);
  const [decidingRequestId, setDecidingRequestId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [leaderElection, setLeaderElection] = useState<GroupLeaderNominationStatus | null>(null);
  const [electionError, setElectionError] = useState<string | null>(null);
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
  useEffect(() => {
    if (!currentGroup) { setLeaderElection(null); return; }
    let active = true;
    assessmentService.getGroupLeaderElection(currentGroup.id).then((value) => { if (active) setLeaderElection(value); }).catch(() => { if (active) setLeaderElection(null); });
    return () => { active = false; };
  }, [currentGroup?.id]);
  useEffect(() => {
    if (currentGroup) { setMyJoinRequests([]); return; }
    let active = true;
    assessmentService.listMyGroupJoinRequests(assignmentId).then((rows) => { if (active) setMyJoinRequests(rows); }).catch(() => { if (active) setMyJoinRequests([]); });
    return () => { active = false; };
  }, [assignmentId, currentGroup?.id]);
  const refreshElection = async () => {
    if (!currentGroup) return;
    try { setLeaderElection(await assessmentService.getGroupLeaderElection(currentGroup.id)); setElectionError(null); }
    catch (error: any) { setElectionError(error?.message || "Không thể tải trạng thái bầu leader."); }
  };
  const nominateSelf = async () => {
    if (!currentGroup || !userId) return;
    try { setLeaderElection(await assessmentService.nominateGroupLeader(currentGroup.id, userId)); setElectionError(null); }
    catch (error: any) { setElectionError(error?.message || "Không thể gửi ứng cử."); }
  };
  const castLeaderVote = async (nominationId: string, approved: boolean) => {
    if (!currentGroup) return;
    try { setLeaderElection(await assessmentService.voteGroupLeader(currentGroup.id, nominationId, approved)); setElectionError(null); }
    catch (error: any) { setElectionError(error?.message || "Không thể ghi nhận phiếu."); }
  };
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
      const request = await assessmentService.joinGroupByCode(assignmentId, cleanCode);
      setJoinCode("");
      setMyJoinRequests((rows) => [request, ...rows.filter((item) => item.id !== request.id)]);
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
      const request = await assessmentService.joinGroupById(groupId);
      setMyJoinRequests((rows) => [request, ...rows.filter((item) => item.id !== request.id)]);
      setSuccessMsg("Đã gửi yêu cầu tham gia. Danh sách thành viên sẽ cập nhật sau khi trưởng nhóm duyệt.");
    } catch (err: any) {
      setErrorMsg(err?.message || "Không thể gia nhập nhóm này. Nhóm có thể đã đủ người hoặc đã chốt.");
    } finally {
      setJoiningGroupId(null);
    }
  };
  const withdrawJoinRequest = async (requestId: string) => {
    try {
      const result = await assessmentService.withdrawGroupJoinRequest(requestId);
      setMyJoinRequests((rows) => rows.map((row) => row.id === result.id ? result : row));
      setSuccessMsg("Đã rút yêu cầu tham gia nhóm.");
    } catch (err: any) { setErrorMsg(err?.message || "Không thể rút yêu cầu."); }
  };
  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const isLeader = Boolean(currentGroup && currentGroup.leader_student_id === userId);
  if (currentGroup) {
    return (
      <CurrentGroupCard
        currentGroup={currentGroup}
        userId={userId}
        isLeader={isLeader}
        copied={copied}
        leaderElection={leaderElection}
        electionError={electionError}
        joinRequests={joinRequests}
        decidingRequestId={decidingRequestId}
        onCopyCode={handleCopyCode}
        onNominateSelf={() => void nominateSelf()}
        onCastLeaderVote={(nid, app) => void castLeaderVote(nid, app)}
        onRefreshElection={() => void refreshElection()}
        onDecideJoinRequest={(rid, app) => void decideJoinRequest(rid, app)}
      />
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
      {groupFormationMode === "INSTRUCTOR_ASSIGN" ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Bài tập này do giảng viên phân nhóm trực tiếp. Sinh viên không thể tự tạo nhóm hoặc tự tham gia bằng mã mời.
        </div>
      ) : (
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
              Bạn sẽ trở thành <strong>Trưởng nhóm (Leader)</strong> và nhận mã mời 6 ký tự. Thành viên khác chỉ vào nhóm sau khi bạn duyệt yêu cầu.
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
              Nhập mã mời 6 ký tự để gửi yêu cầu tham gia. Bạn chỉ trở thành thành viên sau khi leader chấp thuận.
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
      )}
      {myJoinRequests.length > 0 && <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
        <h3 className="font-bold text-slate-900">Yêu cầu tham gia nhóm của bạn</h3>
        <ul className="mt-2 space-y-2">{myJoinRequests.map((request) => {
          const group = allGroups.find((item) => item.id === request.group_id);
          return <li key={request.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 text-sm">
            <span>{group?.group_name || "Nhóm"} · <strong>{request.status === "PENDING" ? "Đang chờ leader duyệt" : request.status === "ACCEPTED" ? "Đã chấp nhận" : request.status === "REJECTED" ? "Bị từ chối" : "Đã rút"}</strong></span>
            {request.status === "PENDING" && <button type="button" onClick={() => void withdrawJoinRequest(request.id)} className="text-xs font-semibold text-rose-700 underline">Rút yêu cầu</button>}
          </li>;
        })}</ul>
      </section>}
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
                  {groupFormationMode !== "INSTRUCTOR_ASSIGN" && (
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
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
