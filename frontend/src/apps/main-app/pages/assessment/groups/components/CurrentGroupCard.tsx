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
import { BookOpen, Check, Copy, Crown } from "lucide-react";
import { EduButton, EduCard } from "../../../../../../design-system";
import type {
  GroupJoinRequestResponse,
  GroupLeaderNominationStatus,
  StudentGroupResponse,
} from "../../../../../../types/assessment";

interface CurrentGroupCardProps {
  currentGroup: StudentGroupResponse;
  userId?: string;
  isLeader: boolean;
  copied: boolean;
  leaderElection: GroupLeaderNominationStatus | null;
  electionError: string | null;
  joinRequests: GroupJoinRequestResponse[];
  decidingRequestId: string | null;
  onCopyCode: (code: string) => void;
  onNominateSelf: () => void;
  onCastLeaderVote: (nominationId: string, approved: boolean) => void;
  onRefreshElection: () => void;
  onDecideJoinRequest: (requestId: string, approved: boolean) => void;
}

export const CurrentGroupCard: React.FC<CurrentGroupCardProps> = ({
  currentGroup,
  userId,
  isLeader,
  copied,
  leaderElection,
  electionError,
  joinRequests,
  decidingRequestId,
  onCopyCode,
  onNominateSelf,
  onCastLeaderVote,
  onRefreshElection,
  onDecideJoinRequest,
}) => {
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
                  {currentGroup.topic_title || "Chưa đăng ký đề tài (Chuyển sang tab Đề tài để chọn)"}
                </strong>
              </span>
            </p>
          </div>

          <div className="flex items-center gap-3 bg-white p-3 rounded-2xl border-2 border-[#7FBBDD] shadow-sm">
            <div className="text-left">
              <span className="text-[10px] font-bold text-[#4a5f75] block uppercase">Mã mời nhóm</span>
              <span className="text-lg font-mono font-black tracking-widest text-[#0f2236]">
                {currentGroup.join_code}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onCopyCode(currentGroup.join_code || "")}
              aria-label="Sao chép mã mời"
              className="btn-tactile p-2 rounded-xl bg-[#EAF6FA] border border-[#7FBBDD] text-[#0f2236] hover:bg-[#C4E9F2] transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-[#15803d]" /> : <Copy className="w-4 h-4 text-[#0f2236]" />}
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
                    <span className="text-xs text-[#4a5f75] font-mono">{m.student_email || ""}</span>
                  </div>
                </div>

                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                    m.role === "LEADER" ? "bg-[#FFC22F] text-[#1A1400]" : "bg-[#EAF6FA] text-[#0f2236]"
                  }`}
                >
                  {m.role === "LEADER" ? "Trưởng nhóm" : "Thành viên"}
                </span>
              </div>
            ))}
          </div>
        </div>

        {currentGroup.members?.some((member) => member.student_id === userId) &&
          (!isLeader || Boolean(leaderElection?.nominations.some((n) => n.status === "OPEN" && n.candidate_id !== userId))) && (
          <section className="mt-6 rounded-xl border border-sky-200 bg-sky-50 p-4" aria-label="Bầu trưởng nhóm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900">Ứng cử và xác nhận trưởng nhóm</h4>
                <p className="text-xs text-slate-600">
                  Ứng viên tự ứng cử; tất cả thành viên còn lại phải chấp thuận thì vai trò mới được chuyển.
                </p>
              </div>
              {!isLeader && (
                <EduButton
                  variant="secondary"
                  size="sm"
                  onClick={onNominateSelf}
                  disabled={Boolean(leaderElection?.nominations.some((item) => item.status === "OPEN"))}
                >
                  Tự ứng cử làm leader
                </EduButton>
              )}
            </div>
            {electionError && <p role="alert" className="mt-2 text-xs text-rose-700">{electionError}</p>}
            {leaderElection?.nominations
              .filter((item) => item.status === "OPEN")
              .map((nomination) => {
                const candidate = currentGroup.members?.find((m) => m.student_id === nomination.candidate_id);
                const eligibleVotes = Math.max(0, leaderElection.member_count - 1);
                const canVote = userId !== nomination.candidate_id;
                return (
                  <div key={nomination.id} className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 text-sm">
                    <span>
                      {candidate?.student_name || "Thành viên"} đang ứng cử · {nomination.votes}/{eligibleVotes} lượt đồng ý
                    </span>
                    {canVote ? (
                      <div className="flex gap-2">
                        <button type="button" onClick={() => onCastLeaderVote(nomination.id, true)} className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white">Đồng ý</button>
                        <button type="button" onClick={() => onCastLeaderVote(nomination.id, false)} className="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-700">Không đồng ý</button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">Bạn không bỏ phiếu cho chính mình</span>
                    )}
                  </div>
                );
              })}
            {!leaderElection?.nominations.some((item) => item.status === "OPEN") && leaderElection?.unresolved && (
              <p className="mt-3 text-xs text-amber-800">Ứng cử trước đó chưa được thông qua. Có thể mở lượt ứng cử mới.</p>
            )}
            {leaderElection?.nominations.some((item) => item.status === "CONFIRMED") && (
              <p className="mt-3 text-xs font-semibold text-emerald-800">Leader hiện tại đã được nhóm xác nhận.</p>
            )}
            <button type="button" onClick={onRefreshElection} className="mt-2 text-xs text-sky-800 underline">
              Làm mới trạng thái
            </button>
          </section>
        )}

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
                    <EduButton type="button" variant="amber" disabled={decidingRequestId === request.id} onClick={() => onDecideJoinRequest(request.id, true)}>Chấp nhận</EduButton>
                    <EduButton type="button" variant="secondary" disabled={decidingRequestId === request.id} onClick={() => onDecideJoinRequest(request.id, false)}>Từ chối</EduButton>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </EduCard>
    </div>
  );
};
